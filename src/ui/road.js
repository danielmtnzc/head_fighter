// Pantalla del camino de premios y la temporada: camino de puntos (un viaje por las arenas, con tu cabeza marcando por dónde
// vas y el siguiente premio abajo) y pase de la temporada (premio final a la vista y fila de niveles).
import * as esc from '../escalera.js';
import * as tienda from '../tienda.js';
import * as progreso from '../progreso.js';
import { sfx } from '../engine/audio.js';
import { chestHTML, openChest } from './chests.js';
import { ask, toast } from './modal.js';
import { PATH_SVG } from './stats.js';
import { drawHeads, headHTML } from './shop.js';
import { pickHero } from './hero.js';
import { ROSTER } from '../characters/roster.js';
import * as col from '../coleccion.js';
import { STAGES } from '../stages/index.js';
import { Fighter } from '../characters/fighter.js';
import { drawFighterPreview, POSE_BOX } from '../characters/fighterRenderer.js';
import { tr, num } from '../i18n/index.js';

const ICON = {
  monedas: () => '<i class="coin"></i>',
  cofre: (p) => chestHTML(p.cofre, 3.4),
  arena: () => '<span class="rd-ico arena">▲</span>',
  personaje: () => '<span class="rd-ico char">☻</span>',
  accesorio: () => '<span class="rd-ico acc">★</span>',
};

const START = 'azotea';
/** Puntos de pase por combate (los reparte applyPase en escalera.js). */
const PUNTOS = { victoria: 10 };
/** Motivo de fondo de cada temporada, según su accesorio. */
const MOTIVOS = { 'cinta-botijo': '🏺', 'cinta-verbena': '🏮', 'cinta-jamon': '🍖', 'cinta-sierra': '❄' };
const { w: W, h: H } = POSE_BOX;
const heightOf = ({ head, body }) => (88 + 40 * (head.size || 1) + ((body.legs || 1) - 1) * 21) * (body.scale || 1);

/** Postal de un escenario (se dibuja una vez y se guarda). */
const postcards = new Map();
function postcard(id) {
  if (!postcards.has(id)) {
    const stage = STAGES.find((s) => s.id === id);
    const cv = document.createElement('canvas');
    const view = { w: 960, h: 540, groundY: 430 };
    cv.width = view.w;
    cv.height = view.h;
    const c = cv.getContext('2d');
    stage.drawBackground(c, view, { x: 0, y: 0, zoom: 1, sx: 0, sy: 0 }, 2);
    c.translate(view.w / 2, view.groundY);
    stage.drawFloor(c);
    postcards.set(id, cv.toDataURL('image/jpeg', 0.8));
  }
  return postcards.get(id);
}

/** Cabeza que marca tu sitio y la que luce los accesorios. */
const heroCfg = () => pickHero(ROSTER) || ROSTER[0];

/** Quién luce los accesorios: tu luchador o, si es de foto, el primero dibujado. */
const model = () => (heroCfg().head.art ? heroCfg() : ROSTER.find((c) => c.head.art));

/** Dibujo grande del premio de un tramo. */
function art(p) {
  if (p.tipo === 'cofre') return chestHTML(p.cofre, 6.4);
  if (p.tipo === 'monedas') return '<span class="rd-pile"><i class="coin"></i><i class="coin"></i><i class="coin"></i></span>';
  if (p.tipo === 'accesorio') {
    const who = model();
    return who ? headHTML(who.id, p.accesorio) : ICON.accesorio();
  }
  if (p.tipo === 'personaje') {
    const locked = ROSTER.filter((c) => !col.isUnlocked(c.id));
    const list = (locked.length ? locked : ROSTER).slice(0, 3);
    return `<span class="rd-heads">${list.map((c) => headHTML(c.id)).join('')}</span>`;
  }
  return ICON[p.tipo](p);
}

