// Pantalla «Tienda»: oferta destacada (con tu luchador animado) y las demás en rejilla. Tocar una
// oferta abre su ficha con vista previa; nada se gasta sin pulsar COMPRAR. Las ofertas cambian a
// medianoche (src/tienda.js) y hay monedas gratis con anuncio.
import * as tienda from '../tienda.js';
import * as col from '../coleccion.js';
import * as progreso from '../progreso.js';
import { canShowAd, showAd } from '../ads.js';
import { ROSTER, getCharacter } from '../characters/roster.js';
import { drawHead } from '../characters/heads.js';
import { Fighter } from '../characters/fighter.js';
import { drawFighterPreview, POSE_BOX } from '../characters/fighterRenderer.js';
import { sfx } from '../engine/audio.js';
import { chestHTML, openChest } from './chests.js';
import { ask, close, toast, adLabel } from './modal.js';
import { pickHero } from './hero.js';
import { tr, num } from '../i18n/index.js';

const { w: W, h: H } = POSE_BOX;
const ROOM = 232;
const heightOf = ({ head, body }) => (88 + 40 * (head.size || 1) + ((body.legs || 1) - 1) * 21) * (body.scale || 1);
const CLOCK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1.2 4v5.5l4 2.4-1.2 2-5.2-3.1V6z"/></svg>';
const FIGHTER_HTML = `<canvas class="sh-fighter" width="${W * 2}" height="${H * 2}"></canvas>`;

const accessory = (id) => col.ACCESORIOS.find((a) => a.id === id);
/** A quién se le puede ver un accesorio: tuyo y con la cabeza dibujada (las fotos no llevan). */
const wearers = () => ROSTER.filter((c) => c.head.art && col.isUnlocked(c.id));

/** El luchador de la vista previa de una oferta, ya vestido con ella (o null). */
function previewLook(o) {
  if (o.tipo === 'atuendo') return col.withOutfit(getCharacter(o.char), o.atuendo);
  if (o.tipo !== 'accesorio') return null;
  const hero = pickHero(ROSTER);
  const cfg = hero?.head.art && col.isUnlocked(hero.id) ? hero : wearers()[0];
  return cfg ? col.withOutfit(cfg, col.equipped(cfg.id), o.accesorio) : null;
}

const FEET = { x: W / 2, y: H - 14 };
const scaleOf = (cfg) => Math.min(1.6, ROOM / heightOf(cfg));

/** Caja que ocupa el luchador a lo largo de su pose: así el lienzo se ajusta a él sin cortarlo. */
function poseBox(look) {
  const f = new Fighter(look, 0);
  f.state = 'win';
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < 8; i++) {
    f.animT += 0.17;
    f.animate(0.17);
    drawFighterPreview(c, f, FEET.x, FEET.y, scaleOf(look)); // sin borrar: se acumulan las poses
  }
  const px = c.getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (px[(y * W + x) * 4 + 3] < 40) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  // centrado en los pies, con un margen
  const half = Math.max(FEET.x - x0, x1 - FEET.x) + 6;
  return { x: FEET.x - half, y: y0 - 6, w: half * 2, h: y1 - y0 + 12 };
}

function makeFighter(look) {
  const f = new Fighter(look, 0);
  f.state = 'win';
  f.box = poseBox(look);
  return f;
}

function drawFighter(canvas, f) {
  const { x, y, w, h } = f.box;
  if (canvas.width !== w * 2 || canvas.height !== h * 2) {
    canvas.width = w * 2;
    canvas.height = h * 2;
  }
  const c = canvas.getContext('2d');
  c.setTransform(2, 0, 0, 2, -x * 2, -y * 2);
  c.clearRect(x, y, w, h);
  drawFighterPreview(c, f, FEET.x, FEET.y, scaleOf(f.cfg));
}

/** Cabezas pendientes de dibujar: <canvas data-head="id" data-acc="id">. */
export function drawHeads(root) {
  for (const cv of root.querySelectorAll('canvas[data-head]')) {
    const base = getCharacter(cv.dataset.head);
    const cfg = cv.dataset.acc ? col.withOutfit(base, 'clasico', cv.dataset.acc, 'propia') : base;
    const c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, 160, 160);
    c.translate(80, 83); // con margen para crestas, gorras y barbas
    drawHead(c, cfg, 46, 'win', 0, 1);
  }
}

export const headHTML = (id, acc = '') => `<canvas width="160" height="160" data-head="${id}" data-acc="${acc}"></canvas>`;

/** Dibujo pequeño de la oferta. */
function artHTML(o) {
  if (o.tipo === 'cofre') return chestHTML(o.cofre, 6);
  if (o.tipo === 'accesorio') {
    const look = previewLook(o);
    return look ? headHTML(look.id, o.accesorio) : '<span class="rd-ico acc big">★</span>';
  }
  return headHTML(o.char);
}

/** Qué se lleva quien compra, dicho en claro. */
function note(o) {
  if (o.tipo === 'atuendo') return tr('tienda.nota.soloPara', { nombre: getCharacter(o.char).name });
  if (o.tipo === 'accesorio') return tr('tienda.nota.todos');
  if (o.tipo === 'cofre') return tr('tienda.nota.alMomento');
  return getCharacter(o.char).name;
}

