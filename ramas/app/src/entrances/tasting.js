// ENTRADA DE LOISON: «La cata». Entra con la bata de farmacia, muy serio, mira un cartón a
// contraluz, se lo pone en la lengua «por control de calidad» y todo estalla en colores: rayos que
// giran, ondas y él flotando dando vueltas. Cae de pie como si nada. Rótulo: un prospecto que se
// despliega de golpe en tres pliegues.
import { Entrance, SEG, OUTLINE, P, lerp, rand, prog, ramp, backOut, window01, write, badges, rect, circle, star, variant, tone, noise } from './base.js';
import { tr, pj } from '../i18n/index.js';

const WALK = [0, 0.46];
const LOOK = 0.5;
const TASTE = 0.8;
const TRIP = 1.0;
const FALL = [1.68, 1.86];
const COLORS = ['#ff4f8b', '#ffd23f', '#3ddc97', '#3d9bff', '#b56bff', '#ff8a3d'];

const INSPECT = P({ lean: -0.06, headTilt: -0.14, af: [2.2, 0.55], asF: 2.7, ab: [-0.2, 0.35], lf: [0.15, -0.1], lb: [-0.2, -0.05] });
const EAT = P({ lean: -0.04, headTilt: -0.18, af: [1.84, 1.6], asF: 1.5, ab: [0.1, 1.2], lf: [0.2, -0.15], lb: [-0.25, -0.05] });
const FLOAT = P({ lean: -0.15, headTilt: -0.2, af: [2.1, 0.3], asF: 2.2, ab: [-2.1, -0.3], asB: 2.2, lf: [0.75, -1.1], lb: [-0.35, -0.5] });

class Tasting extends Entrance {
  static fonts = ['oswald', 'righteous'];

  begin() {
    const p = this.p;
    this.coat = variant(this.cfg, { body: { shirt: '#f6f8fb', detail: 'pharmacyCoat', detailColor: this.cfg.body.shirt } });
    p.hidden = false;
    p.x = this.home - this.dir * 330;
    p.set('walk', { form: this.coat, expr: 'idle' });
  }

  camera(t) {
    return this.focus(t > TRIP && t < FALL[1] ? 1.32 : 1.45, -14, 60);
  }

  /** Cartón sujeto en la mano. */
  held(ctx) {
    ctx.rotate(-0.2);
    blotter(ctx, 0, -10, 24, 0);
  }

  act(t, dt) {
    const { p, fx, home, dir } = this;
    const form = this.coat;
    if (t < WALK[1]) {
      p.x = lerp(home - dir * 330, home, prog(t, WALK[0], WALK[1]));
      p.vx = dir * 420;
      p.walkPhase += dt * 17;
    }
    this.each('steps', 0.08, WALK[1], 0.13, () => noise({ dur: 0.05, vol: 0.14, freq: 420 }));
    if (this.cue('look', LOOK)) {
      p.x = home;
      p.vx = 0;
      p.set(INSPECT, { form, prop: this.held, expr: 'idle', rate: 24 });
      fx.text(home - dir * 20, p.headY - 105, tr('entrada.tasting.control'), '#ffffff', 28, 0.5);
      tone({ type: 'sine', f: 880, dur: 0.12, vol: 0.07 });
    }
    if (this.cue('taste', TASTE)) {
      p.set(EAT, { form, prop: this.held, expr: 'idle', rate: 30 });
      noise({ dur: 0.1, vol: 0.2, freq: 900, type: 'bandpass', q: 2 });
    }
    if (this.cue('trip', TRIP)) {
      p.onGround = false;
      p.shadow = true;
      p.set(FLOAT, { form, expr: 'win', rate: 20 });
      fx.flash('#ffffff', 0.7);
      this.intro.cam.shake(12);
      [392, 494, 587, 740, 880, 1175].forEach((f, i) => tone({ type: 'sine', f, f2: f * 1.5, dur: 0.6, vol: 0.07, delay: i * 0.06 }));
      noise({ dur: 0.5, vol: 0.2, freq: 2800, type: 'bandpass' });
    }
    if (t >= TRIP && t < FALL[0]) {
      const k = ramp(t, TRIP, TRIP + 0.3);
      p.y = -k * (80 + Math.sin(t * 9) * 12);
      p.rot = Math.sin(t * 8) * 0.28 * k;
    }
    this.each('rings', TRIP, FALL[0] - 0.1, 0.14, (i) => fx.ring(home, -110 + p.y, COLORS[i % COLORS.length], 190, 0.45));
    if (t >= TRIP && t < FALL[0] && Math.random() < 0.7) fx.glow(home + rand(-110, 110), rand(-260, -20), COLORS[Math.floor(rand(0, COLORS.length))], rand(5, 11), 0.4, 0, -50);
    if (t >= FALL[0] && t < FALL[1]) {
      const k = prog(t, FALL[0], FALL[1]);
      p.y = lerp(this.fallFrom ?? (this.fallFrom = p.y), 0, k * k);
      p.rot = lerp(p.rot, 0, k);
    }
    if (this.cue('land', FALL[1])) {
      p.y = 0;
      p.rot = 0;
      p.onGround = true;
      p.set('idle', { form, expr: 'idle', rate: 40 });
      fx.dust(home, 0, 10);
      noise({ dur: 0.12, vol: 0.3, freq: 380 });
    }
    if (this.cue('nothing', 2.05)) {
      fx.text(home - dir * 10, p.headY - 95, tr('entrada.tasting.apto'), '#3ddc97', 34, 0.4);
      tone({ type: 'square', f: 660, dur: 0.08, vol: 0.07 });
      tone({ type: 'square', f: 990, dur: 0.14, vol: 0.07, delay: 0.08 });
    }
  }

