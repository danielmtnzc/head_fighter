// ENTRADA DE ÑAÑI: «Tiro al pato». Suena el organillo de feria y llega andando con la escopeta de
// caseta al hombro; la carga (¡chac, chac!), sube un pato de cartón al otro lado, apunta y le da
// con el corcho: el pato se da la vuelta, ¡PREMIO! Luego tira la escopeta por detrás del hombro.
// Rótulo de caseta: cartel de bombillas que se encienden en carrusel, cinta y entradas de feria.
import { Entrance, SEG, OUTLINE, lerp, rand, prog, ramp, backOut, window01, write, badges, rect, circle, poly, tone, noise } from './base.js';
import shotgun from '../combat/specials/shotgun.js';
import { tr, pj } from '../i18n/index.js';

const WALK = [0, 0.55];
const PUMP = [0.62, 0.76];
const DUCK = 0.78;
const AIM = 0.92;
const FIRE = 1.1;
const TOSS = 1.42;
const BULB_ON = '#fff3a8';
const DUCK_Y = 112; // altura del pato de cartón

class Fairground extends Entrance {
  static fonts = ['circus'];

  begin() {
    const p = this.p;
    p.rest('walk');
    p.x = this.home - this.dir * 260;
    p.vx = this.dir * 120;
    p.set('walk', { prop: shotgun.prop, expr: 'idle' });
    [392, 523, 659, 523, 784, 659].forEach((f, i) => tone({ type: 'triangle', f, dur: 0.14, vol: 0.09, delay: i * 0.11 }));
    this.lights = Array.from({ length: 14 }, (_, i) => [Math.random(), Math.random() * 0.6, ['#ff3d5a', '#ffd23f', '#7df9ff', '#8dff6a'][i % 4], rand(18, 40)]);
  }

  /** Pato de cartón: x, altura del palo y vuelta (0 de frente, 1 tumbado). */
  duck(t) {
    return { x: this.home + this.dir * 175, up: backOut(prog(t, DUCK, DUCK + 0.16)), flip: ramp(t, FIRE + 0.08, FIRE + 0.3) };
  }

  act(t) {
    const { p, fx, home, dir } = this;
    const sp = this.cfg.special;
    if (t < WALK[1]) {
      p.x = lerp(home - dir * 260, home, ramp(t, WALK[0], WALK[1]));
      p.walkPhase += 0.3;
    }
    if (this.cue('stop', WALK[1])) {
      p.x = home;
      p.vx = 0;
      p.set('gunDraw', { prop: shotgun.prop });
    }
    this.each('pump', PUMP[0], PUMP[1], 0.14, () => {
      noise({ dur: 0.05, vol: 0.4, freq: 3000, type: 'highpass' });
      tone({ type: 'square', f: 240, f2: 160, dur: 0.05, vol: 0.12 });
      p.pose.sx = 1.06;
      p.pose.sy = 0.95;
      fx.text(home + dir * 20, -210, tr('entrada.fairground.chac'), '#fff', 22, 0.3, rand(-0.2, 0.2));
    });
    if (this.cue('duck', DUCK)) tone({ type: 'sine', f: 600, f2: 900, dur: 0.12, vol: 0.1 });
    if (this.cue('aim', AIM)) p.set('gunAim', { prop: shotgun.prop, expr: 'attack' });
    if (this.cue('fire', FIRE)) {
      p.set('gunRecoil', { prop: shotgun.prop, expr: 'attack' });
      p.action.s.fired = true;
      fx.impact(home + dir * 85, -96, 1, '#fff3a8');
      tone({ type: 'sine', f: 700, f2: 1500, dur: 0.06, vol: 0.25 });
      noise({ dur: 0.12, vol: 0.4, freq: 2000 });
    }
    if (this.cue('hit', FIRE + 0.08)) {
      const d = this.duck(t);
      fx.impact(d.x, -DUCK_Y, 2, sp.fx?.color || '#ff9f45');
      fx.text(d.x, -DUCK_Y - 80, tr('entrada.fairground.premio'), '#ffd23f', 40, 0.7, -dir * 0.12);
      for (let i = 0; i < 14; i++) fx.debris(d.x, -DUCK_Y, 1, ['#ff3d5a', '#ffd23f', '#7df9ff', '#fff'][i % 4], 420);
      [1568, 2093, 1568, 2093].forEach((f, i) => tone({ type: 'triangle', f, dur: 0.18, vol: 0.12, delay: i * 0.09 }));
    }
    if (this.cue('recover', FIRE + 0.16)) p.set('gunAim', { prop: shotgun.prop, expr: 'win' });
    if (this.cue('toss', TOSS)) {
      p.set('win', { expr: 'win' });
      this.gun = { x: home + dir * 20, y: -120, at: t };
      noise({ dur: 0.18, vol: 0.12, freq: 1800 });
    }
    if (this.cue('idle', 1.58)) p.set('idle', { expr: 'idle' });
  }

