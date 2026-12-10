// REMATE DE BRASAS: «La barbacoa». Programa de cocina en directo: el rival sale en una
// parrilla, le cae la sal de un salero gigante, Brasas le da la vuelta dos veces con la
// espátula, flambeado final, campana de plata... y se sirve en plato con una manzana en la
// boca y la banderita de «al punto». Brasas, con gorro de chef, lanza un beso de cocinero.
import { Scene, scene, OUTLINE, FONT, lerp, rand, prog, ramp, backOut, window01, text, label, circle, rect, oval, poly, face, sfx } from './scene.js';
import { tr, pj } from '../../i18n/index.js';

const GRILL = 2.3;
const SALT = [2.75, 3.55];
const FLIPS = [3.7, 4.55]; // vueltas con la espátula
const FLIP = 0.55;
const FLAMBE = 5.5;
const CLOCHE = 6.15; // baja la campana
const REVEAL = 7.0; // se levanta: emplatado
const TONES = [null, 'rgba(190,90,30,0.35)', 'rgba(120,50,20,0.55)', 'rgba(30,16,12,0.85)'];

function flames(ctx, x, width, height, t) {
  ['#ff3d1a', '#ff8a1a', '#ffd23f'].forEach((c, j) => {
    const n = 9 - j * 2;
    const w = width * (1 - j * 0.18);
    ctx.beginPath();
    ctx.moveTo(x - w / 2, 0);
    for (let i = 0; i < n; i++) {
      const x0 = x - w / 2 + (i * w) / n;
      const h = height * (1 - j * 0.28) * (0.6 + 0.4 * Math.abs(Math.sin(t * 11 + i * 2.3 + j)));
      ctx.quadraticCurveTo(x0 + w / n / 4, -h * 0.4, x0 + w / n / 2, -h);
      ctx.quadraticCurveTo(x0 + (w / n) * 0.8, -h * 0.4, x0 + w / n, -h * 0.12);
    }
    ctx.lineTo(x + w / 2, 0);
    ctx.fillStyle = c;
    ctx.fill();
  });
}

class Barbecue extends Scene {
  static timing = { hitAt: FLAMBE, winAt: REVEAL };
  static bars = false;

  camera(t) {
    if (t >= GRILL && t < this.winAt) return { x: this.mid + this.dir * 40, zoom: 1.08, y: t >= FLIPS[0] - 0.3 && t < this.hitAt ? -50 : 0 };
    if (t >= this.winAt) return { x: this.mid, zoom: 1.12 };
    return null;
  }

  /** Cuánto se ha tostado (0..3). */
  toast() {
    const t = this.t;
    return (t >= FLIPS[0] + FLIP / 2) + (t >= FLIPS[1] + FLIP / 2) + (t >= this.hitAt);
  }

