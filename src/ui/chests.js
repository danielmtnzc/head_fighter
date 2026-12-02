// Cofres: dibujo (CSS), fila de huecos del inicio y apertura con premios.
import * as col from '../coleccion.js';
import * as progreso from '../progreso.js';
import { canShowAd, showAd } from '../ads.js';
import { getCharacter } from '../characters/roster.js';
import { drawHead } from '../characters/heads.js';
import { sfx } from '../engine/audio.js';
import { ask, toast, adLabel } from './modal.js';

const NOMBRE = { madera: 'MADERA', plata: 'PLATA', oro: 'ORO', epico: 'ÉPICO' };
const ATUENDO_NOMBRE = (id) => col.ATUENDOS.find((a) => a.id === id)?.nombre ?? id;

/** Cofre dibujado con CSS (`size` en rem). */
export const chestHTML = (tipo, size = 6) =>
  `<div class="chest c-${tipo}" style="--s:${size}rem" aria-hidden="true"><i class="box"></i><i class="lid"></i><i class="band"></i><i class="lock"></i></div>`;

/** «1 h 20 min», «12 min», «45 s». */
export function fmtTime(ms) {
  const s = Math.ceil(ms / 1000);
  if (s >= 3600) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return m ? `${h} h ${m} min` : `${h} h`;
  }
  if (s >= 60) return `${Math.ceil(s / 60)} min`;
  return `${s} s`;
}

// ------------------------------------------------------------ fila del inicio
export class ChestRow {
  /** @param btn botón del inicio que resume los cofres (icono, estado y aviso); opcional */
  constructor(el, onChange, btn = null) {
    this.el = el;
    this.btn = btn;
    this.onChange = onChange;
    this.sig = '';
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-slot]');
      if (!b) return;
      sfx.select();
      this.tap(b.dataset.slot);
    });
  }

  /** Repinta si algo ha cambiado (se llama cada fotograma con el inicio a la vista). */
  update() {
    const now = Date.now();
    const free = col.freeLeft(now);
    const n = col.slotCount();
    const states = [0, 1, 2, 3].map((i) => col.slotState(i, now));
    const sig = JSON.stringify([Math.ceil(free / 1000), n, states.map((s) => [s.estado, s.tipo, Math.ceil((s.left || 0) / 1000)])]);
    if (sig === this.sig) return;
    this.sig = sig;
    const slot = (s, i) => {
      if (i >= n) return `<button class="slot locked" data-slot="${i}"><span class="slot-lock">NIVEL ${col.NIVEL_HUECO_4}</span></button>`;
      if (s.estado === 'vacio') return `<button class="slot empty" data-slot="${i}"><span>HUECO LIBRE</span></button>`;
      const label = { cerrado: 'TOCA PARA ABRIR', abriendo: fmtTime(s.left), listo: '¡ABRIR!' }[s.estado];
      return `<button class="slot ${s.estado} t-${s.tipo}" data-slot="${i}">${chestHTML(s.tipo, 5.4)}<span>${label}</span><small>${NOMBRE[s.tipo]}</small></button>`;
    };
    this.el.innerHTML =
      `<button class="slot free ${free ? '' : 'listo'}" data-slot="free">${chestHTML('madera', 5.4)}<span>${free ? fmtTime(free) : '¡GRATIS!'}</span><small>REGALO</small></button>` +
      states.map(slot).join('');
    if (this.btn) this.summary(free, states.slice(0, n));
  }

  /** Botón del inicio: el mejor cofre que hay, qué le pasa y cuántos se pueden abrir ya. */
  summary(free, states) {
    const RANK = ['madera', 'plata', 'oro', 'epico'];
    const ready = states.filter((s) => s.estado === 'listo').length + (free ? 0 : 1);
    const opening = states.find((s) => s.estado === 'abriendo');
    const full = states.filter((s) => s.estado !== 'vacio');
    const best = full.map((s) => s.tipo).sort((a, b) => RANK.indexOf(b) - RANK.indexOf(a))[0] || 'madera';
    const tipo = states.find((s) => s.estado === 'listo')?.tipo || (free ? opening?.tipo || best : 'madera');
    const label = ready ? '¡ABRIR!' : opening ? fmtTime(opening.left) : `${full.length}/${states.length}`;
    this.btn.querySelector('.rail-ico').innerHTML = chestHTML(tipo, 4.4);
    this.btn.querySelector('.rail-lbl').textContent = label;
    this.btn.classList.toggle('ready', ready > 0);
    const dot = this.btn.querySelector('.dot');
    dot.textContent = ready > 1 ? ready : '';
    dot.classList.toggle('hidden', !ready);
  }

  tap(which) {
    if (which === 'free') {
      const r = col.openFree();
      if (r) return openChest(r, this.onChange);
      return toast(`El siguiente regalo llega en ${fmtTime(col.freeLeft())}`);
    }
    const i = Number(which);
    if (i >= col.slotCount()) return toast(`Hueco nuevo al llegar al nivel ${col.NIVEL_HUECO_4}`);
    const s = col.slotState(i);
    if (s.estado === 'vacio') return toast('Gana combates para conseguir cofres');
    if (s.estado === 'listo') return openChest(col.openSlot(i), this.onChange);
    const buttons = [];
    if (canShowAd('cofre_ya')) buttons.push({ label: adLabel('ABRIR YA'), cls: 'btn-ad', fn: () => this.ad('cofre_ya', i) });
    if (s.estado === 'abriendo' && canShowAd('acelerar')) buttons.push({ label: adLabel('−30 MIN'), cls: 'btn-ad streak', fn: () => this.ad('acelerar', i) });
    if (s.estado === 'cerrado' && !col.unlocking()) {
      buttons.unshift({ label: `ABRIR EN ${fmtTime(col.COFRES[s.tipo].seg * 1000)}`, cls: 'btn-big', fn: () => (col.startUnlock(i), this.update()) });
    }
    const info = s.estado === 'abriendo' ? `Se abre en <b>${fmtTime(s.left)}</b>.` : col.unlocking() ? 'Ya se está abriendo otro cofre: se abren de uno en uno.' : `Tarda <b>${fmtTime(col.COFRES[s.tipo].seg * 1000)}</b> en abrirse.`;
    ask({ title: col.COFRES[s.tipo].nombre.toUpperCase(), html: `<div class="modal-chest">${chestHTML(s.tipo, 8)}<p>${info}<br>${contentsHint(s.tipo)}</p></div>`, buttons });
  }

  async ad(point, i) {
    if (!(await showAd(point))) return;
    if (point === 'cofre_ya' && col.openNow(i)) openChest(col.openSlot(i), this.onChange);
    if (point === 'acelerar') col.speedUp(i);
    this.sig = '';
    this.update();
    this.onChange?.();
  }
}

