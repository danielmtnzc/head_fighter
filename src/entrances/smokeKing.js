// ENTRADA DE ZELAKING: «El rey de la nube». Una humareda espesa crece en su sitio y, dentro, se
// aviva una brasa: está dando una calada. El humo se abre como un telón y aparece soplando un aro
// de humo hacia la cámara, con una corona que le cae del cielo. Rótulo de proclama real: letras
// doradas que salen del humo, corona encima y sellos de lacre con sus grupos.
import { Entrance, SEG, OUTLINE, lerp, rand, prog, ramp, backOut, window01, write, badges, circle, poly, star, sfx, tone, noise } from './base.js';
import smoke from '../combat/specials/smoke.js';
import { tr, pj } from '../i18n/index.js';

const BUILD = [0, 0.6];
const PART = [0.6, 0.95];
const CROWN = 0.78;
const GOLD = '#f6c445';
const HAZE = '#c4f59a';

class SmokeKing extends Entrance {
  static fonts = ['cinzel'];

  begin() {
    this.p.hidden = true;
    this.clouds = Array.from({ length: 16 }, (_, i) => ({
      dx: rand(-70, 70), y: -rand(10, 210), r: rand(34, 62), side: i % 2 ? 1 : -1, ph: rand(6), front: i % 3 !== 0,
    }));
    sfx.inhale();
    for (let i = 0; i < 6; i++) noise({ dur: 0.03, vol: 0.1, freq: 4000, type: 'highpass', delay: 0.3 + i * 0.05 });
  }

  act(t) {
    const { p, fx, home, dir } = this;
    if (this.cue('reveal', PART[0])) {
      p.hidden = false;
      // el cigarro necesita el reloj del especial: pasada la calada, soplando
      p.set('smokeBlow', { prop: smoke.prop, expr: 'idle', t: (this.cfg.special.params?.startup ?? 0.5) + 0.05 });
      sfx.exhale();
    }
    if (t >= PART[0] && t < 1.15 && Math.random() < 0.5) {
      fx.add({ type: 'puff', x: home + dir * 30, y: p.headY + 10, vx: dir * rand(90, 200), vy: rand(-60, -10), life: 0.8, max: 0.8, size: rand(8, 14), color: '#e9f3e0', grow: 1.6, alpha: 0.6, grav: 0, drag: 1.5 });
    }
    if (this.cue('crown', CROWN)) {
      [196, 247, 294, 392].forEach((f) => tone({ type: 'triangle', f, dur: 0.9, vol: 0.07, attack: 0.05 }));
      [2093, 2637, 3136].forEach((f, i) => tone({ type: 'sine', f, dur: 0.2, vol: 0.05, delay: 0.18 + i * 0.06 }));
    }
    if (this.cue('sparkle', CROWN + 0.2)) for (let i = 0; i < 8; i++) fx.glow(home + rand(-40, 40), p.headY - p.headR - rand(10, 40), GOLD, rand(5, 9), 0.5, rand(-60, 60), rand(-80, 10));
    if (this.cue('drag', 1.15)) p.set('smokeDrag', { prop: smoke.prop, expr: 'idle', t: 0.2 });
    if (this.cue('idle', 1.45)) p.set('idle', { expr: 'win' });
  }

  haze() {
    return window01(this.t, 0, SEG - 0.04, 0.2, 0.45);
  }