  act(t) {
    const { w, l, fx, dir } = this;
    if (this.cue('jingle', 0.9)) sfx.go();
    if (this.cue('grill', GRILL)) {
      sfx.boom();
      this.match.camera.shake(10);
    }
    // la parrilla lo levanta
    if (t >= GRILL) this.fate.dy = -72 * backOut(prog(t, GRILL, GRILL + 0.5));
    if (t >= GRILL + 0.3 && t < CLOCHE && Math.random() < 0.4) {
      fx.glow(this.to.l + rand(-110, 110), -60, Math.random() < 0.5 ? '#ff8a1a' : '#ffd23f', rand(5, 10), 0.7, rand(-20, 20), rand(-190, -80));
    }
    // sal
    if (t >= SALT[0] - 0.2 && t < SALT[1] + 0.1) {
      this.hold(Math.floor(t * 8) % 2 ? 'itemWind' : 'castThrow');
      if (Math.random() < 0.8) {
        fx.add({ type: 'drop', x: l.x + rand(-40, 40), y: this.headY() - 150, vx: rand(-20, 20), vy: rand(0, 60), life: 0.5, max: 0.5, size: rand(2, 4), color: '#ffffff', grav: 900 });
      }
    }
    this.each('shake', SALT[0], SALT[1], 0.13, () => sfx.swing());
    if (this.cue('saltWord', SALT[0] + 0.2)) fx.text(l.x, this.headY() - 120, tr('remate.barbecue.unaPizca'), '#ffffff', 40, 0.9);
    // vueltas con la espátula
    FLIPS.forEach((at, i) => {
      if (this.cue(`flip${i}`, at)) {
        sfx.jump();
        sfx.splash();
        this.bonk({ y: -80, color: '#ff8a1a', word: i ? tr('remate.barbecue.vueltaYVuelta') : tr('remate.barbecue.chsss'), power: 1, freeze: 0.05, flash: 0.2 });
      }
      if (t >= at - 0.25 && t < at + FLIP) this.hold(t < at ? 'castWind' : 'castThrow');
      if (t >= at && t < at + FLIP) {
        const k = prog(t, at, at + FLIP);
        this.mode = 'air';
        this.fate.dy = -72 - Math.sin(k * Math.PI) * (70 + i * 25);
        this.fate.rot = -dir * k * Math.PI * 2 * (i + 1);
      }
      if (this.cue(`land${i}`, at + FLIP)) {
        this.mode = 'dazed';
        this.fate.rot = 0;
        this.fate.dy = -72;
        sfx.land();
        this.match.camera.shake(8);
      }
    });
    this.fate.tint = TONES[this.toast()];
    if (t >= FLIPS[1] + FLIP && t < this.hitAt) this.hold('callWind');
    if (this.cue('cognac', FLAMBE - 0.35)) sfx.inhale();
    if (this.cue('flambe', this.hitAt)) {
      fx.impact(l.x, -150, 3, '#ff8a1a');
      for (const c of ['#ff3d1a', '#ff8a1a', '#ffd23f']) fx.debris(l.x, -100, 10, c, 700);
      this.slam({ freeze: 0.35, flash: '#ffb347', flashA: 0.8 });
      fx.text(l.x, -300, tr('remate.barbecue.flambe'), '#ffd23f', 64, 1.1);
      sfx.shotgun();
    }
    if (t >= this.hitAt && t < this.winAt) {
      w.facing = dir;
      this.hold('callGo');
      if (Math.random() < 0.3) {
        fx.add({ type: 'puff', x: l.x + rand(-40, 40), y: this.headY() - 100, vx: rand(-20, 20), vy: rand(-90, -40), life: 0.9, max: 0.9, size: rand(7, 12), color: '#6f6872', alpha: 0.6, grow: 1.8 });
      }
    }
    if (this.cue('cloche', CLOCHE + 0.3)) {
      sfx.hit(2);
      sfx.glass();
      this.match.camera.shake(9);
    }
    // emplatado: de pie sobre el plato
    if (t >= REVEAL - 0.3) {
      this.mode = 'dazed';
      this.fate.dy = -16;
      this.fate.rot = 0;
    }
    if (this.cue('ding', REVEAL)) sfx.go();
  }

  onWin() {
    sfx.win();
  }

  /** Beso de cocinero al terminar: mano a la boca y la suelta. */
  chefKiss() {
    const since = this.t - this.winAt;
    const k = since % 1.1;
    this.hold(k < 0.45 ? 'smokeDrag' : 'callGo');
    if (k >= 0.45 && this.t < this.end && this.cue(`muak${Math.floor(since / 1.1)}`, 0)) this.fx.text(this.w.x + this.dir * 50, this.headY(this.w) - 20, tr('remate.barbecue.muak'), '#ff5d8f', 30, 0.6, 0);
  }

  update(dt) {
    if (this.t >= this.winAt) this.chefKiss();
    return super.update(dt);
  }

