// REMATE DE ARI: «Suero amarillo». Laboratorio de tebeo con cartel de reclutamiento: dos
// bichitos sujetan al rival, Ari (de médica) saca una jeringa enorme y se la clava; el rival se hincha,
// parpadea en amarillo y sale convertido en un bichito con su cara. Desfila el último,
// tropieza, y Ara saluda. ¡UN RECLUTA MÁS!
import { Scene, scene, OUTLINE, lerp, prog, ramp, backOut, window01, text, label, circle, rect, poly, oval, sfx } from './scene.js';
import { tr } from '../../i18n/index.js';
import { drawBicho, BICHO_YELLOW } from '../../characters/bichos.js';
import { variant } from '../../entrances/base.js';
import { SpeechBubble } from '../specials/bubble.js';
import { tone, noise } from '../../engine/audio.js';

const HOLD = 1.9; // entran los bichitos
const DRAW = 2.7; // saca la jeringa
const SAY = 3.0;
const LUNGE = [4.6, 5.3];
const POOF = 6.5;
const MARCH = 6.9;
const TRIP = 8.35;
const STENCIL = "'Black Ops One', Impact, sans-serif";

/** Jeringa gigante hacia +x desde la mano; `fill` 0..1 de líquido. */
function syringe(ctx, fill) {
  ctx.save();
  ctx.lineJoin = 'round';
  const L = 74;
  const push = 1 - fill;
  rect(ctx, '#c9d2de', -30 + push * 22, -4, 34, 8, 2, 2.5); // émbolo
  rect(ctx, '#c9d2de', -34 + push * 22, -13, 7, 26, 2, 2.5);
  rect(ctx, 'rgba(220,245,255,0.75)', 0, -15, L, 30, 5, 3);
  if (fill > 0.02) rect(ctx, BICHO_YELLOW, 3 + push * (L - 6), -12, (L - 6) * fill, 24, 3, 0);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  for (let x = 14; x < L; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, -15);
    ctx.lineTo(x, -5);
    ctx.stroke();
  }
  rect(ctx, '#2bb3a3', L, -8, 10, 16, 2, 3);
  poly(ctx, '#e9eef5', [[L + 10, -2.5], [L + 48, 0], [L + 10, 2.5]], 2);
  ctx.restore();
}

const fullSyringe = (ctx) => syringe(ctx, 1);

class YellowSerum extends Scene {
  static timing = { hitAt: 5.3, winAt: 7.9 };
  static outro = 2.0;
  static spread = [200, 130];

  constructor(match, side) {
    super(match, side);
    // de médica durante todo el remate: bata y fonendo
    this.coat = variant(this.w.cfg, { body: { shirt: '#f6f8fb', detail: 'labcoat', detailColor: '#2bb3a3' } });
    this.hold('idle', { form: this.coat });
  }

  camera(t) {
    if (t >= DRAW && t < LUNGE[0]) return { x: this.w.x + this.dir * 40, zoom: 1.6 };
    if (t >= LUNGE[0] && t < MARCH) return { x: this.to.l - this.dir * 40, zoom: 1.5 };
    if (t >= MARCH) return { x: this.mid, zoom: 1.12 };
    return null;
  }

