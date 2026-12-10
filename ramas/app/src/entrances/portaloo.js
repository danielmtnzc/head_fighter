// ENTRADA DE MINIMOCHO: «El baño portátil». Un baño de obra cae del cielo y se estrella. Tiembla,
// da botes, echa humo verde y suelta ruidos horribles; la puerta sale disparada y aparece él, tan
// fresco, con el rollo de papel en la mano. El baño despega como un cohete a base de gases.
// Rótulo: el cerrojo del baño, que pasa de OCUPADO a LIBRE.
import { Entrance, OUTLINE, P, lerp, rand, prog, ramp, backOut, write, badges, rect, circle, oval, tone, noise } from './base.js';
import { tr, pj } from '../i18n/index.js';

const FALL = [0, 0.26];
const SHAKE = [0.34, 1.22];
const BURST = 1.24;
const OUT = [1.36, 1.62];
const LAUNCH = 1.82;
const OFFSET = 112; // distancia del baño a su sitio, hacia fuera
const W = 132;
const H = 214;
const BLUE = '#2f7fc4';
const DARK = '#1d5a8f';

const INSIDE = P({ lean: 0.06, headTilt: -0.1, af: [1.1, 1.5], asF: 1.4, ab: [-0.2, 0.7], lf: [0.25, -0.2], lb: [-0.3, -0.1] });
const FRESH = P({ lean: -0.14, headTilt: -0.14, af: [1.75, 0.8], asF: 2.1, ab: [-0.7, 1.5], asB: 1.3, lf: [0.5, -0.25], lb: [-0.35, -0.05] });

class Portaloo extends Entrance {
  static fonts = ['bebas'];

  begin() {
    this.p.hidden = true;
    this.bx = this.home - this.dir * OFFSET;
    this.by = -700;
    this.sx = 1;
    this.sy = 1;
    this.tilt = 0;
    tone({ type: 'sine', f: 1300, f2: 220, dur: FALL[1], vol: 0.09 });
  }

  /** Bocanada de humo verde. */
  smoke(x, y, n, spread, up = 90) {
    for (let i = 0; i < n; i++) {
      this.fx.add({ type: 'puff', x: x + rand(-spread, spread) * 0.4, y: y + rand(-10, 10), vx: rand(-spread, spread) * 2, vy: rand(-up, -20), life: 0.7, max: 0.7, size: rand(9, 20), color: i % 2 ? '#b6d96a' : '#8fbf3a', grow: 1.5, alpha: 0.75, grav: 0, drag: 2 });
    }
  }

