// Pantalla «Luchadores», en tres columnas: colección (filtrada por grupo), escaparate del elegido y
// personalización. Tocar algo que no tienes solo lo prueba; se compra en la barra de abajo.
import * as col from '../coleccion.js';
import * as progreso from '../progreso.js';
import { Fighter } from '../characters/fighter.js';
import { drawFighterPreview, POSE_BOX } from '../characters/fighterRenderer.js';
import { drawHead } from '../characters/heads.js';
import { GROUPS, groupsOf } from '../characters/groups.js';
import { sfx } from '../engine/audio.js';
import { toast } from './modal.js';
import { STATS } from './select.js';

const ROOM = 232;
const TABS = [['outfit', 'ATUENDOS'], ['acc', 'ACCESORIOS'], ['ent', 'ENTRADAS']];
const GROUP_TABS = [{ id: '', name: 'TODOS' }, ...GROUPS.map((g) => ({ id: g.id, name: g.id === 'quinta' ? 'QUINTA' : g.name }))];
const heightOf = ({ head, body }) => (88 + 40 * (head.size || 1) + ((body.legs || 1) - 1) * 21) * (body.scale || 1);
const fmt = (n) => n.toLocaleString('es-ES');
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
      b.innerHTML = `<canvas width="160" height="160"></canvas><span class="fg-nm">${cfg.name}</span><span class="fg-lv"></span><span class="fg-lock">${LOCK_SVG}</span><span class="fg-free">GRATIS HOY</span><span class="fg-home-b">${HOME_SVG}</span>`;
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
    const next = Object.entries(col.PREMIOS_MAESTRIA).find(([lv]) => Number(lv) > m.nivel);
    const stats = d.personajes[id];
    const home = d.inicio === id;
    this.root.style.setProperty('--c', cfg.color);
    this.detail.innerHTML = `
      <button class="fg-home ${home ? 'on' : ''}" data-act="home" aria-pressed="${home}" aria-label="Poner en el inicio" ${unlocked ? '' : 'disabled'}>${HOME_SVG}<span>${home ? 'EN INICIO' : 'AL INICIO'}</span></button>
      <div class="fg-name">${cfg.name}</div>
      <div class="fg-tag">${cfg.tagline || ''}</div>
      <div class="fg-stage"><canvas class="fg-preview" width="${POSE_BOX.w * 2}" height="${POSE_BOX.h * 2}"></canvas></div>
      <div class="fg-stats">${STATS.map(([l, key, max]) => `<div class="stat"><span>${l}</span><i><b style="width:${Math.min(100, (cfg.stats[key] / max) * 100)}%"></b></i></div>`).join('')}</div>
      <button class="fg-special" data-act="special">★ ${cfg.special.name}${cfg.special.description ? '<em>?</em>' : ''}</button>
      <div class="fg-mastery"><span class="fg-badge">${m.nivel}</span><div><b>MAESTRÍA ${m.nivel}${m.max ? ' · MÁX.' : ''}</b>
        <i><em style="width:${Math.round(m.k * 100)}%"></em></i>
        <small>${next ? `Nivel ${next[0]}: ${next[1]}` : '¡Lo tienes todo!'}${stats ? ` · ${stats.victorias} V en ${stats.partidas}` : ''}</small></div></div>`;

    this.tabButtons.forEach((b) => b.classList.toggle('on', b.dataset.id === this.tab));
    const scroll = this.list.scrollTop;
    const note = {
      outfit: `Atuendos de ${cfg.name}`,
      acc: cfg.head.art ? 'Se compran una vez y sirven para todos' : 'A las cabezas con foto no se les ponen accesorios',
      ent: 'Sirven para todos · se ven al empezar el combate',
    }[this.tab];
    const items = this.items(this.tab).map((item) => this.itemHTML(this.tab, item)).join('');
    this.list.innerHTML = `<p class="fg-note">${note}</p><div class="fg-outfits">${items}</div>`;
    this.list.scrollTop = scroll;
    this.drawThumbs();
    this.custom.querySelector('.fg-action').innerHTML = this.actionHTML();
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
    return item.maestria ? `Maestría ${item.maestria}` : item.origen;
  }

  itemHTML(kind, item) {
    const cfg = this.roster[this.sel];
    const on = col.isUnlocked(cfg.id) && this.look(cfg.id)[kind] === item.id && !this.try;
    const trying = this.try?.id === item.id;
    let label;
    if (on) label = '<b class="ok">PUESTO</b>';
    else if (this.has(kind, item.id)) label = `<b>${col.isUnlocked(cfg.id) ? 'PONER' : 'PROBAR'}</b>`;
    else if (!item.precio) label = `<b class="lock">${item.maestria ? `MAESTRÍA ${item.maestria}` : 'PREMIO'}</b>`;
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
      const fichas = progreso.get().fichas[cfg.id] || 0;
      const how = col.rotation().includes(cfg.id) ? 'Gratis hoy' : 'BLOQUEADO';
      return `<div><b>${how}</b><i class="fg-bar"><em style="width:${(100 * fichas) / col.FICHAS_PERSONAJE}%"></em></i><small>${fichas}/${col.FICHAS_PERSONAJE} fichas de cofre</small></div>
        <button class="btn-big" data-act="unlock"><i class="coin"></i>${fmt(col.PRECIO_PERSONAJE)}</button>`;
    }
    if (!this.try) return '';
    const item = this.items(this.try.kind).find((x) => x.id === this.try.id);
    if (!item.precio) return `<div><b>${item.nombre}</b><small>Se gana: ${this.origin(item)}</small></div>`;
    return `<div><b>${item.nombre}</b><small>Probando</small></div>
      <button class="btn-big" data-act="buy" aria-label="Comprar ${item.nombre}">COMPRAR <i class="coin"></i>${fmt(item.precio)}</button>`;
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
    if (!ok) return toast('Te faltan monedas', 'bad');
    this.try = null;
    toast(kind === 'outfit' ? `¡Atuendo ${item.nombre} para ${cfg.name}!` : '¡Comprado! Ya lo puedes poner a cualquiera', 'gold');
    return true;
  }

  action(b) {
    if (!b) return;
    const cfg = this.roster[this.sel];
    const act = b.dataset.act;
    sfx.select();
    if (act === 'special') return cfg.special.description && toast(cfg.special.description);
    if (act === 'item') {
      if (!this.pickItem(b.dataset.id)) return this.refresh();
    } else if (act === 'buy') {
      if (this.buy() !== true) return;
    } else if (act === 'unlock') {
      if (!col.buyCharacter(cfg.id)) return toast('Te faltan monedas', 'bad');
      toast(`¡${cfg.name} es tuyo!`);
    } else if (act === 'home') {
      // elegir quién sale en el inicio; tocarlo otra vez vuelve al automático (el más usado)
      const on = progreso.get().inicio === cfg.id;
      progreso.mutate((d) => (d.inicio = on ? '' : cfg.id));
      toast(on ? 'En el inicio saldrá tu luchador más usado' : `¡${cfg.name} sale en el inicio!`, on ? undefined : 'gold');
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
