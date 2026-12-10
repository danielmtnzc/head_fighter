// Pantalla «Luchadores», en tres columnas: colección (filtrada por grupo), escaparate del elegido y
// personalización. Tocar algo que no tienes solo lo prueba; se compra en la barra de abajo.
import * as col from '../coleccion.js';
import * as progreso from '../progreso.js';
import { Fighter } from '../characters/fighter.js';
import { drawFighterPreview, POSE_BOX } from '../characters/fighterRenderer.js';
import { drawHead } from '../characters/heads.js';
import { GROUPS, groupsOf } from '../characters/groups.js';
import { sfx } from '../engine/audio.js';
import { ask, toast } from './modal.js';
import { previewEntrance } from './entrancePreview.js';
import { STATS } from './select.js';
import { tr, num, pj } from '../i18n/index.js';

const ROOM = 232;
const TABS = [['outfit', tr('luchadores.tab.atuendos')], ['acc', tr('luchadores.tab.accesorios')], ['ent', tr('luchadores.tab.entradas')]];
const GROUP_TABS = [{ id: '', name: tr('luchadores.todos') }, ...GROUPS.map((g) => ({ id: g.id, name: g.id === 'quinta' ? tr('luchadores.quinta') : g.name }))];
const heightOf = ({ head, body }) => (88 + 40 * (head.size || 1) + ((body.legs || 1) - 1) * 21) * (body.scale || 1);
const fmt = (n) => num(n);
const LOCK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3h1.5v11h-13V10zm2.5 0h5V7a2.5 2.5 0 0 0-5 0z"/></svg>';
const HOME_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 1.5 11.5h3V21h5.5v-6h4v6h5.5v-9.5h3z"/></svg>';

export class FightersScreen {
  constructor(roster, onChange) {
    this.roster = roster;
    this.onChange = onChange;
    this.root = document.getElementById('screen-fighters');
    this.grid = this.root.querySelector('.fg-grid');
    this.detail = this.root.querySelector('.fg-detail');
    this.custom = this.root.querySelector('.fg-custom');
    this.list = this.root.querySelector('.fg-list');
    this.sel = 0;
    this.group = '';
    this.tab = 'outfit';
    this.try = null; // { kind, id }: lo que se está probando sin tenerlo
    this.t = 0;
    this.fighter = null;
    this.tiles = roster.map((cfg, i) => {
      const b = document.createElement('button');
      b.className = 'fg-tile';
      b.style.setProperty('--pc', cfg.color);
      b.innerHTML = `<canvas width="160" height="160"></canvas><span class="fg-nm">${cfg.name}</span><span class="fg-lv"></span><span class="fg-lock">${LOCK_SVG}</span><span class="fg-free">${tr('luchadores.gratisHoy')}</span><span class="fg-home-b">${HOME_SVG}</span>`;
      b.addEventListener('click', () => {
        sfx.select();
        this.select(i);
      });
      this.grid.appendChild(b);
      return b;
    });
    for (const el of [this.detail, this.custom]) el.addEventListener('click', (e) => this.action(e.target.closest('button[data-act]')));
    this.groupButtons = this.buildTabs('.fg-groups', GROUP_TABS.map((g) => [g.id, g.name]), (id) => this.showGroup(id));
    this.tabButtons = this.buildTabs('.fg-tabs', TABS, (id) => {
      this.tab = id;
      this.try = null;
      this.list.scrollTop = 0;
      this.refresh();
    });
  }

  buildTabs(selector, items, onPick) {
    return items.map(([id, name]) => {
      const b = document.createElement('button');
      b.textContent = name;
      b.dataset.id = id;
      b.addEventListener('click', () => {
        sfx.select();
        onPick(id);
      });
      this.root.querySelector(selector).appendChild(b);
      return b;
    });
  }

  /** Filtra la cuadrícula; no cambia el elegido. */
  showGroup(id) {
    this.group = id;
    this.groupButtons.forEach((b) => b.classList.toggle('on', b.dataset.id === id));
    this.tiles.forEach((b, i) => b.classList.toggle('hidden', !!id && !groupsOf(this.roster[i]).some((g) => g.id === id)));
    this.root.querySelector('.fg-grid').scrollTop = 0;
  }

  /** Abre la pantalla con ese personaje marcado. */
  open(i = this.sel) {
    this.render();
    // si el filtro lo esconde, se vuelve a TODOS
    const shown = !this.group || groupsOf(this.roster[i]).some((g) => g.id === this.group);
    this.showGroup(shown ? this.group : '');
    this.select(i);
  }

