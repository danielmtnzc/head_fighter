// ENTRADA DE PIPO: «Rodilla blindada». Entra corriendo como quien acaba de marcar y se tira de
// rodillas a celebrarlo: la rodilla de acero va rascando el suelo entre chispas y deja un surco.
// Se para en su sitio con los brazos abiertos mientras ruge la grada. Rótulo de retransmisión
// deportiva: rótulo inferior con «EN DIRECTO», barras que entran barriendo y escudos de equipo.
import { Entrance, SEG, OUTLINE, P, lerp, rand, prog, write, badges, rect, circle, tone, noise } from './base.js';
import { tr, pj } from '../i18n/index.js';

const RUN = [0, 0.24];
const SLIDE = [0.24, 0.86];
const STAND = 1.28;
const FROM = 360;
const SLIDE_FROM = 210;
const KNEEL = P({ dy: 4, lean: -0.2, headTilt: -0.15, af: [2.05, 0.15], asF: 2.6, ab: [-2.05, -0.15], asB: 2.6, lf: [0.15, -1.75], lb: [-0.55, -1.5] });
const ROAR = P({ dy: 2, lean: -0.1, headTilt: -0.22, af: [1.85, 0.35], asF: 2.7, ab: [-1.85, -0.35], asB: 2.7, lf: [0.15, -1.75], lb: [-0.55, -1.5] });

class KneeSlide extends Entrance {
  static fonts = ['bebas'];

  begin() {
    const p = this.p;
    p.rest('headRun');
    p.x = this.home - this.dir * FROM;
    this.steel = { ...this.cfg, body: { ...this.cfg.body, steelKnee: true } };
    for (let i = 0; i < 4; i++) noise({ dur: 0.05, vol: 0.16, freq: 600, delay: i * 0.07 });
  }

  camera() {
    return this.focus(1.5, -4);
  }

  /** x de la rodilla durante el deslizamiento (frena al final). */
  slideX(t) {
    const k = 1 - (1 - prog(t, SLIDE[0], SLIDE[1])) ** 2.4;
    return lerp(this.home - this.dir * SLIDE_FROM, this.home, k);
  }

  act(t) {
    const { p, fx, home, dir } = this;
    if (t < RUN[1]) {
      p.x = lerp(home - dir * FROM, home - dir * SLIDE_FROM, prog(t, RUN[0], RUN[1]));
      p.walkPhase += 0.55;
    }
    if (this.cue('dive', SLIDE[0])) {
      p.set(KNEEL, { form: this.steel, expr: 'win', rate: 30 });
      noise({ dur: 0.62, vol: 0.28, freq: 2600, type: 'highpass', loop: true });
      tone({ type: 'sawtooth', f: 2300, f2: 1300, dur: 0.6, vol: 0.03 });
      noise({ dur: 1.2, vol: 0.22, freq: 900, type: 'bandpass', loop: true, attack: 0.5, delay: 0.25 });
    }
    if (t >= SLIDE[0] && t < SLIDE[1]) {
      p.x = this.slideX(t);
      const speed = 1 - prog(t, SLIDE[0], SLIDE[1]);
      const n = Math.ceil(speed * 4);
      for (let i = 0; i < n; i++) {
        fx.add({ type: 'spark', x: p.x + dir * 22, y: -3, vx: -dir * rand(150, 480), vy: rand(-320, -60), life: rand(0.15, 0.35), max: 0.35, size: rand(2.5, 4.5), color: Math.random() < 0.5 ? '#ffd23f' : '#ffffff', grav: 900 });
      }
    }
    if (this.cue('stop', SLIDE[1])) {
      p.x = home;
      fx.text(home + dir * 70, -230, tr('entrada.kneeSlide.ole'), '#ffffff', 36, 0.7, -dir * 0.1);
      tone({ type: 'sine', f: 1900, f2: 2300, dur: 0.18, vol: 0.12 });
      tone({ type: 'sine', f: 2300, f2: 1700, dur: 0.3, vol: 0.12, delay: 0.19 });
    }
    // puños arriba al ritmo de la grada
    if (t >= SLIDE[1] && t < STAND) p.set(Math.floor((t - SLIDE[1]) / 0.13) % 2 ? ROAR : KNEEL, { form: this.steel, expr: 'win', rate: 28 });
    if (this.cue('stand', STAND)) {
      p.set('idle', { expr: 'idle' });
      fx.dust(home, 0, 6);
    }
  }