  act(t, dt) {
    const { w, l, fx, dir } = this;
    if (this.cue('bugle', 0.9)) [523, 659, 784].forEach((f, i) => tone({ type: 'sawtooth', f, dur: 0.14, vol: 0.06, delay: i * 0.13 }));
    if (this.cue('grab', HOLD + 0.5)) this.bonk({ word: tr('remate.yellowSerum.sujeto'), color: '#ffffff', power: 1, y: this.headY() + 40 });
    // el rival forcejea
    if (t >= HOLD + 0.5 && t < this.hitAt) {
      this.mode = 'hurt';
      this.fate.dx = Math.sin(t * 24) * 3;
    }
    if (t >= DRAW && t < LUNGE[0]) this.hold('itemWind', { prop: fullSyringe });
    if (this.cue('draw', DRAW)) {
      sfx.special();
      fx.flash('#fff', 0.35);
    }
    if (this.cue('say', SAY)) this.bubble = new SpeechBubble(w, tr('remate.yellowSerum.estoNoDuele'), 1.6);
    if (t >= LUNGE[0] && t < this.hitAt) {
      const k = prog(t, LUNGE[0], LUNGE[1]);
      w.x = lerp(this.to.w, this.to.l - dir * 150, k * k);
      this.hold('castThrow', { prop: fullSyringe });
    }
    if (this.cue('stab', this.hitAt)) {
      this.slam({ freeze: 0.35 });
      this.bonk({ word: tr('remate.yellowSerum.pinchazo'), color: BICHO_YELLOW, power: 3, sound: false, flash: 0 });
    }
    if (t >= this.hitAt && t < POOF) {
      // se vacía la jeringa y el rival se hincha y parpadea
      this.emptying ||= (ctx) => syringe(ctx, 1 - ramp(this.t, this.hitAt, this.hitAt + 0.6));
      this.hold('castThrow', { prop: this.emptying });
      const k = ramp(t, this.hitAt + 0.15, POOF);
      const beat = Math.sin(t * (14 + k * 20));
      this.mode = 'hurt';
      this.fate.dx = 0;
      this.fate.sx = 1 + k * 0.55 + beat * 0.07;
      this.fate.sy = 1 + k * 0.25 - beat * 0.07;
      this.fate.tint = beat > 0 ? `rgba(255,217,59,${0.35 + k * 0.6})` : null;
    }
    this.each('pump', this.hitAt + 0.25, POOF - 0.15, 0.2, (i) => tone({ type: 'sine', f: 220 + i * 110, f2: 330 + i * 130, dur: 0.14, vol: 0.15 }));
    if (this.cue('poof', POOF)) {
      this.hideLoser = true;
      this.hold('idle'); // suelta la jeringa y sigue con la bata
      fx.flash(BICHO_YELLOW, 1);
      fx.impact(l.x, -60, 3, BICHO_YELLOW);
      fx.debris(l.x, -60, 22, BICHO_YELLOW, 380);
      fx.text(l.x, -150, tr('remate.yellowSerum.puf'), '#ffffff', 54, 0.7);
      this.match.camera.shake(18);
      sfx.boom();
    }
    // Ari vuelve a su sitio para pasar revista
    if (t >= POOF) w.x = lerp(this.to.l - dir * 150, this.to.w, ramp(t, POOF + 0.15, MARCH + 0.3));
    if (t >= MARCH && t < this.winAt) this.hold('callGo');
    if (this.cue('whistle', MARCH)) sfx.whistle();
    this.each('step', MARCH + 0.15, this.end - 0.3, 0.24, () => noise({ dur: 0.06, vol: 0.2, freq: 320 }));
    if (this.cue('trip', TRIP + 0.3)) {
      const { x } = this.recruitAt(t);
      fx.dust(x, 0, 10);
      fx.text(x, -110, tr('remate.yellowSerum.plof'), '#ffffff', 34, 0.6);
      sfx.land();
    }
    if (this.bubble && !this.bubble.dead) this.bubble.update(dt);
    if (t >= this.winAt) this.confetti(w.x, [BICHO_YELLOW, '#ffffff', '#2bb3a3'], 0.6);
  }

  onWin() {
    this.hold('salute');
    sfx.win();
  }

  /** Dónde va el recluta: se queda el último de la fila y tropieza. */
  recruitAt(t) {
    const { dir } = this;
    const walk = ramp(t, MARCH + 0.3, TRIP);
    const after = prog(t, TRIP + 0.8, this.end);
    const x = this.to.l - dir * (walk * 70 + after * 40);
    const fall = window01(t, TRIP, TRIP + 0.8, 0.3, 0.2);
    return { x, rot: fall * 1.35, moving: t > MARCH + 0.3 && (t < TRIP || t > TRIP + 0.8) };
  }