  // ------------------------------------------------------------ plató de cocina
  drawBackdrop(ctx, view) {
    ctx.fillStyle = '#f3e7d3';
    ctx.fillRect(0, 0, view.w, view.h);
    this.layer(ctx, view, 0.6, () => {
      // azulejos
      ctx.fillStyle = '#fbf6ec';
      ctx.fillRect(-1400, -520, 2800, 520);
      ctx.strokeStyle = '#d8c9ae';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = -1400; x <= 1400; x += 44) {
        ctx.moveTo(x, -520);
        ctx.lineTo(x, -110);
      }
      for (let y = -520; y <= -110; y += 44) {
        ctx.moveTo(-1400, y);
        ctx.lineTo(1400, y);
      }
      ctx.stroke();
      // franja roja y encimera
      ctx.fillStyle = '#d6402c';
      ctx.fillRect(-1400, -300, 2800, 16);
      rect(ctx, '#7a5a40', -1400, -110, 2800, 110, 0, 4);
      ctx.fillStyle = '#5d4330';
      for (let x = -1400; x < 1400; x += 160) ctx.fillRect(x + 10, -90, 140, 80);
      ctx.fillStyle = '#c9b38f';
      for (let x = -1400; x < 1400; x += 160) ctx.fillRect(x + 72, -55, 16, 6);
      rect(ctx, '#e9e3da', -1400, -124, 2800, 16, 0, 3);
      // utensilios colgados y ollas
      for (let i = -5; i <= 5; i++) {
        const x = i * 210;
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x - 60, -420);
        ctx.lineTo(x + 60, -420);
        ctx.stroke();
        rect(ctx, '#b9c0c9', x - 44, -414, 8, 60, 3, 2);
        oval(ctx, '#b9c0c9', x - 40, -350, 14, 10, 0, 2);
        rect(ctx, '#8a5a32', x + 2, -414, 7, 70, 3, 2);
        rect(ctx, '#b9c0c9', x - 6, -350, 22, 16, 3, 2);
        rect(ctx, '#b9c0c9', x + 38, -414, 6, 46, 3, 2);
        circle(ctx, '#b9c0c9', x + 41, -360, 11, 2);
        rect(ctx, i % 2 ? '#d6402c' : '#3d6b8f', x - 40, -168, 80, 44, 8, 3);
        rect(ctx, '#2a2530', x - 50, -172, 100, 8, 4, 2);
      }
    });
    this.layer(ctx, view, 1, () => {
      ctx.fillStyle = '#c9a77c';
      ctx.fillRect(-1500, 0, 3000, 400);
      ctx.fillStyle = '#b69067';
      for (let x = -1500; x < 1500; x += 90) ctx.fillRect(x, 0, 4, 400);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(-1500, 0, 3000, 4);
    });
  }

  drawBack(ctx) {
    const boom = this.t - this.hitAt;
    if (boom >= 0 && this.t < CLOCHE + 0.3) flames(ctx, this.to.l, 280, 320 * Math.max(0.25, 1 - boom * 0.7), this.t);
  }

  drawFront(ctx) {
    const { t, l, w, dir } = this;
    const x = this.to.l;
    // parrilla (luego, plato)
    if (t >= GRILL && t < REVEAL - 0.3) {
      const y = (1 - backOut(prog(t, GRILL, GRILL + 0.5))) * 150;
      ctx.save();
      ctx.translate(x, y);
      for (const s of [-1, 1]) rect(ctx, '#2b2630', s * 90 - 7, -40, 14, 40, 4);
      flames(ctx, 0, 220, 62 + (t > this.hitAt ? 25 : 0), t);
      ctx.translate(0, -68);
      for (let gx = -112; gx <= 112; gx += 22) rect(ctx, '#c8ced8', gx - 2.5, -8, 5, 18, 2, 2);
      rect(ctx, '#8b929e', -122, -6, 244, 9, 4, 2.5);
      rect(ctx, '#b3261e', -122, 10, 244, 36, 16, 4);
      for (let i = 0; i < 7; i++) circle(ctx, (Math.floor(t * 8) + i) % 2 ? '#ffd23f' : '#ff7a1a', -90 + i * 30, 27, 6, 2);
      ctx.restore();
    }
    if (t >= REVEAL - 0.3) {
      oval(ctx, '#ffffff', x, -8, 150, 22, 0, 4);
      oval(ctx, '#e6eef5', x, -10, 112, 14, 0, 2);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) circle(ctx, '#3f9b4f', x + s * (95 + i * 12), -18 - (i % 2) * 6, 9, 2);
    }
    // salero gigante
    const salt = Math.min(ramp(t, SALT[0] - 0.3, SALT[0]), 1 - ramp(t, SALT[1], SALT[1] + 0.3));
    if (salt > 0) {
      ctx.save();
      ctx.translate(l.x + Math.sin(t * 28) * 10, this.headY() - 200 - (1 - salt) * 300);
      ctx.rotate(Math.PI + Math.sin(t * 28) * 0.15);
      rect(ctx, 'rgba(230,240,250,0.9)', -32, -50, 64, 90, 12, 4);
      rect(ctx, '#b9c0c9', -34, -66, 68, 22, 8, 4);
      for (let i = -1; i <= 1; i++) circle(ctx, OUTLINE, i * 16, -58, 3, 0);
      label(ctx, tr('remate.barbecue.sal'),0, 0, 26, '#3d6b8f');
      ctx.restore();
    }
    // espátula
    FLIPS.forEach((at) => {
      const k = Math.min(ramp(t, at - 0.3, at), 1 - ramp(t, at + 0.15, at + 0.45));
      if (k <= 0) return;
      ctx.save();
      ctx.translate(lerp(w.x, l.x, k) - dir * 40, -60);
      ctx.rotate(-dir * (t < at ? 0.1 : 0.9));
      ctx.scale(dir, 1);
      rect(ctx, '#8a5a32', -150, -6, 110, 12, 5, 3);
      rect(ctx, '#c8ced8', -40, -22, 90, 44, 6, 4);
      ctx.restore();
    });
    // campana de plata
    const down = backOut(prog(t, CLOCHE, CLOCHE + 0.3));
    const up = ramp(t, REVEAL, REVEAL + 0.45);
    if (t >= CLOCHE && up < 1) {
      const H = 230 + Math.max(0, -this.headY() - 120);
      ctx.save();
      ctx.translate(x, lerp(-650, -4, down) - up * 520);
      ctx.rotate(up * dir * 0.5);
      shape2(ctx, H);
      ctx.restore();
    }
    // manzana en la boca y banderita
    if (t >= REVEAL) {
      const hy = this.headY() + this.fate.dy;
      const r = this.headR();
      circle(ctx, '#e63946', l.x + l.facing * r * 0.55, hy + r * 0.35, r * 0.28, 3);
      rect(ctx, '#5a3a1a', l.x + l.facing * r * 0.55 - 2, hy + r * 0.05, 4, 10, 2, 0);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(l.x - l.facing * r * 0.2, hy - r * 0.7);
      ctx.lineTo(l.x - l.facing * r * 0.2, hy - r * 1.7);
      ctx.stroke();
      poly(ctx, '#ffffff', [[l.x - l.facing * r * 0.2, hy - r * 1.7], [l.x - l.facing * r * 0.2 - l.facing * 70, hy - r * 1.55], [l.x - l.facing * r * 0.2, hy - r * 1.35]], 3);
      label(ctx, tr('remate.barbecue.alPunto'),l.x - l.facing * (r * 0.2 + 30), hy - r * 1.53, 14, '#d6402c');
    }
    // gorro de chef
    if (t >= 1.0) {
      const hy = this.headY(w);
      const r = this.headR(w);
      const k = backOut(prog(t, 1.0, 1.3));
      ctx.save();
      ctx.translate(w.x + w.facing * 3, hy - r * 0.78);
      ctx.scale(k * r / 40, k * r / 40);
      rect(ctx, '#ffffff', -26, -26, 52, 26, 4, 3);
      for (const [cx, cy, cr] of [[-18, -36, 16], [0, -46, 19], [18, -36, 16]]) circle(ctx, '#ffffff', cx, cy, cr, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-24, -34, 48, 12);
      ctx.restore();
    }
  }

  /** Rótulo inferior del programa con el paso de la receta. */
  drawScreen(ctx, view) {
    const t = this.t;
    if (t < 0.3) return;
    // rótulo con la receta
    const k = window01(t, GRILL + 0.2, this.winAt, 0.3, 0.3);
    if (k > 0) {
      const W = Math.min(520, view.w * 0.7);
      const x = 20 - (1 - k) * (W + 40);
      const y = view.h - 92;
      rect(ctx, '#ffffff', x, y, W, 64, 6, 3);
      rect(ctx, '#d6402c', x, y, 14, 64, 0, 0);
      const step = t < SALT[1] ? tr('remate.barbecue.paso1') : t < FLIPS[1] + FLIP ? tr('remate.barbecue.paso2') : tr('remate.barbecue.paso3');
      label(ctx, tr('remate.barbecue.receta', { nombre: this.l.cfg.name.toUpperCase() }),x + 30, y + 22, 22, OUTLINE, { align: 'left', maxW: W - 50 });
      label(ctx, step, x + 30, y + 46, 18, '#d6402c', { align: 'left', maxW: W - 50 });
    }
  }

  /** Cabecera del programa: el escudo con la cara de Brasas. */
  drawIntro(ctx, view) {
    const t = this.t;
    if (t < 0.85 || t > 2.25) return;
    const k = backOut(prog(t, 0.85, 1.2));
    const out = ramp(t, 2.0, 2.25);
    const cx = view.w / 2;
    const cy = view.h * 0.46;
    ctx.fillStyle = `rgba(251,246,236,${0.75 * k * (1 - out)})`;
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(k * (1 - out), k * (1 - out));
    ctx.rotate((1 - k) * -2);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + t;
      circle(ctx, i % 2 ? '#ffd23f' : '#ff8a1a', Math.cos(a) * 150, Math.sin(a) * 150, 22, 3);
    }
    circle(ctx, '#d6402c', 0, 0, 150, 6);
    circle(ctx, '#fbf6ec', 0, 0, 128, 4);
    face(ctx, this.w.cfg, 0, 8, 70, 'attack', t, 1);
    ctx.restore();
    const a = 1 - out;
    if (a > 0 && t > 1.05) {
      ctx.save();
      ctx.globalAlpha = a;
      const s = backOut(prog(t, 1.05, 1.35));
      ctx.translate(cx, cy + 175);
      ctx.scale(s, s);
      rect(ctx, '#d6402c', -Math.min(300, view.w * 0.4), -34, Math.min(600, view.w * 0.8), 68, 34, 5);
      text(ctx, tr('remate.barbecue.hoyHayBarbacoa'),0, 2, 44, '#ffffff', 0, Math.min(560, view.w * 0.74));
      ctx.restore();
      text(ctx, pj(this.w.cfg, 'finisher.name').toUpperCase(), cx, cy - 190, 36, '#d6402c', -0.04, view.w * 0.6);
    }
  }

  /** Rótulo de la cadena: plato del día. */
  drawTitle(ctx, view, pop) {
    const W = Math.min(520, view.w * 0.66);
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.2);
    ctx.scale(pop, pop);
    rect(ctx, '#ffffff', -W / 2, -60, W, 120, 14, 6);
    rect(ctx, '#d6402c', -W / 2, -60, W, 36, [14, 14, 0, 0], 0);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(-W / 2, -60, W, 120, 14);
    ctx.stroke();
    label(ctx, tr('remate.barbecue.platoDelDia'),0, -42, 24, '#ffffff', { font: FONT });
    text(ctx, tr('remate.barbecue.alPuntoTitulo'),0, 18, 68, '#ff8a1a', 0, W - 50);
    ctx.restore();
  }
}

/** Campana de plata de altura H. */
function shape2(ctx, H) {
  ctx.beginPath();
  ctx.moveTo(-150, 0);
  ctx.bezierCurveTo(-150, -H * 1.1, 150, -H * 1.1, 150, 0);
  ctx.closePath();
  ctx.fillStyle = '#c8ced8';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(0, 0, H * 0.62, Math.PI * 1.15, Math.PI * 1.35);
  ctx.stroke();
  rect(ctx, '#8b929e', -160, -10, 320, 14, 6, 4);
  circle(ctx, '#8b929e', 0, -H * 0.83 - 12, 14, 4);
}

export default scene(Barbecue);
