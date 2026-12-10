// Editor del luchador propio: se elige entre piezas de la biblioteca (characters/piezas.js). Lo que
// se toca se ve al momento; solo se guarda con GUARDAR, y para eso hay que tener sus piezas.
import { Fighter } from '../characters/fighter.js';
import { drawFighterPreview } from '../characters/fighterRenderer.js';
import { buildCustom, ponerMio, ID_PROPIO } from '../characters/custom.js';
import { PIEZAS, COLORES, ESTILOS, ULTIS, REMATES, ENTRADAS_PROPIAS, NOMBRES, APODOS, limpiarFicha, clavePieza } from '../characters/piezas.js';
import * as progreso from '../progreso.js';
import { sfx } from '../engine/audio.js';
import { toast } from './modal.js';
import { tr, pj, dato } from '../i18n/index.js';

/** Pestañas y lo que se elige en cada una: [campo, título]. */
const TABS = [
  ['CARA', [['cara', tr('editor.campo.forma')], ['piel', tr('editor.campo.piel')], ['ojos', tr('editor.campo.ojos')], ['sonrisa', tr('editor.campo.sonrisa')]]],
  ['PELO', [['pelo', tr('editor.campo.peinado')], ['colorPelo', tr('editor.campo.color')], ['barba', tr('editor.campo.barba')]]],
  ['ROPA', [['ropa', tr('editor.campo.prenda')], ['camiseta', tr('editor.campo.color')], ['detalle', tr('editor.campo.detalle')], ['pantalon', tr('editor.campo.pantalon')], ['zapas', tr('editor.campo.zapatillas')], ['guantes', tr('editor.campo.guantes')]]],
  ['EXTRAS', [['acc', tr('editor.campo.accesorio')], ['complexion', tr('editor.campo.complexion')], ['nombre', tr('editor.campo.nombre')], ['apodo', tr('editor.campo.apodo')]]],
  ['PELEA', [['estilo', tr('editor.campo.estilo')], ['ulti', tr('editor.campo.golpeespecial')], ['remate', tr('editor.campo.remate')], ['entrada', tr('editor.campo.entrada')]]],
];

/** Opciones con texto de los campos que no son piezas ni colores. */
const LISTS = {
  nombre: () => NOMBRES.map((n, i) => ({ id: i, nombre: n })),
  apodo: () => APODOS.map((n, i) => ({ id: i, nombre: n })),
  estilo: () => Object.entries(ESTILOS).map(([id, e]) => ({ id, nombre: e.nombre })),
  ulti: () => Object.entries(ULTIS).map(([id, u]) => ({ id, nombre: dato(`pz.ulti.${id}.name`, u.name) })),
  remate: () => Object.entries(REMATES).map(([id, r]) => ({ id, nombre: dato(`pz.remate.${id}.name`, r.name) })),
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
      b.textContent = tr(`editor.tab.${label.toLowerCase()}`);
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
    this.note.textContent = TABS[this.tab][0] === 'PELEA' ? pj(cfg, 'special.description') : '';
    this.wallet.textContent = tr('comun.monedas', { n: progreso.get().monedas });
    const missing = this.missing();
    const price = missing.reduce((n, m) => n + m.item.precio, 0);
    this.buy.classList.toggle('hidden', !missing.length);
    this.buy.textContent = tr('editor.comprar', { n: price });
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
        b.textContent = dato(`pz.${field}.${item.id}`, item.nombre);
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
    if (!ok) return toast(tr('editor.sinMonedas'));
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
    toast(tr('editor.guardado'));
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
