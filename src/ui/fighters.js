// Pantalla «Luchadores»: colección con candados, maestría, fichas y la tienda de atuendos.
import * as col from '../coleccion.js';
import * as progreso from '../progreso.js';
import { Fighter } from '../characters/fighter.js';
import { drawFighterPreview, POSE_BOX } from '../characters/fighterRenderer.js';
import { drawHead } from '../characters/heads.js';
import { sfx } from '../engine/audio.js';
import { toast } from './modal.js';

const ROOM = 232;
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
    this.sel = 0;
    this.t = 0;
    this.fighter = null;
    this.tiles = roster.map((cfg, i) => {
      const b = document.createElement('button');
      b.className = 'fg-tile';
      b.style.setProperty('--pc', cfg.color);
      b.innerHTML = `<canvas width="160" height="160"></canvas><span class="fg-lv"></span><span class="fg-lock">${LOCK_SVG}</span><span class="fg-free">GRATIS HOY</span><span class="fg-home-b">${HOME_SVG}</span>`;
      b.addEventListener('click', () => {
        sfx.select();
        this.select(i);
      });
      this.grid.appendChild(b);
      return b;
    });
    this.detail.addEventListener('click', (e) => this.action(e.target.closest('button[data-act]')));
  }

  /** Abre la pantalla con ese personaje marcado. */
  open(i = this.sel) {
    this.render();
    this.select(i);
  }

  render() {
    const rot = col.rotation();
    this.root.querySelector('.fg-wallet').innerHTML = `<i class="coin"></i><b>${fmt(progreso.get().monedas)}</b>`;
    this.root.querySelector('.fg-beta').classList.toggle('hidden', !col.BETA_TODO_ABIERTO);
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
    this.tiles.forEach((b, j) => b.classList.toggle('on', j === i));
    const cfg = this.roster[i];
    const id = cfg.id;
    const d = progreso.get();
    const m = col.mastery(id);
    const unlocked = col.isUnlocked(id);
    const eq = col.equipped(id);
    this.fighter = new Fighter(col.withOutfit(cfg, eq), 0);
    this.fighter.state = 'win';
    const next = Object.entries(col.PREMIOS_MAESTRIA).find(([lv]) => Number(lv) > m.nivel);
    const fichas = d.fichas[id] || 0;
    const stats = d.personajes[id];
    this.detail.style.setProperty('--c', cfg.color);
    this.detail.innerHTML = `
      <canvas class="fg-preview" width="${POSE_BOX.w * 2}" height="${POSE_BOX.h * 2}"></canvas>
      <div class="fg-info">
        <div class="fg-top"><div class="fg-name">${cfg.name}</div>
          <button class="fg-home ${d.inicio === id ? 'on' : ''}" data-act="home" ${unlocked ? '' : 'disabled'}>${HOME_SVG}<span>${d.inicio === id ? 'EN EL INICIO' : 'PONER EN EL INICIO'}</span></button></div>
        <div class="fg-tag">${cfg.tagline || ''}</div>
        <div class="fg-mastery"><span class="fg-badge">${m.nivel}</span><div><b>MAESTRÍA ${m.nivel}${m.max ? ' · MÁX.' : ''}</b>
          <i><em style="width:${Math.round(m.k * 100)}%"></em></i>
          <small>${next ? `Nivel ${next[0]}: ${next[1]}` : '¡Lo tienes todo!'}${stats ? ` · ${stats.victorias} V en ${stats.partidas}` : ''}</small></div></div>
        ${
          unlocked
            ? ''
            : `<div class="fg-buy"><div><b>BLOQUEADO</b><small>${col.rotation().includes(id) ? 'Gratis hoy en la rotación' : 'Fichas de cofre o monedas'}</small>
               <i><em style="width:${(100 * fichas) / col.FICHAS_PERSONAJE}%"></em></i><small>${fichas}/${col.FICHAS_PERSONAJE} fichas</small></div>
               <button class="btn-big" data-act="buy"><i class="coin"></i> ${fmt(col.PRECIO_PERSONAJE)}</button></div>`
        }
        <h4>ATUENDOS</h4><div class="fg-outfits">${col.ATUENDOS.map((a) => this.outfitHTML(id, a, eq, unlocked)).join('')}</div>
        <h4>ACCESORIOS <small>(sirven para todos)</small></h4><div class="fg-outfits">${col.ACCESORIOS.map((a) => this.extraHTML('acc', id, a, col.equippedAccessory(id), col.hasAccessory(a.id), unlocked && !!cfg.head.art)).join('')}</div>
        <h4>ENTRADAS <small>(sirven para todos)</small></h4><div class="fg-outfits">${col.ENTRADAS.map((e) => this.extraHTML('ent', id, e, col.equippedEntrance(id), col.hasEntrance(e.id), unlocked)).join('')}</div>
      </div>`;
  }

  outfitHTML(id, a, eq, unlocked) {
    const cfg = this.roster[this.sel];
    const b = { ...cfg.body, ...(a.body || {}) };
    const has = col.hasOutfit(id, a.id);
    let label;
    if (eq === a.id) label = '<b class="ok">PUESTO</b>';
    else if (has) label = '<b>PONER</b>';
    else if (a.maestria && !a.precio) label = `<b class="lock">MAESTRÍA ${a.maestria}</b>`;
    else label = `<b><i class="coin"></i>${fmt(a.precio)}</b>`;
    const disabled = !unlocked && a.id !== 'clasico' ? 'disabled' : '';
    return `<button class="fg-outfit ${eq === a.id ? 'on' : ''}" data-act="outfit" data-id="${a.id}" ${disabled}>
      <span class="sw" style="--a:${b.shirt};--b:${b.shorts};--d:${b.detailColor || b.shirt};--e:${b.shoes}"></span>
      <span class="nm">${a.nombre}</span>${label}</button>`;
  }

  /** Botón de accesorio o entrada (de la cuenta: se compran una vez). */
  extraHTML(kind, charId, item, on, has, usable) {
    let label;
    if (on === item.id) label = '<b class="ok">PUESTO</b>';
    else if (has) label = '<b>PONER</b>';
    else if (!item.precio) label = `<b class="lock">${item.origen ?? ''}</b>`;
    else label = `<b><i class="coin"></i>${fmt(item.precio)}</b>`;
    const icon = kind === 'acc' ? '<span class="xi acc">★</span>' : '<span class="xi ent">▶</span>';
    return `<button class="fg-outfit ${on === item.id ? 'on' : ''}" data-act="${kind}" data-id="${item.id}" ${usable ? '' : 'disabled'}>
      ${icon}<span class="nm">${item.nombre}</span>${label}</button>`;
  }

  action(b) {
    if (!b) return;
    const cfg = this.roster[this.sel];
    sfx.select();
    if (b.dataset.act === 'home') {
      // elegir quién sale en el inicio; tocarlo otra vez vuelve al automático (el más usado)
      const on = progreso.get().inicio === cfg.id;
      progreso.mutate((d) => (d.inicio = on ? '' : cfg.id));
      toast(on ? 'En el inicio saldrá tu luchador más usado' : `¡${cfg.name} sale en el inicio!`, on ? undefined : 'gold');
    } else if (b.dataset.act === 'acc' || b.dataset.act === 'ent') {
      const r = col.buyOrEquipExtra(b.dataset.act, cfg.id, b.dataset.id);
      if (r === 'monedas') return toast('Te faltan monedas', 'bad');
      if (r === 'origen') return toast('Se gana en el camino de trofeos o en la temporada');
      if (r === 'comprado') toast('¡Comprado! Ya lo puedes poner a cualquiera', 'gold');
    } else if (b.dataset.act === 'buy') {
      if (!col.buyCharacter(cfg.id)) return toast('Te faltan monedas', 'bad');
      toast(`¡${cfg.name} es tuyo!`);
    } else if (b.dataset.act === 'outfit') {
      const id = b.dataset.id;
      if (col.hasOutfit(cfg.id, id)) col.equipOutfit(cfg.id, id);
      else {
        const a = col.ATUENDOS.find((x) => x.id === id);
        if (!a.precio) return toast(`Se gana con maestría ${a.maestria}`);
        if (!col.buyOutfit(cfg.id, id)) return toast('Te faltan monedas', 'bad');
        toast(`¡Atuendo ${a.nombre} para ${cfg.name}!`);
      }
    }
    this.render();
    this.select(this.sel);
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
