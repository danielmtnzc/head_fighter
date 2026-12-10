// ENTRADA DE KALONG: «¿Quién se toma otro?». Empieza a sonar un bombo y se encienden baldosas de
// discoteca bajo sus pies: KalonG llega haciendo el moonwalk (andando hacia delante, deslizándose
// hacia atrás), da tres vueltas, se pimpla un chupito de un trago y tira el vaso a su espalda.
// Rótulo de neón: los tubos se encienden a trompicones sobre una pared oscura.
import { Entrance, SEG, OUTLINE, P, lerp, rand, prog, window01, write, badges, rect, tone, noise, sfx } from './base.js';
import { tr, pj } from '../i18n/index.js';

const SLIDE = [0, 0.78];
const SPIN = [0.78, 0.98];
const SHOT = 1.0;
const GULP = 1.18;
const THROW = 1.38;
const BEAT = 0.2;
const GREEN = '#6dff8b';
const PINK = '#ff4fd8';
const DRINK = P({ lean: -0.18, headTilt: -0.45, headY: -2, af: [2.75, 2.2], asF: 1.1, ab: [-0.4, 1.4], lf: [0.4, -0.4], lb: [-0.4, -0.1] });
const TOSS_BACK = P({ lean: 0.1, headTilt: 0.05, af: [-1.3, 0.2], asF: 2, ab: [0.6, 1.4], lf: [0.5, -0.5], lb: [-0.5, 0] });

/** Vaso de chupito en la mano. */
function shotGlass(ctx, f, a) {
  if (a.s.empty) return;
  ctx.rotate(-Math.PI / 2);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-7, -22);
  ctx.lineTo(7, -22);
  ctx.lineTo(5, -2);
  ctx.lineTo(-5, -2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(220,240,255,0.55)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  if (!a.s.drunk) {
    ctx.fillStyle = '#6b2f10';
    ctx.beginPath();
    ctx.moveTo(-6.2, -16);
    ctx.lineTo(6.2, -16);
    ctx.lineTo(5, -4);
    ctx.lineTo(-5, -4);
    ctx.closePath();
    ctx.fill();
  }
}

class Moonwalk extends Entrance {
  static fonts = ['neon', 'righteous'];

  begin() {
    const p = this.p;
    p.rest('walk');
    p.facing = -this.dir; // mira hacia fuera mientras se desliza hacia dentro
    p.x = this.home - this.dir * 250;
    p.vx = p.facing * 90; // piernas de andar hacia delante
    for (let i = 0; i < 8; i++) {
      tone({ type: 'sine', f: 150, f2: 45, dur: 0.16, vol: 0.45, delay: i * BEAT });
      noise({ dur: 0.04, vol: 0.12, freq: 7000, type: 'highpass', delay: i * BEAT + BEAT / 2 });
    }
  }

  act(t) {
    const { p, fx, home, dir } = this;
    if (t < SLIDE[1]) {
      p.x = lerp(home - dir * 250, home, prog(t, SLIDE[0], SLIDE[1]));
      p.walkPhase += 0.22;
    }
    if (t >= SPIN[0] && t < SPIN[1]) {
      p.x = home;
      p.vx = 0;
      p.set('idle');
      p.facing = Math.floor((t - SPIN[0]) / 0.035) % 2 ? dir : -dir;
    }
    if (this.cue('pose', SPIN[1])) {
      p.facing = dir;
      p.set('callGo', { expr: 'win', rate: 40 });
      tone({ type: 'square', f: 880, f2: 1320, dur: 0.1, vol: 0.06 });
    }
    if (this.cue('shot', SHOT)) {
      p.set('itemWind', { prop: shotGlass, expr: 'attack' });
      fx.text(home + dir * 40, -230, tr('entrada.moonwalk.otroPregunta'), PINK, 30, 0.5, dir * 0.08);
    }
    if (this.cue('gulp', GULP)) {
      p.set(DRINK, { prop: shotGlass, expr: 'win' });
      [0, 0.07, 0.14].forEach((d) => tone({ type: 'sine', f: 320, f2: 180, dur: 0.06, vol: 0.18, delay: d }));
    }
    if (this.cue('drunk', GULP + 0.16)) p.action.s.drunk = true;
    if (this.cue('throw', THROW)) {
      p.set(TOSS_BACK, { prop: shotGlass, expr: 'win', rate: 40 });
      p.action.s.empty = true;
      const gx = home - dir * 90;
      for (let i = 0; i < 9; i++) fx.add({ type: 'chunk', x: gx + rand(-10, 10), y: -40, vx: rand(-200, 200) - dir * 120, vy: rand(-420, -120), rot: rand(6), vr: rand(-14, 14), life: 0.6, max: 0.6, size: rand(3, 7), color: 'rgba(210,235,255,0.9)', grav: 1500 });
      fx.text(home + dir * 30, -240, tr('entrada.moonwalk.otroGrito'), GREEN, 40, 0.55, -dir * 0.1);
      sfx.glass();
    }
    if (this.cue('idle', 1.56)) p.set('idle', { expr: 'idle' });
  }