  act(t) {
    const { p, fx, home, dir, bx } = this;
    if (t < FALL[1]) this.by = lerp(-700, 0, prog(t, FALL[0], FALL[1]) ** 2);
    if (this.cue('slam', FALL[1])) {
      this.by = 0;
      fx.dust(bx, 0, 22);
      fx.ring(bx, 0, '#fff', 180, 0.4, true);
      this.intro.cam.shake(22);
      noise({ dur: 0.4, vol: 0.55, freq: 300 });
      tone({ type: 'sine', f: 110, f2: 35, dur: 0.4, vol: 0.45 });
    }
    // rebote al caer y, después, la fiesta de dentro
    if (t >= FALL[1] && t < SHAKE[0]) {
      const k = Math.sin(prog(t, FALL[1], SHAKE[0]) * Math.PI);
      this.sx = 1 + k * 0.1;
      this.sy = 1 - k * 0.1;
    }
    if (t >= SHAKE[0] && t < BURST) {
      const k = prog(t, SHAKE[0], BURST); // cada vez más fuerte
      const beat = Math.abs(Math.sin(t * 17));
      this.sx = 1 + Math.sin(t * 29) * 0.09 * k + 0.12 * k * k;
      this.sy = 1 - Math.sin(t * 29) * 0.07 * k;
      this.tilt = Math.sin(t * 23) * 0.13 * k;
      this.by = -beat * 34 * k;
      if (Math.random() < 0.5) this.smoke(bx + rand(-50, 50), this.by - H - 8, 1, 40, 150);
      if (Math.random() < 0.3 * k) this.smoke(bx + (Math.random() < 0.5 ? -62 : 62), this.by - 8, 1, 90, 40);
    }
    [[tr('entrada.portaloo.prrrt'), 0.42, -70, -250], [tr('entrada.portaloo.blooorg'), 0.66, 66, -170], [tr('entrada.portaloo.madre'), 0.9, -40, -285], [tr('entrada.portaloo.pfffff'), 1.08, 60, -235]].forEach(([word, at, dx, dy], i) => {
      if (!this.cue(`noise${i}`, at)) return;
      fx.text(bx + dx, dy, word, i % 2 ? '#c6e86a' : '#ffffff', 32 + i * 4, 0.4, (i % 2 ? 1 : -1) * 0.14);
      this.intro.cam.shake(5 + i * 3);
      tone({ type: 'sawtooth', f: 150 - i * 20, f2: 55, dur: 0.18 + i * 0.03, vol: 0.2 });
      noise({ dur: 0.14, vol: 0.2, freq: 260 + i * 90, type: 'bandpass', q: 1.4 });
    });
    if (this.cue('burst', BURST)) {
      this.sx = this.sy = 1;
      this.tilt = 0;
      this.by = 0;
      p.hidden = false;
      p.x = bx;
      p.y = -14;
      p.set(INSIDE, { expr: 'win', prop: roll, rate: 60 });
      fx.flash('#c6e86a', 0.6);
      this.smoke(bx, -90, 26, 170, 190);
      this.intro.cam.shake(24);
      noise({ dur: 0.5, vol: 0.5, freq: 500 });
      tone({ type: 'square', f: 90, f2: 50, dur: 0.35, vol: 0.14 });
    }
    if (t >= OUT[0] && t < OUT[1]) {
      const k = prog(t, OUT[0], OUT[1]);
      p.x = lerp(bx, home, ramp(t, OUT[0], OUT[1]));
      p.y = lerp(-14, 0, k) - Math.sin(k * Math.PI) * 46;
    }
    if (this.cue('step', OUT[1])) {
      p.x = home;
      p.y = 0;
      p.set(FRESH, { expr: 'win', prop: roll, rate: 24 });
      fx.dust(home, 0, 7);
      fx.text(home - dir * 8, p.headY - 100, tr('entrada.portaloo.gusto'), '#c6e86a', 36, 0.55, -dir * 0.06);
      tone({ type: 'sine', f: 520, f2: 780, dur: 0.18, vol: 0.08 });
    }
    if (this.cue('launch', LAUNCH)) {
      this.intro.cam.shake(14);
      noise({ dur: 0.55, vol: 0.4, freq: 700, type: 'bandpass' });
      tone({ type: 'sawtooth', f: 70, f2: 320, dur: 0.5, vol: 0.14 });
    }
    if (t >= LAUNCH) {
      const k = prog(t, LAUNCH, LAUNCH + 0.42);
      this.by = -k * k * 760;
      this.tilt = Math.sin(t * 30) * 0.05;
      if (k < 0.8) this.smoke(bx, this.by + 6, 3, 60, 10);
    }
    if (this.cue('idle', 1.98)) p.set('idle', { expr: 'idle' });
  }

  camera() {
    return this.focus(1.2, -26, 20);
  }

  drawBack(ctx) {
    const t = this.t;
    if (t < BURST || this.by < -740) return;
    // abierto: se ve el interior, con el váter
    this.booth(ctx, () => {
      rect(ctx, '#0f2a40', -W / 2 + 12, -H + 30, W - 24, H - 40, 3, 3);
      ctx.fillStyle = 'rgba(155,197,61,0.35)';
      ctx.fillRect(-W / 2 + 14, -70, W - 28, 58);
      rect(ctx, '#dfe6ea', -22, -62, 44, 52, [6, 6, 14, 14], 3);
      oval(ctx, '#f4f8fa', 0, -62, 30, 9, 0, 3);
    });
  }

  drawFront(ctx) {
    const t = this.t;
    if (t < BURST) {
      this.booth(ctx, () => this.door(ctx));
      return;
    }
    // la puerta, volando hacia la cámara
    const k = prog(t, BURST, BURST + 0.55);
    if (k >= 1) return;
    ctx.save();
    ctx.translate(this.bx - this.dir * k * 360, -H / 2 - Math.sin(k * Math.PI * 0.8) * 190 + k * k * 120);
    ctx.rotate(-this.dir * k * 7);
    ctx.scale(1 + k * 0.8, 1 + k * 0.8);
    ctx.translate(0, H / 2);
    this.door(ctx);
    ctx.restore();
  }