  /** Cuánto se ve el mundo de colores. */
  haze() {
    return window01(this.t, TRIP, FALL[1] + 0.1, 0.12, 0.25);
  }

  drawBackdrop(ctx, view) {
    const k = this.haze();
    if (k <= 0) return;
    const [sx] = this.toScreen(view, this.home);
    const R = Math.hypot(view.w, view.h);
    ctx.save();
    ctx.globalAlpha = 0.82 * k;
    ctx.translate(sx, view.groundY - 150);
    const n = 18;
    const spin = this.t * 2.2 * this.dir;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = COLORS[i % COLORS.length];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R, spin + (i / n) * Math.PI * 2, spin + ((i + 1) / n) * Math.PI * 2 + 0.01);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 12;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, ((this.t * 260 + i * 110) % 660) + 10, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawFront(ctx) {
    const k = this.haze();
    if (k <= 0) return;
    // cartones y estrellitas dando vueltas a su alrededor
    ctx.save();
    ctx.globalAlpha = k;
    for (let i = 0; i < 6; i++) {
      const a = this.t * 4 + (i / 6) * Math.PI * 2;
      const x = this.home + Math.cos(a) * 125;
      const y = -130 + Math.sin(a) * 55;
      if (i % 2) blotter(ctx, x, y, 24, a * 2, COLORS[i]);
      else star(ctx, x, y, 14, 6, 5, COLORS[(i + 1) % COLORS.length], a * 3, 2.5);
    }
    ctx.restore();
  }

  drawCard(ctx, view) {
    const c = this.card(1.34, 0.4);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const pw = Math.min(w - 20, 340);
    const fold = 66;
    const y = view.h * 0.12;
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(x, y);
    ctx.rotate(this.dir * 0.02);
    // tres pliegues que se abren uno detrás de otro
    for (let i = 0; i < 3; i++) {
      const open = backOut(prog(this.t, 1.34 + i * 0.13, 1.52 + i * 0.13));
      if (open <= 0.01) break;
      ctx.save();
      ctx.translate(0, i * fold);
      ctx.scale(1, open);
      rect(ctx, i % 2 ? '#eef0ea' : '#fbfcf7', -pw / 2, 0, pw, fold, 3, 3);
      if (i === 0) {
        ctx.fillStyle = '#1fae5b';
        ctx.fillRect(-pw / 2 + 3, 3, pw - 6, 20);
        write(ctx, tr('entrada.tasting.prospecto'), 0, 14, { font: 'oswald', size: 14, color: '#fff', maxW: pw - 30, spacing: 1 });
        cross(ctx, -pw / 2 + 28, 44, 12);
        write(ctx, this.cfg.name.toUpperCase(), 14, 46, { font: 'oswald', size: 38, color: '#14231a', maxW: pw - 90, spacing: 3 });
      } else if (i === 1) {
        write(ctx, pj(this.cfg, 'tagline') || '', 0, 24, { font: 'righteous', size: 24, color: '#d6246a', maxW: pw - 30 });
        ctx.fillStyle = 'rgba(20,35,26,0.28)';
        ctx.fillRect(-pw / 2 + 18, 44, pw - 36, 3);
        ctx.fillRect(-pw / 2 + 18, 53, pw - 90, 3);
      } else {
        ctx.fillStyle = 'rgba(20,35,26,0.28)';
        for (let l = 0; l < 2; l++) ctx.fillRect(-pw / 2 + 18, 10 + l * 9, pw - 36 - l * 60, 3);
        badges(ctx, this.cfg, 0, 44, {
          font: 'oswald', size: 17, align: 'center', short: true, padX: 12, h: 28, color: () => OUTLINE,
          chip: (cx, g, bx, by, bw, bh) => rect(cx, g.color, bx, by, bw, bh, 4, 2.5),
        });
      }
      ctx.restore();
    }
    ctx.restore();
  }
}

/** Cruz verde de farmacia centrada en (x, y). */
function cross(ctx, x, y, r) {
  ctx.fillStyle = '#1fae5b';
  ctx.fillRect(x - r / 3, y - r, (r * 2) / 3, r * 2);
  ctx.fillRect(x - r, y - r / 3, r * 2, (r * 2) / 3);
}

/** Cartón: cuadradito de papel con marco claro y una estrella. */
function blotter(ctx, x, y, size, rot, color = '#ff4f8b') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  rect(ctx, color, -size / 2, -size / 2, size, size, 3, 2.5);
  circle(ctx, '#ffffff', 0, 0, size * 0.3, 0);
  star(ctx, 0, 0, size * 0.24, size * 0.1, 5, '#ffd23f', 0, 1);
  ctx.restore();
}

export default Tasting;