/** Barra de maestría a la que suman las fichas. */
function progressHTML(o) {
  if (o.tipo !== 'fichas') return '';
  const m = col.mastery(o.char);
  const text = m.max
    ? tr('tienda.progreso.maestriaMax', { nivel: m.nivel })
    : tr('tienda.progreso.maestria', { nivel: m.nivel, n: o.n * col.MXP_POR_FICHA });
  return `<span class="sh-prog"><i><em style="width:${100 * (m.max ? 1 : m.k)}%"></em></i><small>${text}</small></span>`;
}

/** Botón de precio a lo ancho de la carta (la carta entera es el botón). */
function priceHTML(o) {
  if (o.comprado) return `<span class="sh-buy done">${tr('tienda.oferta.yaEsTuyo')}</span>`;
  const missing = o.precio - progreso.get().monedas;
  return `<span class="sh-buy ${missing > 0 ? 'poor' : ''}">
    <span><i class="coin"></i>${num(o.precio)}${o.antes ? ` <s>${num(o.antes)}</s>` : ''}</span>
    ${missing > 0 ? `<small>${tr('tienda.oferta.teFaltan', { n: num(missing) })}</small>` : ''}
  </span>`;
}

/** Cinta de cada tipo de oferta. */
const cat = (tipo) => tr(`tienda.cat.${tipo}`);

function cardHTML(o, featured) {
  const art = featured && previewLook(o) ? FIGHTER_HTML : artHTML(o);
  const tier = o.tipo === 'cofre' ? `c-${o.cofre}` : '';
  return `<button class="sh-card t-${o.tipo} ${tier} ${featured ? 'feat' : ''} ${o.comprado ? 'sold' : ''}" data-offer="${o.id}" ${o.comprado ? 'disabled' : ''}>
    ${o.antes && !o.comprado ? `<span class="sh-off">-${Math.round(100 - (100 * o.precio) / o.antes)}%</span>` : ''}
    <span class="sh-cat">${featured ? tr('tienda.oferta.delDia') : cat(o.tipo)}</span>
    <span class="sh-art">${art}</span>
    <span class="sh-info"><b>${o.titulo}</b><small>${note(o)}</small>${progressHTML(o)}</span>
    ${priceHTML(o)}
    ${o.comprado ? `<span class="sh-sold">${tr('tienda.oferta.vendido')}</span>` : ''}
  </button>`;
}

export class ShopScreen {
  /** @param onEarn `{ arcade, daily }`: a dónde ir a ganar monedas */
  constructor(onChange, onEarn) {
    this.root = document.getElementById('screen-shop');
    this.onChange = onChange;
    this.onEarn = onEarn;
    this.fighter = null; // el de la oferta destacada
    this.modalFighter = null; // el de la ficha abierta
    this.clock = '';
    this.day = '';
    this.root.addEventListener('click', async (e) => {
      const b = e.target.closest('button[data-offer], button[data-free]');
      if (!b) return;
      sfx.select();
      if (b.dataset.offer) return this.detail(b.dataset.offer);
      if (await showAd('tienda')) {
        tienda.freeCoins();
        toast(tr('tienda.gratis.toast', { n: tienda.FREE_COINS }), 'gold');
        this.fly(b, this.root.querySelector('.sh-wallet'));
        this.refresh();
      }
    });
  }

  refresh() {
    this.render();
    this.onChange?.();
  }

  render() {
    this.day = progreso.today();
    this.root.querySelector('.sh-wallet').innerHTML = `<i class="coin"></i><b>${num(progreso.get().monedas)}</b>`;
    this.clock = '';
    this.updateClock();

    const offers = tienda.offers();
    const feat = offers[0];
    const free = canShowAd('tienda')
      ? `<button class="sh-card t-gratis" data-free><span class="sh-dot">${tr('tienda.gratis.dot')}</span><span class="sh-cat">${tr('tienda.gratis.regalo')}</span>
          <span class="sh-art"><span class="sh-pile"><i class="coin"></i><i class="coin"></i><i class="coin"></i></span></span>
          <span class="sh-info"><b>${tr('comun.monedas', { n: tienda.FREE_COINS })}</b><small>${tr('tienda.gratis.regaloDia')}</small></span><span class="btn-ad">${adLabel(tr('comun.gratis'))}</span></button>`
      : '';
    this.root.querySelector('.sh-feat').innerHTML = cardHTML(feat, true);
    this.root.querySelector('.sh-grid').innerHTML = free + offers.slice(1).map((o) => cardHTML(o, false)).join('');
    drawHeads(this.root);
    const look = previewLook(feat);
    this.fighter = look ? makeFighter(look) : null;
    this.tick(0);
  }