export class RoadScreen {
  constructor(onChange, onPlay) {
    this.onPlay = onPlay;
    this.root = document.getElementById('screen-road');
    this.onChange = onChange;
    this.tab = 'camino';
    this.fighter = null; // el del escaparate de la temporada
    this.root.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-act]');
      if (!b) return;
      sfx.select();
      if (b.dataset.act === 'play') return this.onPlay?.();
      if (b.dataset.act === 'help') return this.help();
      if (b.dataset.act === 'tab') {
        this.tab = b.dataset.tab;
        return this.render();
      }
      if (b.dataset.act === 'all') return this.claimAll();
      const r = b.dataset.act === 'road' ? tienda.claimRoad() : tienda.claimPass();
      if (!r) return;
      if (r.cofre) openChest(r.cofre, () => this.refresh());
      else toast(r.texto, 'gold');
      this.refresh();
    });
  }

  refresh() {
    this.render();
    this.onChange?.();
  }

  render() {
    const d = progreso.get();
    this.root.querySelector('.rd-now').innerHTML = `<button class="rd-help" data-act="help" aria-label="${tr('progreso.camino.ayudaAria')}">?</button>
      <span class="rd-trophy">${PATH_SVG}</span><b>${num(d.trofeos)}</b><small>${tr('progreso.camino.record', { n: d.trofeosMax })}</small>`;
    this.root.querySelectorAll('.rd-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === this.tab));
    const body = this.root.querySelector('.rd-body');
    const camino = this.tab === 'camino';
    const pass = camino ? null : esc.passState();
    this.fighter = null;
    body.innerHTML = camino ? this.roadHTML(d) : this.passHTML(pass);
    this.root.querySelector('.rd-next').innerHTML = camino ? this.nextHTML(d) : this.passNextHTML(pass);
    drawHeads(body);
    if (camino) this.layoutRoad(d);
    else this.layoutPass(pass);
  }

  /** Coloca la senda, la parte recorrida y tu cabeza según dónde han quedado los tramos. */
  layoutRoad(d) {
    const track = this.root.querySelector('.rd-track');
    const world = track.querySelector('.rd-world');
    const origin = world.getBoundingClientRect().left;
    const points = [...world.querySelectorAll('[data-t]')].map((n) => {
      const r = n.getBoundingClientRect();
      return { t: Number(n.dataset.t), x: r.left + r.width / 2 - origin };
    });
    if (!points.length || !world.offsetWidth) return; // aún oculta: se coloca al mostrarse
    let x = points.at(-1).x;
    const i = points.findIndex((p) => p.t > d.trofeos);
    if (i > 0) {
      const a = points[i - 1];
      const b = points[i];
      x = a.x + ((d.trofeos - a.t) / (b.t - a.t)) * (b.x - a.x);
    }
    const line = world.querySelector('.rd-line');
    line.style.left = `${points[0].x}px`;
    line.style.width = `${points.at(-1).x - points[0].x}px`;
    line.firstElementChild.style.width = `${Math.max(0, x - points[0].x)}px`;
    world.querySelector('.rd-me').style.left = `${x}px`;
    // el camino se abre por donde vas (o por el premio que tienes sin cobrar)
    const ready = world.querySelector('.rd-node.ready');
    const focus = ready ? ready.getBoundingClientRect().left - origin : x;
    track.scrollLeft = focus - track.clientWidth * 0.3;
  }

  roadHTML(d) {
    // una zona por arena: del hito de la arena hasta el siguiente
    const zones = [{ arena: START, at: 0, nodes: [] }];
    esc.CAMINO.forEach((hito, i) => {
      if (hito.premio.tipo === 'arena') zones.push({ arena: hito.premio.arena, at: hito.trofeos, nodes: [] });
      zones.at(-1).nodes.push({ ...hito, i });
    });
    const node = (h) => {
      const got = h.i < d.camino;
      const ready = !got && d.trofeosMax >= h.trofeos;
      const cls = got ? 'got' : ready ? 'ready' : h.i === d.camino ? 'next' : 'far';
      const arena = h.premio.tipo === 'arena';
      const inner = arena
        ? `<img src="${postcard(h.premio.arena)}" alt=""><b>${esc.arenaName(h.premio.arena)}</b><small>${d.trofeosMax >= h.trofeos ? tr('progreso.camino.arenaAbierta') : tr('progreso.camino.arenaNueva')}</small>`
        : `<span class="rd-art">${art(h.premio)}</span><small>${tienda.prizeLabel(h.premio)}</small>`;
      const claim = ready && h.i === d.camino;
      return `<div class="rd-node ${cls} p-${h.premio.tipo}">
        <${claim ? 'button data-act="road"' : 'div'} class="rd-prize">${inner}${claim ? `<span class="rd-claim">${tr('progreso.camino.cobrar')}</span>` : ''}${got ? '<i class="rd-ok">✓</i>' : ''}</${claim ? 'button' : 'div'}>
        <span class="rd-at" data-t="${h.trofeos}">${num(h.trofeos)}</span>
      </div>`;
    };
    const html = zones.map((z) => {
      const locked = d.trofeosMax < z.at;
      const start = z.at
        ? ''
        : `<div class="rd-node rd-start"><div><b>${esc.arenaName(START)}</b><small>${tr('progreso.camino.yArena', { arena: esc.arenaName('estadio') })}</small></div><span class="rd-at" data-t="0">0</span></div>`;
      return `<div class="rd-zone ${locked ? 'locked' : ''}" style="background-image:url(${postcard(z.arena)})">${start}${z.nodes.map(node).join('')}</div>`;
    }).join('');
    return `<div class="rd-track"><div class="rd-world">${html}<div class="rd-line"><em></em></div><div class="rd-me">${headHTML(heroCfg().id)}</div></div></div>`;
  }

  /** Franja de abajo: lo que hay que cobrar o lo que falta para el siguiente premio. */
  nextHTML(d) {
    const paso = esc.CAMINO[d.camino];
    if (!paso) return `<div class="rd-goal"><span><b>${tr('progreso.camino.completado')}</b></span></div>`;
    const ready = d.trofeosMax >= paso.trofeos;
    const from = esc.CAMINO[d.camino - 1]?.trofeos ?? 0;
    const k = ready ? 1 : Math.max(0, Math.min(1, (d.trofeos - from) / (paso.trofeos - from)));
    const label = tienda.prizeLabel(paso.premio);
    return `<div class="rd-goal ${ready ? 'ready' : ''}"><span>
        <b>${ready ? tr('progreso.camino.premioListo', { label }) : tr('progreso.camino.faltan', { faltan: `<em>${num(paso.trofeos - d.trofeos)}</em>`, label })}</b>
        <i><em style="width:${Math.round(k * 100)}%"></em></i></span>
      <button class="btn-big" data-act="${ready ? 'road' : 'play'}">${ready ? tr('progreso.camino.cobrar') : tr('progreso.camino.jugar')}</button></div>`;
  }

  help() {
    const pass = this.tab === 'pase';
    ask({
      title: pass ? tr('progreso.camino.tituloPase') : tr('progreso.camino.tituloCamino'),
      close: tr('progreso.camino.vale'),
      html: pass
        ? `<p>${tr('progreso.camino.paseAyuda1', { online: esc.PASE.online.victoria, arcade: esc.PASE.arcade.victoria, jefe: esc.PASE.arcade.jefe, jugar: esc.PASE.jugar, puntos: esc.PASE_PUNTOS })}</p>
          <p>${tr('progreso.camino.paseAyuda2')}</p>
          <p>${tr('progreso.camino.paseAyuda3')}</p>`
        : `<p>${tr('progreso.camino.caminoAyuda1')}</p>
          <p>${tr('progreso.camino.caminoAyuda2')}</p>
          <p>${tr('progreso.camino.caminoAyuda3')}</p>`,
      buttons: [],
    });
  }

  /** Escaparate con el premio final y fila de niveles. */
  passHTML(p) {
    const last = esc.passReward(esc.PASE_NIVELES);
    const cards = Array.from({ length: esc.PASE_NIVELES }, (_, k) => {
      const n = k + 1;
      const pr = esc.passReward(n);
      const got = n <= p.cobrados;
      const ready = !got && n <= p.nivel;
      const claim = ready && n === p.cobrados + 1;
      const cls = got ? 'got' : ready ? 'ready' : n === p.nivel + 1 ? 'next' : '';
      const tag = claim ? 'button data-act="pass"' : 'div';
      return `<div class="rd-node ps-node ${cls} ${n % 5 === 0 ? 'big' : ''}">
        <${tag} class="rd-prize"><span class="rd-art">${art(pr)}</span><small>${tienda.prizeLabel(pr)}</small>${claim ? `<span class="rd-claim">${tr('progreso.camino.cobrar')}</span>` : ''}${got ? '<i class="rd-ok">✓</i>' : ''}</${claim ? 'button' : 'div'}>
        <span class="rd-at">${n}</span>
      </div>`;
    }).join('');
    const motif = `<span>${MOTIVOS[p.accesorio] || '★'}</span>`.repeat(24);
    return `<div class="ps-wrap" style="--sc:${p.color}">
      <div class="ps-show">
        <b>${p.nombre}</b>
        <small class="ps-days ${p.diasQuedan <= 3 ? 'soon' : ''}">${p.diasQuedan === 1 ? tr('progreso.camino.ultimoDia') : tr('progreso.camino.quedanDias', { n: p.diasQuedan })}</small>
        <canvas class="ps-fighter" width="${W * 2}" height="${H * 2}"></canvas>
        <span class="ps-final">${tr('progreso.camino.nivelFinal', { n: esc.PASE_NIVELES, premio: tienda.prizeLabel(last) })}</span>
      </div>
      <div class="rd-track ps-track"><div class="rd-world"><div class="ps-motif" aria-hidden="true">${motif}</div>${cards}<div class="rd-line"><em></em></div></div></div>
    </div>`;
  }

  /** Senda de nivel a nivel, escaparate y posición inicial. */
  layoutPass(p) {
    const who = model();
    if (who) {
      const look = col.withOutfit(who, col.equipped(who.id), p.accesorio);
      this.fighter = new Fighter(look, 0);
      this.fighter.state = 'win';
      this.tick(0);
    }
    const track = this.root.querySelector('.rd-track');
    const world = track.querySelector('.rd-world');
    if (!world.offsetWidth) return;
    const origin = world.getBoundingClientRect().left;
    const xs = [...world.querySelectorAll('.rd-at')].map((n) => {
      const r = n.getBoundingClientRect();
      return r.left + r.width / 2 - origin;
    });
    // la senda arranca en el borde (0 puntos) y avanza también entre nivel y nivel
    const level = p.puntos / esc.PASE_PUNTOS;
    const i = Math.min(xs.length, Math.floor(level));
    const prev = i ? xs[i - 1] : 0;
    const x = i >= xs.length ? xs.at(-1) : prev + (level - i) * (xs[i] - prev);
    const line = world.querySelector('.rd-line');
    line.style.left = '0px';
    line.style.width = `${xs.at(-1)}px`;
    line.firstElementChild.style.width = `${x}px`;
    const ready = world.querySelector('.rd-node.ready');
    const focus = ready ? ready.getBoundingClientRect().left - origin : x;
    track.scrollLeft = focus - track.clientWidth * 0.3;
  }

  passNextHTML(p) {
    const pending = p.nivel - p.cobrados;
    if (pending > 0) {
      const label = pending === 1 ? tienda.prizeLabel(esc.passReward(p.nivel)) : tr('progreso.camino.nPremios', { n: pending });
      return `<div class="rd-goal ready"><span><b>${tr('progreso.camino.porCobrar', { label })}</b><i><em style="width:100%"></em></i></span>
        <button class="btn-big" data-act="${pending === 1 ? 'pass' : 'all'}">${pending === 1 ? tr('progreso.camino.cobrar') : tr('progreso.camino.cobrarTodo')}</button></div>`;
    }
    if (p.nivel >= esc.PASE_NIVELES) return `<div class="rd-goal"><span><b>${tr('progreso.camino.paseCompleto')}</b></span></div>`;
    const missing = (p.nivel + 1) * esc.PASE_PUNTOS - p.puntos;
    const wins = Math.ceil(missing / PUNTOS.victoria);
    const k = 1 - missing / esc.PASE_PUNTOS;
    return `<div class="rd-goal"><span>
        <b>${tr('progreso.camino.faltanNivel', { n: wins, nivel: p.nivel + 1, label: tienda.prizeLabel(esc.passReward(p.nivel + 1)), faltan: `<em>${num(missing)}</em>` })}</b>
        <i><em style="width:${Math.round(k * 100)}%"></em></i></span>
      <button class="btn-big" data-act="play">${tr('progreso.camino.jugar')}</button></div>`;
  }

  /** Cobra todos los niveles pendientes y enseña los cofres uno detrás de otro. */
  claimAll() {
    const chests = [];
    const texts = [];
    for (let r = tienda.claimPass(); r; r = tienda.claimPass()) {
      if (r.cofre) chests.push(r.cofre);
      else texts.push(r.texto);
    }
    this.refresh();
    const next = () => {
      const c = chests.shift();
      if (c) return openChest(c, next);
      this.refresh();
      if (texts.length) toast(texts.join(' · '), 'gold');
    };
    next();
  }

  /** Cada fotograma con la pantalla a la vista: anima el luchador del escaparate. */
  tick(dt) {
    const f = this.fighter;
    const cv = f && this.root.querySelector('.ps-fighter');
    if (!cv) return;
    f.animT += dt;
    f.animate(dt);
    const c = cv.getContext('2d');
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, W, H);
    drawFighterPreview(c, f, W / 2, H - 14, Math.min(1.6, 232 / heightOf(f.cfg)));
  }
}