function contentsHint(tipo) {
  const c = col.COFRES[tipo];
  const extra = c.atuendo >= 1 ? ' y un atuendo seguro' : c.atuendo ? ' y quizá un atuendo' : '';
  return `${c.monedas[0]}–${c.monedas[1]} monedas, ${c.fichas} fichas${extra}.`;
}

// ------------------------------------------------------------ apertura
/** Pantalla de apertura: toca el cofre, salta la tapa y salen los premios uno a uno. */
export function openChest(r, done) {
  if (!r) return;
  const el = document.createElement('section');
  el.className = `chest-open t-${r.tipo}`;
  el.innerHTML = `<div class="co-rays"></div><h3>${col.COFRES[r.tipo].nombre.toUpperCase()}</h3>
    <button class="co-chest" aria-label="Abrir cofre">${chestHTML(r.tipo, 15)}</button>
    <p class="co-hint">TOCA PARA ABRIR</p><div class="co-loot"></div><button class="btn-big co-ok hidden">¡GENIAL!</button>`;
  document.body.appendChild(el);
  const loot = el.querySelector('.co-loot');
  const cards = [`<div class="loot coins"><i class="coin"></i><b>+${r.monedas}</b><span>MONEDAS</span></div>`];
  for (const f of r.fichas) {
    const cfg = getCharacter(f.id);
    const owned = col.isUnlocked(f.id) && !r.desbloqueos.includes(f.id);
    cards.push(`<div class="loot ficha" style="--pc:${cfg.color}"><canvas width="140" height="140" data-id="${f.id}"></canvas><b>x${f.n}</b><span>${cfg.name}</span><small>${owned ? 'MAESTRÍA' : `${progreso.get().fichas[f.id] || 0}/${col.FICHAS_PERSONAJE}`}</small></div>`);
  }
  for (const id of r.desbloqueos) {
    const cfg = getCharacter(id);
    cards.push(`<div class="loot unlock" style="--pc:${cfg.color}"><canvas width="140" height="140" data-id="${id}"></canvas><b>¡NUEVO!</b><span>${cfg.name}</span></div>`);
  }
  if (r.atuendo) {
    const cfg = getCharacter(r.atuendo.id);
    cards.push(`<div class="loot outfit" style="--pc:${cfg.color}"><canvas width="140" height="140" data-id="${cfg.id}"></canvas><b>ATUENDO</b><span>${ATUENDO_NOMBRE(r.atuendo.atuendo)}</span><small>${cfg.name}</small></div>`);
  }
  let opened = false;
  const reveal = () => {
    if (opened) return;
    opened = true;
    sfx.special?.();
    el.classList.add('opened');
    loot.innerHTML = cards.map((c, i) => c.replace('class="loot', `style="animation-delay:${0.35 + i * 0.22}s" class="loot`)).join('');
    loot.querySelectorAll('canvas').forEach((cv) => {
      const c = cv.getContext('2d');
      c.translate(70, 78);
      drawHead(c, getCharacter(cv.dataset.id), 48, 'win', 0, 1);
    });
    setTimeout(() => el.querySelector('.co-ok').classList.remove('hidden'), 400 + cards.length * 220);
  };
  el.querySelector('.co-chest').addEventListener('click', reveal);
  el.querySelector('.co-ok').addEventListener('click', () => {
    sfx.select();
    el.remove();
    done?.();
  });
}