  drawBack(ctx) {
    const t = this.t;
    if (t < SLIDE[0]) return;
    // surco de la rodilla
    const k = 1 - prog(t, 1.2, SEG - 0.05);
    const x0 = this.home - this.dir * SLIDE_FROM + this.dir * 22;
    const x1 = (t < SLIDE[1] ? this.slideX(t) : this.home) + this.dir * 22;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(20,8,30,0.7)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x0, 2);
    ctx.lineTo(x1, 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,${200 + 55 * k},120,${0.8 * k})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lerp(x0, x1, 0.6), 1);
    ctx.lineTo(x1, 1);
    ctx.stroke();
    ctx.restore();
  }

  drawCard(ctx, view) {
    const c = this.card(0.55, 0.01);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const bw = Math.min(w + 20, 470);
    const left = x - bw / 2;
    const y = view.h * 0.69;
    const wipe = (from) => 1 - (1 - prog(this.t, from, from + 0.22)) ** 3;
    ctx.save();
    ctx.globalAlpha = c.alpha;
    // «EN DIRECTO»
    const live = wipe(0.55);
    rect(ctx, '#e63946', left, y - 64, 118 * live, 26, 3, 0);
    if (live > 0.9) {
      if (Math.floor(this.t * 3) % 2 === 0) circle(ctx, '#fff', left + 14, y - 51, 5, 0);
      write(ctx, tr('entrada.kneeSlide.directo'),left + 26, y - 50, { font: 'bebas', size: 22, color: '#fff', align: 'left' });
    }
    // barra principal con el nombre
    const main = wipe(0.6);
    ctx.save();
    ctx.beginPath();
    ctx.rect(left - 10, y - 40, (bw + 30) * main, 120);
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(left, y - 36);
    ctx.lineTo(left + bw, y - 36);
    ctx.lineTo(left + bw - 18, y + 22);
    ctx.lineTo(left, y + 22);
    ctx.closePath();
    ctx.fillStyle = '#0d1b2a';
    ctx.fill();
    ctx.fillStyle = this.cfg.color;
    ctx.fillRect(left, y - 36, 12, 58);
    write(ctx, this.cfg.name.toUpperCase(), left + 28, y - 5, { font: 'bebas', size: 56, color: '#ffffff', align: 'left', maxW: bw - 70, spacing: 3 });
    ctx.restore();
    // segunda barra con la frase
    const sub = wipe(0.72);
    ctx.save();
    ctx.beginPath();
    ctx.rect(left - 10, y + 20, (bw + 30) * sub, 60);
    ctx.clip();
    ctx.fillStyle = this.cfg.color;
    ctx.fillRect(left + 12, y + 22, bw - 60, 30);
    write(ctx, (pj(this.cfg, 'tagline') || '').toUpperCase(), left + 24, y + 38, { font: 'bebas', size: 24, color: '#0d1b2a', align: 'left', maxW: bw - 90, spacing: 1 });
    ctx.restore();
    // escudos de equipo
    if (this.t > 0.85) {
      ctx.globalAlpha = c.alpha * prog(this.t, 0.85, 0.95);
      badges(ctx, this.cfg, left + bw - 40, y - 52, {
        font: 'bebas', size: 22, align: 'right', short: true, padX: 9, h: 29, color: () => '#0d1b2a',
        chip: (cx, g, bx, by, bw2, bh2) => {
          cx.beginPath();
          cx.moveTo(bx, by);
          cx.lineTo(bx + bw2, by);
          cx.lineTo(bx + bw2, by + bh2 * 0.7);
          cx.lineTo(bx + bw2 / 2, by + bh2 + 4);
          cx.lineTo(bx, by + bh2 * 0.7);
          cx.closePath();
          cx.fillStyle = g.color;
          cx.fill();
          cx.lineWidth = 2;
          cx.strokeStyle = OUTLINE;
          cx.stroke();
        },
      });
    }
    ctx.restore();
  }
}

export default KneeSlide;
