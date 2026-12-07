// Editor del luchador propio: se elige entre piezas de la biblioteca (characters/piezas.js). Lo que
// se toca se ve al momento; solo se guarda con GUARDAR, y para eso hay que tener sus piezas.
import { Fighter } from '../characters/fighter.js';
import { drawFighterPreview } from '../characters/fighterRenderer.js';
import { buildCustom, ponerMio, ID_PROPIO } from '../characters/custom.js';
import { PIEZAS, COLORES, ESTILOS, ULTIS, REMATES, ENTRADAS_PROPIAS, NOMBRES, APODOS, limpiarFicha, clavePieza } from '../characters/piezas.js';
import * as progreso from '../progreso.js';
import { sfx } from '../engine/audio.js';
import { toast } from './modal.js';

/** Pestañas y lo que se elige en cada una: [campo, título]. */
const TABS = [
  ['CARA', [['cara', 'Forma'], ['piel', 'Piel'], ['ojos', 'Ojos'], ['sonrisa', 'Sonrisa']]],
  ['PELO', [['pelo', 'Peinado'], ['colorPelo', 'Color'], ['barba', 'Barba']]],
  ['ROPA', [['ropa', 'Prenda'], ['camiseta', 'Color'], ['detalle', 'Detalle'], ['pantalon', 'Pantalón'], ['zapas', 'Zapatillas'], ['guantes', 'Guantes']]],
  ['EXTRAS', [['acc', 'Accesorio'], ['complexion', 'Complexión'], ['nombre', 'Nombre'], ['apodo', 'Apodo']]],
  ['PELEA', [['estilo', 'Estilo'], ['ulti', 'Golpe especial'], ['remate', 'Remate'], ['entrada', 'Entrada']]],
];

/** Opciones con texto de los campos que no son piezas ni colores. */
const LISTS = {
  nombre: () => NOMBRES.map((n, i) => ({ id: i, nombre: n })),
  apodo: () => APODOS.map((n, i) => ({ id: i, nombre: n })),
  estilo: () => Object.entries(ESTILOS).map(([id, e]) => ({ id, nombre: e.nombre })),
  ulti: () => Object.entries(ULTIS).map(([id, u]) => ({ id, nombre: u.name })),
  remate: () => Object.entries(REMATES).map(([id, r]) => ({ id, nombre: r.name })),
  entrada: () => Object.entries(ENTRADAS_PROPIAS).map(([id, nombre]) => ({ id, nombre })),
};

const owns = (grupo, item) => !item.precio || !!progreso.get().compras[clavePieza(grupo, item.id)];

export class EditorScreen {
  /** @param onSave se ha guardado el luchador */
  constructor(onSave) {
    this.onSave = onSave;
    this.root = document.getElementById('screen-editor');
    const $ = (q) => this.root.querySelector(q);
    this.tabs = $('.ed-tabs');
    this.options = $('.ed-options');
    this.name = $('.ed-name');
    this.note = $('.ed-note');
    this.wallet = $('.ed-wallet');
    this.buy = $('#btn-ed-buy');
    this.save = $('#btn-ed-save');
    this.ctx = $('canvas').getContext('2d');
    this.tab = 0;
    this.buy.addEventListener('click', () => this.buyMissing());
    this.save.addEventListener('click', () => this.commit());
    TABS.forEach(([label], i) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.addEventListener('click', () => {
        sfx.select();
        this.tab = i;
        this.render();
        this.options.scrollTop = 0;
      });
      this.tabs.appendChild(b);
    });
  }

  open() {
    this.draft = limpiarFicha(progreso.get().luchador);
    this.tab = 0;
    this.render();
    this.options.scrollTop = 0;
  }

  /** Piezas de pago del borrador que aún no se tienen. */
  missing() {
    return Object.entries(PIEZAS).flatMap(([grupo, list]) => {
      const item = list.find((x) => x.id === this.draft[grupo]);
      return owns(grupo, item) ? [] : [{ grupo, item }];
    });
  }

  pick(field, value) {
    sfx.select();
    this.draft[field] = value;
    this.render();
  }

  render() {
    [...this.tabs.children].forEach((b, i) => b.classList.toggle('on', i === this.tab));
    this.options.replaceChildren(...TABS[this.tab][1].map(([field, title]) => this.group(field, title)));
    const cfg = buildCustom(this.draft);
    this.fighter = new Fighter(cfg, 0);
    this.name.textContent = cfg.name;
    this.note.textContent = TABS[this.tab][0] === 'PELEA' ? cfg.special.description : '';
    this.wallet.textContent = `${progreso.get().monedas.toLocaleString('es-ES')} monedas`;
    const missing = this.missing();
    const price = missing.reduce((n, m) => n + m.item.precio, 0);
    this.buy.classList.toggle('hidden', !missing.length);
    this.buy.textContent = `COMPRAR · ${price.toLocaleString('es-ES')}`;
    this.save.disabled = !!missing.length;
  }

  group(field, title) {
    const el = document.createElement('div');
    el.className = 'ed-group';
    const h = document.createElement('h4');
    h.textContent = title;
    const row = document.createElement('div');
    row.className = 'ed-row';
    const colors = COLORES[field];
    const items = colors ? colors.map((c, i) => ({ id: i, color: c })) : PIEZAS[field] || LISTS[field]();
    for (const item of items) {
      const b = document.createElement('button');
      b.className = colors ? 'ed-color' : 'ed-chip';
      b.classList.toggle('on', this.draft[field] === item.id);
      if (colors) {
        b.style.background = item.color;
        b.setAttribute('aria-label', `${title} ${item.id + 1}`);
      } else {
        b.textContent = item.nombre;
        if (PIEZAS[field] && !owns(field, item)) {
          b.classList.add('locked');
          const price = document.createElement('small');
          price.textContent = item.precio;
          b.appendChild(price);
        }
      }
      b.addEventListener('click', () => this.pick(field, item.id));
      row.appendChild(b);
    }
    el.append(h, row);
    return el;
  }

  buyMissing() {
    const missing = this.missing();
    const price = missing.reduce((n, m) => n + m.item.precio, 0);
    const ok = progreso.mutate((d) => {
      if (d.monedas < price) return false;
      d.monedas -= price;
      for (const m of missing) d.compras[clavePieza(m.grupo, m.item.id)] = 1;
      return true;
    });
    if (!ok) return toast('No te llegan las monedas');
    sfx.coin();
    this.render();
  }

  commit() {
    if (this.missing().length) return;
    sfx.select();
    const ficha = limpiarFicha(this.draft);
    progreso.mutate((d) => {
      d.luchador = ficha;
      d.inicio = ID_PROPIO;
    });
    ponerMio(ficha);
    toast('¡Luchador guardado!');
    this.onSave();
  }

  tick(dt) {
    const f = this.fighter;
    if (!f) return;
    f.animT += dt;
    f.animate(dt);
    const c = this.ctx;
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, 252, 288);
    drawFighterPreview(c, f, 126, 270, 1.55);
  }
}