  // ------------------------------------------------------------ laboratorio
  drawBackdrop(ctx, view) {
    const wall = this.cached('wall', view, () => {
      const g = ctx.createLinearGradient(0, 0, 0, view.h);
      g.addColorStop(0, '#0f5e66');
      g.addColorStop(1, '#2bb3a3');
      return g;
    });
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, view.w, view.h);
    this.layer(ctx, view, 0.45, () => {
      // trama de puntos de tebeo
      ctx.fillStyle = 'rgba(255,255,255,0.13)';
      ctx.beginPath();
      for (let row = 0; row < 12; row++) {
        for (let i = 0; i < 44; i++) {
          const x = -1000 + i * 46 + (row % 2) * 23;
          const y = -460 + row * 38;
          ctx.moveTo(x + 4, y);
          ctx.arc(x, y, 4, 0, Math.PI * 2);
        }
      }
      ctx.fill();
      // cartel de reclutamiento
      rect(ctx, '#f2e3b6', -135, -345, 270, 190, 6, 5);
      rect(ctx, '#c1121f', -123, -333, 246, 36, 4, 3);
      label(ctx, tr('remate.yellowSerum.reclutamiento'),0, -314, 26, '#ffffff', { font: STENCIL, maxW: 228 });
      drawBicho(ctx, { y: -192, s: 1.1, arm: 'front', expr: 'attack' });
      label(ctx, tr('remate.yellowSerum.teQueremos'),0, -173, 17, '#1b2a1c', { font: STENCIL, maxW: 240 });
      // estanterías con matraces que burbujean
      for (const x of [-470, -290, 290, 470]) {
        rect(ctx, '#7a5230', x - 75, -215, 150, 10, 2, 3);
        for (let i = 0; i < 3; i++) {
          const bx = x - 48 + i * 48;
          const col = ['#ffd93b', '#ff6fae', '#8ee05a'][(i + (x > 0 ? 1 : 0)) % 3];
          rect(ctx, '#d8f3ff', bx - 6, -268, 12, 20, 2, 3);
          poly(ctx, col, [[bx - 7, -250], [bx + 7, -250], [bx + 19, -217], [bx - 19, -217]], 3);
          const k = (((this.t * 0.8 + i * 0.35 + x * 0.001) % 1) + 1) % 1;
          circle(ctx, col, bx + Math.sin(k * 9) * 5, -270 - k * 40, 2 + k * 4, 1.5);
        }
      }
    });
    this.layer(ctx, view, 1, () => {
      // suelo de baldosas
      ctx.fillStyle = '#e8eef2';
      ctx.fillRect(-1500, -4, 3000, 400);
      ctx.fillStyle = '#c3d3db';
      for (let row = 0; row < 5; row++) {
        for (let i = 0; i < 50; i++) if ((i + row) % 2) ctx.fillRect(-1500 + i * 60, -4 + row * 26, 60, 26);
      }
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(-1500, -6, 3000, 4);
    });
  }

  drawBack(ctx) {
    const { t, dir } = this;
    if (t < MARCH - 0.1) return;
    // la patrulla desfila por detrás, hacia Ari
    for (let i = 0; i < 3; i++) {
      const k = prog(t, MARCH, this.end);
      const x = this.to.l - dir * (20 + i * 74 + k * 90);
      ctx.save();
      ctx.globalAlpha = ramp(t, MARCH - 0.1 + i * 0.08, MARCH + 0.2 + i * 0.08);
      drawBicho(ctx, { x, y: -14, facing: -dir, step: t * 13 + i * 0.4, arm: t >= this.winAt ? 'salute' : 'down' });
      ctx.restore();
    }
  }

  drawFront(ctx) {
    const { t, dir } = this;
    // los dos que sujetan
    if (t >= HOLD && t < POOF) {
      const k = ramp(t, HOLD, HOLD + 0.5);
      const out = ramp(t, this.hitAt + 0.2, POOF) * 34;
      for (const side of [-1, 1]) {
        drawBicho(ctx, { x: this.l.x + side * (lerp(420, 68, k) + out), facing: -side, step: k < 1 ? t * 22 : null, arm: 'front', expr: 'attack', s: 0.95 });
      }
    }
    if (this.hideLoser) {
      const r = this.recruitAt(t);
      drawBicho(ctx, {
        x: r.x, facing: -dir, rot: r.rot, step: r.moving ? t * 15 : null, s: 1, face: this.l.cfg,
        expr: r.rot ? 'hurt' : 'idle', arm: r.moving || r.rot ? 'down' : 'salute', t,
      });
    }
    if (this.bubble && !this.bubble.dead) this.bubble.draw(ctx);
  }

  /** Etiqueta de la dosis antes de pinchar. */
  drawIntro(ctx, view) {
    const a = window01(this.t, 0.6, HOLD + 0.2, 0.3, 0.25);
    if (a <= 0) return;
    const W = Math.min(480, view.w * 0.68);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(view.w / 2, view.h * 0.74 + (1 - a) * 40);
    rect(ctx, '#f2e3b6', -W / 2, -56, W, 112, 10, 5);
    text(ctx, tr('remate.yellowSerum.suero'),0, -16, 46, BICHO_YELLOW, -0.02, W - 40, STENCIL);
    label(ctx, tr('remate.yellowSerum.dosis', { nombre: this.l.cfg.name.toUpperCase() }),0, 30, 20, '#1b2a1c', { font: STENCIL, maxW: W - 40 });
    ctx.restore();
  }

  drawTitle(ctx, view, pop) {
    const W = Math.min(600, view.w * 0.8);
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.21);
    ctx.scale(pop, pop);
    ctx.rotate(-0.04);
    for (const s of [-1, 1]) {
      poly(ctx, '#c1121f', [[s * (W / 2 + 34), -34], [s * (W / 2 - 20), 0], [s * (W / 2 + 34), 34], [s * (W / 2 - 40), 34], [s * (W / 2 - 40), -34]], 4);
    }
    rect(ctx, '#46542a', -W / 2, -46, W, 92, 8, 5);
    text(ctx, tr('remate.yellowSerum.unRecluta'),0, 2, 56, BICHO_YELLOW, 0, W - 40, STENCIL);
    const k = backOut(prog(this.t, this.winAt + 0.55, this.winAt + 0.85));
    if (this.t > this.winAt + 0.55) {
      ctx.translate(0, 70);
      ctx.scale(k, k);
      oval(ctx, '#ffffff', 0, 0, 150, 20, 0, 3);
      label(ctx, tr('remate.yellowSerum.soldado', { nombre: this.l.cfg.name.toUpperCase() }),0, 1, 19, OUTLINE, { font: STENCIL, maxW: 270 });
    }
    ctx.restore();
  }
}

export default scene(YellowSerum);