  party() {
    return window01(this.t, 0, SEG - 0.04, 0.12, 0.3);
  }

  drawBackdrop(ctx, view) {
    const k = this.party();
    if (k <= 0) return;
    ctx.fillStyle = `rgba(8,2,22,${0.6 * k})`;
    ctx.fillRect(0, 0, view.w, view.h);
    // focos de colores que barren el fondo
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [i, c] of [[0, 'rgba(109,255,139,0.13)'], [1, 'rgba(255,79,216,0.13)'], [2, 'rgba(125,249,255,0.1)']]) {
      const a = Math.sin(this.t * 2.4 + i * 2.1) * 0.5;
      const [sx] = this.toScreen(view, this.home + (i - 1) * 160);
      ctx.save();
      ctx.translate(sx, -10);
      ctx.rotate(a);
      ctx.globalAlpha = k;
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(10, 0);
      ctx.lineTo(120, view.h * 1.1);
      ctx.lineTo(-120, view.h * 1.1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  drawBack(ctx) {
    const k = this.party();
    if (k <= 0) return;
    // baldosas de discoteca que se encienden con el bombo y bajo los pies
    const beat = Math.floor(this.t / BEAT);
    const cols = ['#ff4fd8', '#6dff8b', '#7df9ff', '#ffd23f'];
    ctx.save();
    ctx.globalAlpha = k;
    for (let r = 0; r < 2; r++) {
      for (let i = -5; i <= 5; i++) {
        const x = this.home + i * 44 - r * 10;
        const under = Math.abs(x - this.p.x) < 34;
        const on = under || (i + r + beat) % 3 === 0;
        ctx.fillStyle = on ? cols[(i + r * 2 + beat + 20) % 4] : 'rgba(40,20,70,0.7)';
        ctx.globalAlpha = k * (on ? (under ? 0.95 : 0.6) : 0.6);
        ctx.beginPath();
        ctx.moveTo(x - 20, 2 + r * 16);
        ctx.lineTo(x + 20, 2 + r * 16);
        ctx.lineTo(x + 16, 16 + r * 16);
        ctx.lineTo(x - 24, 16 + r * 16);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawCard(ctx, view) {
    const c = this.card(0.45, 0.01);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const bw = Math.min(w, 440);
    const bh = 150;
    const y = view.h * 0.27;
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(x, y);
    // pared oscura con soportes del neón
    rect(ctx, 'rgba(14,6,26,0.88)', -bw / 2, -bh / 2, bw, bh, 12, 3);
    ctx.fillStyle = '#3a3346';
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) ctx.fillRect(sx * (bw / 2 - 22) - 3, sy * (bh / 2 - 18) - 3, 6, 6);
    // los tubos se encienden a trompicones
    const since = this.t - 0.45;
    const nameOn = since > 0.22 || [0.03, 0.09, 0.15].some((s) => since > s && since < s + 0.035);
    const tagOn = since > 0.42 || (since > 0.3 && since < 0.34);
    const lit = (g) => {
      g.translate(0, -8); // el lienzo está centrado en y = 8
      neonText(g, this.cfg.name.toUpperCase(), 0, -18, 'neon', 58, GREEN, true, bw - 40);
      neonText(g, pj(this.cfg, 'tagline') || '', 0, 34, 'righteous', 24, PINK, true, bw - 50);
    };
    // encendido del todo no cambia: se guarda en un lienzo (el halo tiene muchas pasadas)
    if (nameOn && tagOn && since > 0.45) this.sprite(ctx, 'neon', view, 0, 8, bw, 110, lit);
    else {
      neonText(ctx, this.cfg.name.toUpperCase(), 0, -18, 'neon', 58, GREEN, nameOn, bw - 40);
      neonText(ctx, pj(this.cfg, 'tagline') || '', 0, 34, 'righteous', 24, PINK, tagOn, bw - 50);
    }
    if (since > 0.5) {
      badges(ctx, this.cfg, 0, 65, {
        font: 'righteous', size: 16, align: 'center', short: true, padX: 9, h: 25, color: (g) => g.color,
        chip: (cx, g, bx, by, bw2, bh2) => {
          cx.strokeStyle = g.color;
          cx.lineWidth = 2;
          cx.beginPath();
          cx.roundRect(bx, by, bw2, bh2, bh2 / 2);
          cx.stroke();
        },
      });
    }
    ctx.restore();
  }
}

/** Texto de neón: halo en capas (sin shadowBlur) y núcleo claro; apagado, tubo gris. */
function neonText(ctx, str, x, y, key, size, color, on, maxW) {
  if (!on) {
    write(ctx, str, x, y, { font: key, size, color: null, stroke: 'rgba(120,110,140,0.5)', line: 2, maxW });
    return;
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [lw, a] of [[16, 0.1], [9, 0.18], [4, 0.5]]) {
    ctx.globalAlpha *= 1;
    write(ctx, str, x, y, { font: key, size, color: null, stroke: hexA(color, a), line: lw, maxW });
  }
  ctx.restore();
  write(ctx, str, x, y, { font: key, size, color: '#f4fff6', stroke: color, line: 2, maxW });
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

export default Moonwalk;