  festive() {
    return window01(this.t, 0, SEG - 0.04, 0.15, 0.3);
  }

  drawBackdrop(ctx, view) {
    const k = this.festive();
    if (k <= 0) return;
    ctx.save();
    ctx.fillStyle = `rgba(20,6,30,${0.45 * k})`;
    ctx.fillRect(0, 0, view.w, view.h);
    // luces de feria desenfocadas
    for (const [x, y, c, r] of this.lights) {
      ctx.globalAlpha = k * (0.18 + 0.12 * Math.sin(this.t * 6 + x * 20));
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(x * view.w, y * view.h, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawBack(ctx) {
    const t = this.t;
    if (t < DUCK) return;
    const d = this.duck(t);
    const fade = 1 - ramp(t, SEG - 0.3, SEG - 0.05);
    ctx.save();
    ctx.globalAlpha = fade;
    // palo y raíl
    rect(ctx, '#8a5a32', d.x - 4, lerp(0, -DUCK_Y + 10, d.up), 8, (DUCK_Y - 10) * d.up, 2, 2);
    ctx.translate(d.x, lerp(20, -DUCK_Y, d.up));
    ctx.scale(1, 1 - 2 * d.flip); // se da la vuelta hacia atrás
    ctx.scale(this.dir * -1, 1);
    // pato de cartón
    const body = d.flip > 0.5 ? '#c9b48a' : '#ffd23f';
    shapeDuck(ctx, body);
    ctx.restore();
  }

  drawFront(ctx) {
    if (!this.gun) return;
    // escopeta lanzada por detrás del hombro
    const age = this.t - this.gun.at;
    if (age > 0.4) return;
    const x = this.gun.x - this.dir * age * 700;
    const y = this.gun.y - age * 500 + age * age * 1200;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-this.dir * age * 16);
    ctx.scale(this.dir, 1);
    shotgun.prop(ctx, this.p, { t: 1, s: { fired: true } }, this.cfg.special);
    ctx.restore();
  }

  drawCard(ctx, view) {
    const c = this.card(0.5, 0.01);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const bw = Math.min(w, 420);
    const bh = 112;
    const drop = backOut(prog(this.t, 0.5, 0.82));
    const y = lerp(-bh, view.h * 0.17, drop);
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(x, y);
    // tablero con remate en arco
    shapeBoard(ctx, bw, bh);
    // bombillas en carrusel
    const n = 22;
    const on = Math.floor(this.t * 14);
    for (let i = 0; i < n; i++) {
      const [bx, by] = boardPoint(bw, bh, i / n);
      const lit = (i + on) % 3 !== 0;
      if (lit) {
        ctx.fillStyle = 'rgba(255,243,168,0.35)';
        ctx.beginPath();
        ctx.arc(bx, by, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      circle(ctx, lit ? BULB_ON : '#7a5a3a', bx, by, 4.5, 1.5);
    }
    const name = this.cfg.name.toUpperCase();
    write(ctx, name, 0, 8, { font: 'circus', size: 54, color: '#fff1d6', stroke: OUTLINE, line: 11, maxW: bw - 70 });
    write(ctx, name, 0, 5, { font: 'circus', size: 54, color: '#d62828', maxW: bw - 70 });
    // cinta con la frase
    const ry = bh / 2 + 22;
    const rw = Math.min(bw * 1.05, measureRibbon(ctx, pj(this.cfg, 'tagline') || '') + 70);
    for (const s of [-1, 1]) poly(ctx, '#9b1b1b', [[s * rw / 2, ry - 14], [s * (rw / 2 + 26), ry - 14], [s * (rw / 2 + 16), ry], [s * (rw / 2 + 26), ry + 14], [s * rw / 2, ry + 14]], 3);
    rect(ctx, '#d62828', -rw / 2, ry - 17, rw, 34, 3, 3);
    write(ctx, pj(this.cfg, 'tagline') || '', 0, ry, { font: 'circus', size: 19, color: '#fff1d6', maxW: rw - 30 });
    // entradas de feria
    badges(ctx, this.cfg, 0, ry + 40, {
      font: 'circus', size: 17, align: 'center', short: true, padX: 14, h: 29, color: () => '#5a2a10',
      chip: (cx, g, bx, by, bw2, bh2) => {
        rect(cx, '#fff1d6', bx, by, bw2, bh2, 3, 2);
        cx.fillStyle = g.color;
        cx.fillRect(bx + 2, by + 2, 6, bh2 - 4);
        cx.fillRect(bx + bw2 - 8, by + 2, 6, bh2 - 4);
        cx.setLineDash([3, 3]);
        cx.strokeStyle = '#5a2a10';
        cx.lineWidth = 1.2;
        cx.strokeRect(bx + 10, by + 3, bw2 - 20, bh2 - 6);
        cx.setLineDash([]);
      },
    });
    ctx.restore();
  }
}

function measureRibbon(ctx, str) {
  ctx.save();
  ctx.font = "19px 'Sancreek', Georgia, serif";
  const w = ctx.measureText(str).width;
  ctx.restore();
  return w;
}

/** Punto del borde del tablero (k de 0 a 1 alrededor). */
function boardPoint(w, h, k) {
  const top = w * 0.9;
  const per = top + h * 2 + w;
  let d = k * per;
  if (d < top) {
    const a = Math.PI + (d / top) * Math.PI;
    return [Math.cos(a) * (w / 2 - 12), -h / 2 + 10 + Math.sin(a) * 26];
  }
  d -= top;
  if (d < h) return [w / 2 - 12, -h / 2 + 10 + d * ((h - 20) / h)];
  d -= h;
  if (d < w) return [w / 2 - 12 - d * ((w - 24) / w), h / 2 - 10];
  d -= w;
  return [-w / 2 + 12, h / 2 - 10 - d * ((h - 20) / h)];
}

function shapeBoard(ctx, w, h) {
  const path = () => {
    ctx.moveTo(-w / 2, h / 2);
    ctx.lineTo(-w / 2, -h / 2 + 10);
    ctx.ellipse(0, -h / 2 + 10, w / 2, 38, 0, Math.PI, 0);
    ctx.lineTo(w / 2, h / 2);
    ctx.closePath();
  };
  ctx.beginPath();
  path();
  ctx.fillStyle = '#d62828';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.save();
  ctx.translate(0, 4);
  ctx.scale(0.9, 0.84);
  ctx.beginPath();
  path();
  ctx.fillStyle = '#fff1d6';
  ctx.fill();
  ctx.restore();
}

function shapeDuck(ctx, body) {
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.ellipse(0, 0, 34, 20, 0, 0, Math.PI * 2);
  ctx.moveTo(18, -10);
  ctx.arc(22, -24, 15, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.fillStyle = '#ff8a1f';
  ctx.beginPath();
  ctx.moveTo(35, -26);
  ctx.lineTo(50, -21);
  ctx.lineTo(35, -17);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.arc(25, -28, 3, 0, Math.PI * 2);
  ctx.fill();
  // ala y diana
  ctx.strokeStyle = 'rgba(26,16,38,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-6, 2, 12, 0.2, Math.PI - 0.2);
  ctx.stroke();
  ctx.fillStyle = '#e63946';
  ctx.beginPath();
  ctx.arc(-6, -2, 5, 0, Math.PI * 2);
  ctx.fill();
}

export default Fairground;
