// ENTRADA DE RAYO: «Trueno exprés». Se nubla de golpe, llueve, dos fogonazos de aviso y un rayo
// cae justo en su sitio: Rayo aparece agachado entre chispas, parpadeando electrificado, y se
// levanta con el puño arriba devolviendo un rayo al cielo. Rótulo eléctrico e inclinado, con un
// zigzag que se dibuja bajo el nombre.
import { Entrance, SEG, OUTLINE, P, lerp, rand, prog, ramp, window01, write, badges, paintPuppet, tone, noise } from './base.js';
import { pj } from '../i18n/index.js';

const STRIKE = 0.34;
const RISE = 0.64;
const YELLOW = '#ffe45c';
const BLUE = '#2f80ed';
// puño al cielo, con el brazo estirado por encima de la cabeza
const FIST_UP = P({ lean: -0.08, dy: -4, headTilt: -0.12, af: [2.45, 0.1], asF: 2.5, ab: [-0.7, 1.3], lf: [0.45, -0.45], lb: [-0.45, -0.1] });

class Thunder extends Entrance {
  static fonts = ['faster', 'audiowide'];

  begin() {
    this.p.hidden = true;
    this.drops = Array.from({ length: 46 }, () => [Math.random(), Math.random(), rand(0.7, 1.2)]);
    noise({ dur: 1.3, vol: 0.32, freq: 170, loop: true, attack: 0.25 });
  }

  camera(t) {
    return this.focus(t < STRIKE ? 1.38 : 1.5, -8);
  }

  act(t) {
    const { p, fx, home, dir } = this;
    if (this.cue('warn1', 0.16)) fx.flash('#c9d6ff', 0.25);
    if (this.cue('warn2', 0.25)) fx.flash('#c9d6ff', 0.18);
    if (this.cue('strike', STRIKE)) {
      for (let i = 0; i < 3; i++) fx.bolt(home + rand(-60, 60), -560, home + rand(-12, 12), -10, i ? '#9fd0ff' : YELLOW, 0.28);
      fx.flash('#fffbe0', 1);
      fx.impact(home, -14, 3, YELLOW);
      fx.ring(home, 0, '#fff7ae', 150, 0.45, true);
      fx.dust(home, 0, 14);
      this.intro.cam.shake(22);
      p.hidden = false;
      p.set('slamDown', { expr: 'attack', rate: 60 });
      noise({ dur: 0.09, vol: 0.55, freq: 6500, type: 'highpass' });
      noise({ dur: 1.0, vol: 0.55, freq: 520, loop: true });
      tone({ type: 'sawtooth', f: 1400, f2: 70, dur: 0.5, vol: 0.2 });
    }
    // chisporroteo alrededor del cuerpo
    if (t > STRIKE && t < 1.0) {
      this.each('arc', STRIKE + 0.04, 1.0, 0.07, () => {
        const y = rand(-150, -20);
        fx.bolt(home + rand(-45, 45), y, home + rand(-45, 45), y + rand(-40, 40), Math.random() < 0.5 ? YELLOW : '#9fd0ff', 0.09);
      });
      if (Math.random() < 0.4) fx.glow(home + rand(-40, 40), rand(-140, -10), YELLOW, rand(5, 9), 0.3, rand(-60, 60), rand(-120, -20));
    }
    if (this.cue('rise', RISE)) {
      p.set(FIST_UP, { expr: 'win', rate: 30 });
      tone({ type: 'square', f: 110, dur: 0.22, vol: 0.08 });
      tone({ type: 'sawtooth', f: 220, f2: 880, dur: 0.18, vol: 0.09 });
    }
    if (this.cue('zap', RISE + 0.05)) {
      fx.bolt(home + dir * 26, -175, home + dir * 70, -560, YELLOW, 0.22);
      fx.flash('#fff7ae', 0.35);
    }
    if (this.cue('relax', 1.2)) p.set('idle', { expr: 'idle' });
  }

  /** Lo nublado del cielo (0..1). */
  storm() {
    return window01(this.t, 0, SEG - 0.05, 0.22, 0.4);
  }

