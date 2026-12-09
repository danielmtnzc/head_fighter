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

const fmt = (n) => n.toLocaleString('es-ES');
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
    this.root.querySelector('.rd-now').innerHTML = `<button class="rd-help" data-act="help" aria-label="Cómo funciona el camino">?</button>
      <span class="rd-trophy">${PATH_SVG}</span><b>${fmt(d.trofeos)}</b><small>récord ${fmt(d.trofeosMax)}</small>`;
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
    esc.CAMINO.forEach((t, i) => {
      if (t.premio.tipo === 'arena') zones.push({ arena: t.premio.arena, at: t.trofeos, nodes: [] });
      zones.at(-1).nodes.push({ ...t, i });
    });
    const node = (t) => {
      const got = t.i < d.camino;
      const ready = !got && d.trofeosMax >= t.trofeos;
      const cls = got ? 'got' : ready ? 'ready' : t.i === d.camino ? 'next' : 'far';
      const arena = t.premio.tipo === 'arena';
      const inner = arena
        ? `<img src="${postcard(t.premio.arena)}" alt=""><b>${esc.arenaName(t.premio.arena)}</b><small>${d.trofeosMax >= t.trofeos ? 'Arena abierta' : '🔒 Arena nueva'}</small>`
        : `<span class="rd-art">${art(t.premio)}</span><small>${tienda.prizeLabel(t.premio)}</small>`;
      const claim = ready && t.i === d.camino;
      return `<div class="rd-node ${cls} p-${t.premio.tipo}">
        <${claim ? 'button data-act="road"' : 'div'} class="rd-prize">${inner}${claim ? '<span class="rd-claim">¡COBRAR!</span>' : ''}${got ? '<i class="rd-ok">✓</i>' : ''}</${claim ? 'button' : 'div'}>
        <span class="rd-at" data-t="${t.trofeos}">${fmt(t.trofeos)}</span>
      </div>`;
    };
    const html = zones.map((z) => {
      const locked = d.trofeosMax < z.at;
      const start = z.at
        ? ''
        : `<div class="rd-node rd-start"><div><b>${esc.arenaName(START)}</b><small>y ${esc.arenaName('estadio')}</small></div><span class="rd-at" data-t="0">0</span></div>`;
      return `<div class="rd-zone ${locked ? 'locked' : ''}" style="background-image:url(${postcard(z.arena)})">${start}${z.nodes.map(node).join('')}</div>`;
    }).join('');
    return `<div class="rd-track"><div class="rd-world">${html}<div class="rd-line"><em></em></div><div class="rd-me">${headHTML(heroCfg().id)}</div></div></div>`;
  }

  /** Franja de abajo: lo que hay que cobrar o lo que falta para el siguiente premio. */
  nextHTML(d) {
    const t = esc.CAMINO[d.camino];
    if (!t) return '<div class="rd-goal"><span><b>¡Camino completado!</b></span></div>';
    const ready = d.trofeosMax >= t.trofeos;
    const from = esc.CAMINO[d.camino - 1]?.trofeos ?? 0;
    const k = ready ? 1 : Math.max(0, Math.min(1, (d.trofeos - from) / (t.trofeos - from)));
    const label = tienda.prizeLabel(t.premio);
    return `<div class="rd-goal ${ready ? 'ready' : ''}"><span>
        <b>${ready ? `¡Premio listo! ${label}` : `Te faltan <em>${fmt(t.trofeos - d.trofeos)}</em> puntos: ${label}`}</b>
        <i><em style="width:${Math.round(k * 100)}%"></em></i></span>
      <button class="btn-big" data-act="${ready ? 'road' : 'play'}">${ready ? '¡COBRAR!' : 'JUGAR'}</button></div>`;
  }

  help() {
    const pass = this.tab === 'pase';
    ask({
      title: pass ? 'TEMPORADA' : 'CAMINO',
      close: 'VALE',
      html: pass
        ? `<p>Online y arcade dan puntos: ganar +${esc.PASE.online.victoria} online y +${esc.PASE.arcade.victoria} en arcade (jefe +${esc.PASE.arcade.jefe}), jugar +${esc.PASE.jugar}. Cada ${esc.PASE_PUNTOS} puntos subes un nivel. JUGAR es entrenamiento y no da puntos.</p>
          <p>Cada temporada dura 28 días. Al empezar otra, el pase vuelve a cero; el camino no se reinicia.</p>
          <p>Cobra tus premios antes de que acabe.</p>`
        : `<p>El camino avanza con tus trofeos online, también contra los bots: ganar da +30.</p>
          <p>Perder quita 5 trofeos si tienes menos de 150, 10 de 150 a 299 y 15 desde 300. Los premios que ya alcanzaste no se pierden.</p>
          <p>Hace falta un perfil. JUGAR y el arcade no dan trofeos.</p>`,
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
        <${tag} class="rd-prize"><span class="rd-art">${art(pr)}</span><small>${tienda.prizeLabel(pr)}</small>${claim ? '<span class="rd-claim">¡COBRAR!</span>' : ''}${got ? '<i class="rd-ok">✓</i>' : ''}</${claim ? 'button' : 'div'}>
        <span class="rd-at">${n}</span>
      </div>`;
    }).join('');
    const motif = `<span>${MOTIVOS[p.accesorio] || '★'}</span>`.repeat(24);
    return `<div class="ps-wrap" style="--sc:${p.color}">
      <div class="ps-show">
        <b>${p.nombre}</b>
        <small class="ps-days ${p.diasQuedan <= 3 ? 'soon' : ''}">${p.diasQuedan === 1 ? '¡Último día!' : `Quedan ${p.diasQuedan} días`}</small>
        <canvas class="ps-fighter" width="${W * 2}" height="${H * 2}"></canvas>
        <span class="ps-final">Nivel ${esc.PASE_NIVELES}: ${tienda.prizeLabel(last)}</span>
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
      const label = pending === 1 ? tienda.prizeLabel(esc.passReward(p.nivel)) : `${pending} premios`;
      return `<div class="rd-goal ready"><span><b>¡Tienes ${label} por cobrar!</b><i><em style="width:100%"></em></i></span>
        <button class="btn-big" data-act="${pending === 1 ? 'pass' : 'all'}">${pending === 1 ? '¡COBRAR!' : 'COBRAR TODO'}</button></div>`;
    }
    if (p.nivel >= esc.PASE_NIVELES) return '<div class="rd-goal"><span><b>¡Pase completado!</b></span></div>';
    const missing = (p.nivel + 1) * esc.PASE_PUNTOS - p.puntos;
    const wins = Math.ceil(missing / PUNTOS.victoria);
    const k = 1 - missing / esc.PASE_PUNTOS;
    return `<div class="rd-goal"><span>
        <b>Nivel ${p.nivel + 1}: ${tienda.prizeLabel(esc.passReward(p.nivel + 1))} · faltan <em>${missing}</em> puntos (${wins} ${wins === 1 ? 'victoria' : 'victorias'})</b>
        <i><em style="width:${Math.round(k * 100)}%"></em></i></span>
      <button class="btn-big" data-act="play">JUGAR</button></div>`;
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