  /** Caseta del baño, apoyada en (bx, by) y deformada; `inner` pinta la puerta o el interior. */
  booth(ctx, inner) {
    ctx.save();
    ctx.translate(this.bx, this.by);
    ctx.rotate(this.tilt);
    ctx.scale(this.sx, this.sy);
    rect(ctx, '#4a4f5c', -W / 2 - 6, -12, W + 12, 12, 3, 3);
    rect(ctx, BLUE, -W / 2, -H, W, H - 10, 6, 4);
    rect(ctx, '#e9edf2', -W / 2 - 8, -H - 16, W + 16, 20, [12, 12, 3, 3], 4);
    rect(ctx, '#4a4f5c', W / 2 - 30, -H - 40, 14, 26, 3, 3); // chimenea
    inner();
    ctx.restore();
  }

  /** La puerta, con el origen en la base de la caseta. */
  door(ctx) {
    rect(ctx, DARK, -W / 2 + 12, -H + 30, W - 24, H - 40, 5, 3);
    for (let i = 0; i < 4; i++) rect(ctx, '#0f2a40', -26, -H + 44 + i * 9, 52, 4, 2, 0);
    rect(ctx, '#fff', -30, -H + 90, 60, 30, 5, 2.5);
    write(ctx, tr('entrada.portaloo.wc'),0, -H + 106, { font: 'bebas', size: 28, color: DARK });
    circle(ctx, '#d7332c', W / 2 - 30, -H / 2 + 16, 8, 2.5);
    rect(ctx, '#c8ccd4', W / 2 - 40, -H / 2 + 28, 20, 6, 2, 2);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    for (const y of [-H + 52, -48]) {
      ctx.beginPath();
      ctx.moveTo(-W / 2 + 12, y);
      ctx.lineTo(-W / 2 + 28, y);
      ctx.stroke();
    }
  }

  drawCard(ctx, view) {
    const c = this.card(0.46, 0.26);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const pw = Math.min(w - 10, 390);
    const ph = 138;
    const y = view.h * 0.23;
    // el cerrojo gira: de rojo (OCUPADO) a verde (LIBRE)
    const turn = prog(this.t, BURST, BURST + 0.22);
    const free = turn >= 0.5;
    const color = free ? '#2fa35a' : '#d7332c';
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(x, y);
    const jolt = this.t < BURST ? Math.sin(this.t * 41) * 0.02 : 0;
    ctx.rotate(jolt - this.dir * 0.02);
    ctx.scale(c.pop, c.pop * (turn > 0 && turn < 1 ? Math.max(0.05, Math.abs(Math.cos(turn * Math.PI))) : 1));
    rect(ctx, '#c8ccd4', -pw / 2 - 8, -ph / 2 - 8, pw + 16, ph + 16, 24, 5);
    rect(ctx, color, -pw / 2, -ph / 2, pw, ph, 18, 3);
    for (const sx of [-pw / 2 + 16, pw / 2 - 16]) circle(ctx, '#8d939e', sx, -ph / 2 + 16, 5, 2);
    write(ctx, free ? tr('entrada.portaloo.libre') : tr('entrada.portaloo.ocupado'), 0, -ph / 2 + 22, { font: 'bebas', size: 30, color: '#fff', spacing: 6 });
    rect(ctx, '#fdfbf7', -pw / 2 + 12, -22, pw - 24, 80, 10, 3);
    write(ctx, this.cfg.name.toUpperCase(), 0, 8, { font: 'bebas', size: 52, color: '#14231a', maxW: pw - 50, spacing: 3 });
    write(ctx, (pj(this.cfg, 'tagline') || '').toUpperCase(), 0, 42, { font: 'bebas', size: 20, color, maxW: pw - 50, spacing: 1 });
    ctx.restore();
    if (this.t > BURST + 0.3) {
      ctx.save();
      ctx.globalAlpha = c.alpha;
      ctx.translate(x, y + ph / 2 + 32);
      const s = backOut(prog(this.t, BURST + 0.3, BURST + 0.48));
      ctx.scale(s, s);
      badges(ctx, this.cfg, 0, 0, {
        font: 'bebas', size: 20, align: 'center', short: true, padX: 12, h: 30, color: () => OUTLINE,
        chip: (cx, g, bx, by, bw, bh) => rect(cx, g.color, bx, by, bw, bh, bh / 2, 3),
      });
      ctx.restore();
    }
  }
}

/** Rollo de papel higiénico en la mano, con una tira colgando. */
function roll(ctx) {
  rect(ctx, '#ffffff', -3, 4, 10, 34, 2, 2);
  oval(ctx, '#ffffff', 2, 0, 14, 13, 0, 2.5);
  circle(ctx, '#b99a6b', 2, 0, 5, 2);
}

export default Portaloo;