  updateClock() {
    const now = new Date();
    const secs = 86400 - (now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds());
    const two = (n) => String(n).padStart(2, '0');
    const text = `${two(Math.floor(secs / 3600))}:${two(Math.floor(secs / 60) % 60)}:${two(secs % 60)}`;
    if (text === this.clock) return;
    this.clock = text;
    this.root.querySelector('.sh-reset').innerHTML = `${CLOCK_SVG}<span>${tr('tienda.reloj.nuevas', { hora: `<b>${text}</b>` })}</span>`;
  }

  /** Cada fotograma mientras la tienda está a la vista: reloj y luchadores de la vista previa. */
  tick(dt) {
    if (progreso.today() !== this.day) {
      close(); // la ficha abierta era de una oferta de ayer
      return this.render();
    }
    this.updateClock();
    for (const [f, cv] of [
      [this.fighter, this.root.querySelector('.sh-feat .sh-fighter')],
      [this.modalFighter, document.querySelector('.modal .sh-fighter')],
    ]) {
      if (!f || !cv) continue;
      f.animT += dt;
      f.animate(dt);
      drawFighter(cv, f);
    }
  }

  /** Ficha de una oferta: vista previa grande y COMPRAR. */
  detail(id) {
    const o = tienda.offers().find((x) => x.id === id);
    if (!o || o.comprado) return;
    const look = previewLook(o);
    const missing = o.precio - progreso.get().monedas;
    const nota = note(o);
    const el = ask({
      title: o.titulo,
      cls: 'sh-modal',
      close: tr('tienda.ficha.ahoraNo'),
      html: `<div class="sh-detail"><span class="sh-art">${look ? FIGHTER_HTML : artHTML(o)}</span>
        <div><p>${o.tipo === 'atuendo' ? tr('tienda.ficha.notaPone', { nota }) : tr('tienda.ficha.nota', { nota })}</p>${progressHTML(o)}
        ${missing > 0 ? `<p>${tr('tienda.ficha.faltan', { n: `<b>${num(missing)}</b>` })}</p>` : ''}</div></div>`,
      buttons:
        missing > 0
          ? [
              { label: tr('tienda.ficha.irArcade'), cls: 'btn-big', fn: () => this.onEarn.arcade() },
              { label: tr('tienda.ficha.verRetos'), cls: 'btn-big', fn: () => this.onEarn.daily() },
            ]
          : [{ label: tr('tienda.ficha.comprar', { precio: `<i class="coin"></i>${num(o.precio)}` }), cls: 'btn-big', fn: () => this.buy(o) }],
    });
    drawHeads(el);
    this.modalFighter = look ? makeFighter(look) : null;
    this.tick(0);
  }

  buy(o) {
    const r = tienda.buyOffer(o.id);
    if (r.error) return toast(r.error, 'bad');
    this.refresh();
    const card = this.root.querySelector(`[data-offer="${o.id}"]`);
    card?.classList.add('just');
    this.fly(this.root.querySelector('.sh-wallet'), card);
    if (r.cofre) openChest(r.cofre, () => this.refresh());
    else if (o.tipo === 'accesorio') this.chooseWearer(o);
    else toast(tr('tienda.toast.comprado'), 'gold');
  }

  /** Tras comprar un accesorio: a quién ponérselo (a varios si se quiere). */
  chooseWearer(o) {
    const list = wearers();
    if (!list.length) return toast(tr('tienda.toast.enLuchadores'), 'gold');
    const el = ask({
      title: tr('tienda.accesorio.titulo'),
      cls: 'sh-modal',
      close: tr('tienda.accesorio.listo'),
      html: `<p>${tr('tienda.accesorio.texto', { accesorio: accessory(o.accesorio).nombre })}</p>
        <div class="sh-who">${list
          .map((c) => {
            const on = col.equippedAccessory(c.id) === o.accesorio;
            return `<button data-who="${c.id}" class="${on ? 'on' : ''}">${headHTML(c.id, o.accesorio)}<span>${c.name}</span></button>`;
          })
          .join('')}</div>`,
    });
    drawHeads(el);
    el.querySelector('.sh-who').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-who]');
      if (!b) return;
      sfx.select();
      col.buyOrEquipExtra('acc', b.dataset.who, o.accesorio); // ya es tuyo: solo se pone
      b.classList.add('on');
      this.refresh();
    });
  }

  /** Monedas que vuelan de un elemento a otro. */
  fly(from, to) {
    if (!from || !to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const center = (el) => {
      const r = el.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    };
    const [x0, y0] = center(from);
    const [x1, y1] = center(to);
    for (let i = 0; i < 8; i++) {
      const coin = document.createElement('i');
      coin.className = 'coin sh-fly';
      document.body.appendChild(coin);
      const dx = (Math.random() - 0.5) * 80;
      const dy = (Math.random() - 0.5) * 80;
      coin.animate(
        [
          { transform: `translate(${x0}px, ${y0}px) scale(.6)` },
          { transform: `translate(${x0 + dx}px, ${y0 + dy}px) scale(1.1)`, offset: 0.35 },
          { transform: `translate(${x1}px, ${y1}px) scale(.7)` },
        ],
        { duration: 650, delay: i * 45, easing: 'ease-in-out', fill: 'both' },
      ).onfinish = () => coin.remove();
    }
  }
}