  drawBackdrop(ctx, view) {
    const k = this.storm();
    if (k <= 0) return;
    ctx.fillStyle = `rgba(10,12,40,${0.62 * k})`;
    ctx.fillRect(0, 0, view.w, view.h);
    // nubarrones arriba, iluminados por debajo en los fogonazos
    const lit = this.t > STRIKE - 0.02 ? 1 - prog(this.t, STRIKE, STRIKE + 0.5) : 0;
    ctx.save();
    ctx.globalAlpha = k;
    for (let i = 0; i < 9; i++) {
      const x = ((i / 8) * 1.2 - 0.1) * view.w + Math.sin(i * 7.3 + this.t) * 10;
      const r = 70 + (i % 3) * 24;
      ctx.fillStyle = '#1d1b45';
      ctx.beginPath();
      ctx.ellipse(x, lerp(-r, 22, k) + (i % 2) * 18, r * 1.6, r, 0, 0, Math.PI * 2);
      ctx.fill();
      if (lit > 0) {
        ctx.fillStyle = `rgba(190,205,255,${0.45 * lit})`;
        ctx.beginPath();
        ctx.ellipse(x, lerp(-r, 22, k) + (i % 2) * 18 + r * 0.55, r * 1.3, r * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // lluvia en diagonal
    ctx.strokeStyle = 'rgba(170,190,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const [x0, y0, s] of this.drops) {
      const y = ((y0 + this.t * 1.9 * s) % 1) * view.h;
      const x = ((x0 + this.t * 0.25) % 1) * view.w;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 7, y + 24);
    }
    ctx.stroke();
    ctx.restore();
  }

  drawBack(ctx) {
    if (this.t < STRIKE) return;
    // quemadura en el suelo con grietas brillantes que se enfrían
    const k = 1 - prog(this.t, STRIKE + 0.2, SEG - 0.05);
    ctx.save();
    ctx.globalAlpha = k;
    ctx.fillStyle = 'rgba(20,10,10,0.55)';
    ctx.beginPath();
    ctx.ellipse(this.home, 2, 70, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,${180 + 70 * k},80,${k})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      ctx.moveTo(this.home, 2);
      ctx.lineTo(this.home + Math.cos(a) * 40, 2 + Math.sin(a) * 8);
      ctx.lineTo(this.home + Math.cos(a + 0.3) * 66, 2 + Math.sin(a + 0.3) * 12);
    }
    ctx.stroke();
    ctx.restore();
  }

  drawPuppet(ctx) {
    // recién caído, parpadea electrificado
    const strobe = this.t > STRIKE && this.t < STRIKE + 0.36 && Math.floor(this.t * 28) % 2 === 0;
    paintPuppet(ctx, this.p, strobe ? 'rgba(255,247,174,0.92)' : null);
  }

  drawCard(ctx, view) {
    const c = this.card(0.5, 0.22);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const y = view.h * 0.25;
    const buzz = c.k < 1 ? rand(-4, 4) : 0;
    ctx.save();
    ctx.globalAlpha = c.alpha * (c.k < 1 && Math.random() < 0.3 ? 0.4 : 1);
    ctx.translate(x + lerp(this.dir * 220, 0, ramp(this.t, 0.5, 0.72)) + buzz, y);
    const name = this.cfg.name.toUpperCase();
    const opts = { font: 'faster', size: 86, maxW: w * 0.95, skew: -0.18 };
    write(ctx, name, 6, 8, { ...opts, color: OUTLINE });
    write(ctx, name, 0, 0, { ...opts, color: YELLOW, stroke: OUTLINE, line: 14 });
    write(ctx, name, 0, 0, { ...opts, color: null, stroke: BLUE, line: 5 });
    write(ctx, name, 0, 0, { ...opts, color: YELLOW });
    // zigzag que se dibuja de izquierda a derecha
    const k = ramp(this.t, 0.62, 0.9);
    const half = w * 0.45;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-half - 10, 40, (half * 2 + 20) * k, 40);
    ctx.clip();
    for (const [lw, col] of [[11, OUTLINE], [6, YELLOW], [2, '#fff']]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.lineJoin = 'miter';
      ctx.beginPath();
      for (let i = 0; i <= 10; i++) ctx.lineTo(-half + (i / 10) * half * 2, 58 + (i % 2 ? -9 : 9));
      ctx.stroke();
    }
    ctx.restore();
    write(ctx, pj(this.cfg, 'tagline') || '', 0, 98, { font: 'audiowide', size: 24, color: '#fff', stroke: OUTLINE, line: 6, maxW: w, skew: -0.18 });
    badges(ctx, this.cfg, 0, 138, {
      font: 'audiowide', size: 17, align: 'center', short: true,
      chip: (cx, g, bx, by, bw, bh) => {
        cx.beginPath();
        cx.moveTo(bx + 8, by);
        cx.lineTo(bx + bw + 8, by);
        cx.lineTo(bx + bw - 8, by + bh);
        cx.lineTo(bx - 8, by + bh);
        cx.closePath();
        cx.fillStyle = g.color;
        cx.fill();
        cx.lineWidth = 2.5;
        cx.strokeStyle = OUTLINE;
        cx.stroke();
      },
    });
    ctx.restore();
  }
}

export default Thunder;