  drawBackdrop(ctx, view) {
    const k = this.haze();
    if (k <= 0) return;
    ctx.fillStyle = `rgba(30,50,30,${0.45 * k})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }

  /** Nubes de humo; con part > 0 se apartan como un telón. */
  drawClouds(ctx, front) {
    const t = this.t;
    const grow = ramp(t, BUILD[0], BUILD[1] - 0.1);
    const part = ramp(t, PART[0], PART[1]);
    const fade = 1 - ramp(t, PART[0] + 0.1, PART[1] + 0.3);
    if (fade <= 0) return;
    ctx.save();
    for (const c of this.clouds) {
      if (c.front !== front) continue;
      const x = this.home + c.dx * (0.4 + grow * 0.6) + c.side * part * 330 + Math.sin(t * 2 + c.ph) * 6;
      const y = c.y * (0.5 + grow * 0.5) - part * 30;
      const r = c.r * (0.3 + grow * 0.8 + part * 0.4);
      ctx.globalAlpha = fade * (front ? 0.85 : 0.65);
      circle(ctx, front ? '#e3eddb' : '#b9c9ae', x, y, r, 0);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawBack(ctx) {
    this.drawClouds(ctx, false);
  }

  drawFront(ctx) {
    const t = this.t;
    const { home, dir, p } = this;
    this.drawClouds(ctx, true);
    // la brasa de la calada, dentro del humo
    if (t > 0.3 && t < PART[0] + 0.05) {
      const k = prog(t, 0.3, 0.55);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,120,40,${0.35 * k})`;
      ctx.beginPath();
      ctx.arc(home + dir * 36, -112, 10 + k * 14 + Math.sin(t * 40) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      circle(ctx, '#ffd23f', home + dir * 36, -112, 3 + k * 2, 0);
    }
    // aro de humo hacia la cámara
    if (t > PART[0] + 0.05 && t < 1.35) {
      const k = prog(t, PART[0] + 0.05, 1.35);
      ctx.save();
      ctx.globalAlpha = 0.85 * (1 - k);
      ctx.strokeStyle = '#eef6e6';
      ctx.lineWidth = 10 + k * 14;
      ctx.beginPath();
      ctx.ellipse(home + dir * (62 + k * 150), p.headY + 4 - k * 60, 10 + k * 60, 8 + k * 44, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // corona que cae sobre la cabeza
    if (t > CROWN - 0.12) {
      const k = backOut(prog(t, CROWN - 0.12, CROWN + 0.1));
      const out = 1 - ramp(t, SEG - 0.3, SEG - 0.08);
      const top = p.headY - p.headR * 0.95;
      ctx.save();
      ctx.globalAlpha = out;
      ctx.translate(p.x + dir * 4, lerp(top - 260, top, k));
      ctx.rotate(dir * 0.18);
      crown(ctx, 30);
      ctx.restore();
    }
  }

  drawCard(ctx, view) {
    const c = this.card(0.72, 0.01);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const y = view.h * 0.3;
    const k = ramp(this.t, 0.72, 1.05);
    const gold = this.cached('gold', view, () => {
      const g = ctx.createLinearGradient(0, -36, 0, 30);
      g.addColorStop(0, '#fff3b0');
      g.addColorStop(0.5, GOLD);
      g.addColorStop(1, '#b07a12');
      return g;
    });
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(x, y);
    // banda de humo detrás
    for (let i = 0; i < 7; i++) {
      ctx.globalAlpha = c.alpha * 0.55;
      circle(ctx, '#24331f', (i - 3) * w * 0.13 + Math.sin(this.t * 1.5 + i) * 8, 6 + Math.sin(i * 2.1) * 10, 46 + (i % 3) * 10, 0);
    }
    ctx.globalAlpha = c.alpha * k;
    ctx.save();
    ctx.translate(0, -78);
    ctx.scale(lerp(0.6, 1, k), lerp(0.6, 1, k));
    crown(ctx, 26);
    ctx.restore();
    // las letras salen del humo: borrosas (dobles) y se asientan
    const name = this.cfg.name.toUpperCase();
    const spread = (1 - k) * 10;
    const opts = { font: 'cinzel', size: 60, maxW: w * 0.95 };
    if (spread > 0.5) {
      ctx.globalAlpha = c.alpha * k * 0.4;
      write(ctx, name, -spread, -14 - spread * 0.5, { ...opts, color: '#eef6e6' });
      write(ctx, name, spread, -14 + spread * 0.5, { ...opts, color: '#eef6e6' });
    }
    ctx.globalAlpha = c.alpha * k;
    write(ctx, name, 0, -14, { ...opts, color: gold, stroke: '#1d3318', line: 8 });
    write(ctx, name, 0, -14, { ...opts, color: gold });
    // filete y frase
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-w * 0.32, 20);
    ctx.lineTo(w * 0.32, 20);
    ctx.stroke();
    poly(ctx, GOLD, [[0, 14], [7, 20], [0, 26], [-7, 20]], 1.5);
    write(ctx, pj(this.cfg, 'tagline') || '', 0, 46, { font: 'cinzel', size: 22, color: '#f4f8ee', stroke: '#1d3318', line: 5, maxW: w * 0.9 });
    ctx.restore();
    // sellos de lacre
    if (this.t > 1.0) {
      ctx.save();
      ctx.globalAlpha = c.alpha;
      const s = backOut(prog(this.t, 1.0, 1.18));
      ctx.translate(x, y + 90);
      ctx.scale(s, s);
      badges(ctx, this.cfg, 0, 0, {
        font: 'cinzel', size: 15, align: 'center', short: true, padX: 12, h: 32, gap: 10, color: () => '#fff7e0',
        chip: (cx, g, bx, by, bw, bh) => {
          cx.beginPath();
          for (let i = 0; i <= 20; i++) {
            const a = (i / 20) * Math.PI * 2;
            const r = 1 + (i % 2 ? 0.08 : 0);
            cx.lineTo(bx + bw / 2 + Math.cos(a) * (bw / 2 + 4) * r, by + bh / 2 + Math.sin(a) * (bh / 2 + 4) * r);
          }
          cx.closePath();
          cx.fillStyle = '#8e1b1b';
          cx.fill();
          cx.lineWidth = 2;
          cx.strokeStyle = OUTLINE;
          cx.stroke();
          cx.strokeStyle = g.color;
          cx.lineWidth = 2;
          cx.beginPath();
          cx.ellipse(bx + bw / 2, by + bh / 2, bw / 2 - 2, bh / 2 - 3, 0, 0, Math.PI * 2);
          cx.stroke();
        },
      });
      ctx.restore();
    }
  }
}

/** Corona dorada centrada en el origen (base abajo). */
function crown(ctx, s) {
  poly(ctx, GOLD, [[-s, 0], [-s, -s * 0.7], [-s * 0.5, -s * 0.3], [0, -s * 0.95], [s * 0.5, -s * 0.3], [s, -s * 0.7], [s, 0]], 3);
  ctx.fillStyle = '#b07a12';
  ctx.fillRect(-s, -s * 0.18, s * 2, s * 0.18);
  for (const [x, c] of [[-s * 0.55, '#e63946'], [0, HAZE], [s * 0.55, '#7df9ff']]) circle(ctx, c, x, -s * 0.09, s * 0.1, 1.2);
  star(ctx, 0, -s * 0.95, s * 0.16, s * 0.07, 5, '#fff3b0', 0, 1);
}

export default SmokeKing;