  render() {
    const rot = col.rotation();
    this.root.querySelector('.fg-wallet').innerHTML = `<i class="coin"></i><b>${fmt(progreso.get().monedas)}</b>`;
    this.root.querySelector('.fg-beta').classList.toggle('hidden', !col.BETA_TODO_ABIERTO);
    const mine = this.roster.filter((c) => col.isUnlocked(c.id)).length;
    this.root.querySelector('.fg-count').textContent = `${mine}/${this.roster.length}`;
    this.tiles.forEach((b, i) => {
      const id = this.roster[i].id;
      const lv = col.mastery(id).nivel;
      b.classList.toggle('locked', !col.isUnlocked(id));
      b.classList.toggle('free', !col.isUnlocked(id) && rot.includes(id));
      b.classList.toggle('m-silver', lv >= 3 && lv < 7);
      b.classList.toggle('m-gold', lv >= 7);
      b.classList.toggle('home', progreso.get().inicio === id); // el elegido para el inicio
      b.classList.toggle('target', col.target() === id);
      b.querySelector('.fg-lv').textContent = lv;
      const c = b.firstChild.getContext('2d');
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, 160, 160);
      c.translate(80, 90);
      drawHead(c, this.roster[i], 52, 'idle', 0, 1);
    });
  }

  select(i) {
    this.sel = i;
    this.try = null;
    this.list.scrollTop = 0;
    this.tiles.forEach((b, j) => b.classList.toggle('on', j === i));
    this.refresh();
  }

  /** Lo puesto en este personaje, con lo que se esté probando encima. */
  look(id) {
    const look = { outfit: col.equipped(id), acc: col.equippedAccessory(id), ent: col.equippedEntrance(id) };
    if (this.try) look[this.try.kind] = this.try.id;
    return look;
  }

  /** Repinta el escaparate y la personalización del elegido (conserva el desplazamiento). */
  refresh() {
    const cfg = this.roster[this.sel];
    const id = cfg.id;
    const d = progreso.get();
    const m = col.mastery(id);
    const unlocked = col.isUnlocked(id);
    const look = this.look(id);
    this.fighter = new Fighter(col.withOutfit(cfg, look.outfit, look.acc, look.ent), 0);
    this.fighter.state = 'win';
    const home = d.inicio === id;
    this.root.style.setProperty('--c', cfg.color);
    const pips = ([label, key, max]) => {
      const n = Math.max(1, Math.min(5, Math.round((cfg.stats[key] / max) * 5)));
      return `<div class="fg-stat" aria-label="${tr('luchadores.statAria', { stat: label, n })}"><span>${label}</span><i>${[1, 2, 3, 4, 5].map((k) => `<b class="${k <= n ? 'on' : ''}"></b>`).join('')}</i></div>`;
    };
    this.detail.innerHTML = `
      <div class="fg-stage">
        <i class="fg-rays" aria-hidden="true"></i>
        <canvas class="fg-preview" width="${POSE_BOX.w * 2}" height="${POSE_BOX.h * 2}"></canvas>
        <div class="fg-title"><div class="fg-name">${cfg.name}</div><div class="fg-tag">${pj(cfg, 'tagline') || ''}</div></div>
        <div class="fg-side-btns">
          <button class="fg-home ${home ? 'on' : ''}" data-act="home" aria-pressed="${home}" aria-label="${tr('luchadores.ponerInicioAria')}" ${unlocked ? '' : 'disabled'}>${HOME_SVG}<span>${home ? tr('luchadores.enInicio') : tr('luchadores.alInicio')}</span></button>
          <button class="fg-mastery" data-act="mastery" style="--k:${Math.round(m.k * 100)}%" aria-label="${tr('luchadores.maestriaAria', { n: m.nivel })}"><span class="fg-badge">${m.nivel}</span><span>${tr('luchadores.maestriaBtn')}</span><i><em></em></i></button>
        </div>
      </div>
      <div class="fg-stats">${STATS.map(pips).join('')}</div>
      <button class="fg-special" data-act="special">★ ${pj(cfg, 'special.name')}${cfg.special.description ? '<em>?</em>' : ''}</button>`;

    this.tabButtons.forEach((b) => b.classList.toggle('on', b.dataset.id === this.tab));
    const scroll = this.list.scrollTop;
    const note = {
      outfit: tr('luchadores.notaAtuendos', { nombre: cfg.name }),
      acc: cfg.head.art ? tr('luchadores.notaAcc') : tr('luchadores.notaAccFoto'),
      ent: tr('luchadores.notaEnt'),
    }[this.tab];
    const items = this.items(this.tab).map((item) => this.itemHTML(this.tab, item)).join('');
    this.list.innerHTML = `<p class="fg-note">${note}</p><div class="fg-outfits">${items}</div>`;
    this.list.scrollTop = scroll;
    this.drawThumbs();
    this.custom.querySelector('.fg-action').innerHTML = this.actionHTML();
  }

  /** Ventana que explica la maestría: cómo se sube y qué da cada nivel. */
  masteryInfo() {
    const cfg = this.roster[this.sel];
    const m = col.mastery(cfg.id);
    const stats = progreso.get().personajes[cfg.id];
    const left = m.max ? 0 : col.MAESTRIA[m.nivel] - m.mxp;
    const prizes = Object.entries(col.PREMIOS_MAESTRIA)
      .map(([lv, text]) => `<li class="${m.nivel >= Number(lv) ? 'got' : ''}"><b>${lv}</b><span>${text}</span><small>${m.nivel >= Number(lv) ? '✓' : tr('luchadores.pts', { n: col.MAESTRIA[lv - 1] })}</small></li>`)
      .join('');
    ask({
      title: tr('luchadores.maestriaTitulo', { nombre: cfg.name }),
      cls: 'fg-modal',
      html: `<p>${tr('luchadores.maestriaTxt')}</p>
        <p class="fg-earn"><span>${tr('luchadores.mxp.jugar')} <b>+${col.MXP.combate}</b></span><span>${tr('luchadores.mxp.ganar')} <b>+${col.MXP.victoria}</b></span><span>${tr('luchadores.mxp.rematar')} <b>+${col.MXP.remate}</b></span><span>${tr('luchadores.mxp.ficha')} <b>+${col.MXP_POR_FICHA}</b></span></p>
        <p><b>${tr('luchadores.nivel', { n: m.nivel })}</b> · ${m.max ? tr('luchadores.maximo') : tr('luchadores.faltan', { pts: m.mxp, left, sig: m.nivel + 1 })}${stats ? tr('luchadores.vEn', { v: stats.victorias, p: stats.partidas }) : ''}</p>
        <ul>${prizes}</ul>`,
    });
  }

  /** Miniaturas (quietas): cuerpo entero con cada atuendo, cabeza con cada accesorio. */
  drawThumbs() {
    const cfg = this.roster[this.sel];
    const look = this.look(cfg.id);
    for (const cv of this.list.querySelectorAll('canvas[data-thumb]')) {
      const id = cv.dataset.thumb;
      const c = cv.getContext('2d');
      if (this.tab === 'outfit') {
        const f = new Fighter(col.withOutfit(cfg, id, look.acc, 'propia'), 0);
        drawFighterPreview(c, f, cv.width / 2, cv.height - 8, Math.min(1.2, 124 / heightOf(f.cfg)));
      } else {
        c.translate(cv.width / 2, cv.height * 0.56);
        drawHead(c, col.withOutfit(cfg, 'clasico', id, 'propia'), 46, 'idle', 0, 1);
      }
    }
  }

  items(kind) {
    return { outfit: col.ATUENDOS, acc: col.ACCESORIOS, ent: col.ENTRADAS }[kind];
  }

  has(kind, itemId) {
    if (kind === 'outfit') return col.hasOutfit(this.roster[this.sel].id, itemId);
    return kind === 'acc' ? col.hasAccessory(itemId) : col.hasEntrance(itemId);
  }

  /** De dónde sale algo que no se vende. */
  origin(item) {
    return item.maestria ? tr('luchadores.maestriaN', { n: item.maestria }) : item.origen;
  }

  itemHTML(kind, item) {
    const cfg = this.roster[this.sel];
    const on = col.isUnlocked(cfg.id) && this.look(cfg.id)[kind] === item.id && !this.try;
    const trying = this.try?.id === item.id;
    let label;
    if (on) label = `<b class="ok">${tr('luchadores.puesto')}</b>`;
    else if (this.has(kind, item.id)) label = `<b>${col.isUnlocked(cfg.id) ? tr('luchadores.poner') : tr('luchadores.probar')}</b>`;
    else if (!item.precio) label = `<b class="lock">${item.maestria ? tr('luchadores.maestriaN', { n: item.maestria }).toUpperCase() : tr('luchadores.premio')}</b>`;
    else label = `<b><i class="coin"></i>${fmt(item.precio)}</b>`;
    const icon = kind === 'ent' ? '<span class="xi ent">▶</span>' : `<canvas data-thumb="${item.id}" width="160" height="${kind === 'outfit' ? 180 : 160}"></canvas>`;
    const disabled = kind === 'acc' && !cfg.head.art ? 'disabled' : '';
    return `<button class="fg-outfit ${on ? 'on' : ''} ${trying ? 'try' : ''}" data-act="item" data-id="${item.id}" ${disabled}>
      ${icon}<span class="nm">${item.nombre}</span>${label}</button>`;
  }

  /** Barra de abajo: comprar el personaje bloqueado, o lo que se está probando. */
  actionHTML() {
    const cfg = this.roster[this.sel];
    if (!col.isUnlocked(cfg.id)) {
      const how = col.rotation().includes(cfg.id) ? tr('luchadores.gratisHoyMin') : tr('luchadores.bloqueado');
      const fichas = progreso.get().fichas[cfg.id] || 0;
      const on = col.target() === cfg.id;
      return `<div><b>${how}</b><i class="fg-bar"><em style="width:${(100 * fichas) / col.FICHAS_PERSONAJE}%"></em></i><small>${tr('luchadores.fichas', { n: fichas, total: col.FICHAS_PERSONAJE })}</small></div>
        <button class="btn-small fg-goal ${on ? 'on' : ''}" data-act="target" aria-pressed="${on}">${on ? '✓ ' + tr('luchadores.objetivo') : tr('luchadores.objetivo')}</button>
        <button class="btn-big" data-act="unlock"><i class="coin"></i>${fmt(col.PRECIO_PERSONAJE)}</button>`;
    }
    if (!this.try) return '';
    const item = this.items(this.try.kind).find((x) => x.id === this.try.id);
    if (!item.precio) return `<div><b>${item.nombre}</b><small>${tr('luchadores.seGana', { como: this.origin(item) })}</small></div>`;
    return `<div><b>${item.nombre}</b><small>${tr('luchadores.probando')}</small></div>
      <button class="btn-big" data-act="buy" aria-label="${tr('luchadores.comprarAria', { nombre: item.nombre })}">${tr('luchadores.comprar')} <i class="coin"></i>${fmt(item.precio)}</button>`;
  }

  /** Toque en un atuendo, accesorio o entrada: si es tuyo se pone; si no, solo se prueba. */
  pickItem(itemId) {
    const cfg = this.roster[this.sel];
    const kind = this.tab;
    this.try = null;
    if (col.isUnlocked(cfg.id) && this.has(kind, itemId)) {
      if (kind === 'outfit') col.equipOutfit(cfg.id, itemId);
      else col.buyOrEquipExtra(kind, cfg.id, itemId);
      return true;
    }
    this.try = { kind, id: itemId };
    return false;
  }

  /** Compra lo que se está probando y lo deja puesto. */
  buy() {
    const cfg = this.roster[this.sel];
    const { kind, id } = this.try;
    const item = this.items(kind).find((x) => x.id === id);
    const ok = kind === 'outfit' ? col.buyOutfit(cfg.id, id) : col.buyOrEquipExtra(kind, cfg.id, id) === 'comprado';
    if (!ok) return toast(tr('luchadores.faltanMonedas'), 'bad');
    this.try = null;
    toast(kind === 'outfit' ? tr('luchadores.atuendoComprado', { item: item.nombre, nombre: cfg.name }) : tr('luchadores.comprado'), 'gold');
    return true;
  }

  action(b) {
    if (!b) return;
    const cfg = this.roster[this.sel];
    const act = b.dataset.act;
    sfx.select();
    if (act === 'mastery') return this.masteryInfo();
    if (act === 'special') return cfg.special.description && toast(pj(cfg, 'special.description'));
    if (act === 'item') {
      if (this.tab === 'ent') {
        const item = col.ENTRADAS.find((e) => e.id === b.dataset.id);
        previewEntrance(col.withOutfit(cfg, col.equipped(cfg.id), col.equippedAccessory(cfg.id), item.id), item.nombre);
      }
      if (!this.pickItem(b.dataset.id)) return this.refresh();
    } else if (act === 'buy') {
      if (this.buy() !== true) return;
    } else if (act === 'unlock') {
      if (!col.buyCharacter(cfg.id)) return toast(tr('luchadores.faltanMonedas'), 'bad');
      toast(tr('luchadores.esTuyo', { nombre: cfg.name }));
    } else if (act === 'target') {
      const on = col.toggleTarget(cfg.id);
      toast(on ? tr('luchadores.objetivoOn', { nombre: cfg.name }) : tr('luchadores.objetivoOff'), on ? 'gold' : undefined);
    } else if (act === 'home') {
      // elegir quién sale en el inicio; tocarlo otra vez vuelve al automático (el más usado)
      const on = progreso.get().inicio === cfg.id;
      progreso.mutate((d) => (d.inicio = on ? '' : cfg.id));
      toast(on ? tr('luchadores.inicioOff') : tr('luchadores.inicioOn', { nombre: cfg.name }), on ? undefined : 'gold');
    }
    this.render();
    this.refresh();
    this.onChange?.();
  }

  tick(dt) {
    this.t += dt;
    const f = this.fighter;
    const cv = this.detail.querySelector('.fg-preview');
    if (!f || !cv) return;
    const c = cv.getContext('2d');
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, POSE_BOX.w, POSE_BOX.h);
    f.animT += dt;
    f.animate(dt);
    drawFighterPreview(c, f, POSE_BOX.w / 2, POSE_BOX.h - 14, Math.min(1.6, ROOM / heightOf(f.cfg)));
  }
}
