// ENTRADA DE ESCU: «Una en El Carmen». Aparece la puerta del bar El Carmen con su toldo; se abre
// con un chirrido, sale luz cálida y ruido de bar, y Escu sale con una caña en la mano. Se planta,
// la levanta hacia la cámara y brinda (¡CHIN, CHIN!) desbordando espuma. Rótulo: un posavasos del
// bar que cae girando sobre la imagen, con el nombre a pincel y la frase debajo.
import { Entrance, SEG, OUTLINE, P, lerp, rand, prog, ramp, backOut, write, badges, rect, circle, font, tone, noise } from './base.js';
import { tr, pj } from '../i18n/index.js';

const OPEN = [0.02, 0.3];
const WALK = [0.3, 0.86];
const TOAST = 0.94;
const DOOR = 175; // la puerta, hacia fuera
const RED = '#c9184a';
const CREAM = '#f6ead2';
const RAISE = P({ lean: -0.1, headTilt: -0.1, af: [1.8, 0.3], asF: 2.5, ab: [-0.5, 1.3], lf: [0.4, -0.4], lb: [-0.4, -0.1] });
const HOLD = P({ lean: 0.04, af: [1.2, 1.5], ab: [0.2, 1.6], lf: [0.35, -0.4], lb: [-0.35, -0.1] });

/** Caña de cerveza en la mano, con espuma que rebosa al brindar. */
function cana(ctx, f, a) {
  // recta en el mundo, con el brazo como esté
  const [s1, s2] = f.pose.af;
  ctx.rotate(-(Math.PI / 2 - s1 - s2));
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-11, -46);
  ctx.lineTo(11, -46);
  ctx.lineTo(8, 8);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fillStyle = '#f6c445';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(-7, -40, 3, 40);
  const spill = a.s.spill || 0;
  rect(ctx, '#fffaf0', -13, -55, 26, 12, 6, 2);
  if (spill > 0) {
    circle(ctx, '#fffaf0', -11, -46 + spill * 12, 4.5, 1.5);
    circle(ctx, '#fffaf0', 10, -44 + spill * 16, 4, 1.5);
  }
}

class Cheers extends Entrance {
  static fonts = ['lobster'];

  begin() {
    const p = this.p;
    p.hidden = true;
    tone({ type: 'sawtooth', f: 150, f2: 210, dur: 0.3, vol: 0.05 });
    tone({ type: 'sawtooth', f: 230, f2: 160, dur: 0.22, vol: 0.04, delay: 0.16 });
    noise({ dur: 1.2, vol: 0.06, freq: 1300, type: 'bandpass', q: 0.7, loop: true, attack: 0.25, delay: 0.15 });
  }

  doorX() {
    return this.home - this.dir * DOOR;
  }

  act(t) {
    const { p, fx, home, dir } = this;
    if (this.cue('out', WALK[0])) {
      p.hidden = false;
      p.x = this.doorX();
      p.vx = dir * 90;
      p.set('walk', { prop: cana, expr: 'win' });
    }
    if (t >= WALK[0] && t < WALK[1]) {
      p.x = lerp(this.doorX(), home, ramp(t, WALK[0], WALK[1]));
      p.walkPhase += 0.27;
      if (this.cue('steps', WALK[0] + 0.05)) for (let i = 0; i < 4; i++) noise({ dur: 0.05, vol: 0.12, freq: 500, delay: i * 0.13 });
    }
    if (this.cue('stop', WALK[1])) {
      p.x = home;
      p.vx = 0;
      p.set(HOLD, { prop: cana, expr: 'idle' });
    }
    if (this.cue('toast', TOAST)) {
      p.set(RAISE, { prop: cana, expr: 'win', rate: 30 });
      p.action.s.spill = 0;
      fx.text(home + dir * 60, -235, tr('entrada.cheers.chin'), '#f6c445', 36, 0.8, -dir * 0.08);
      [2637, 3136, 2637].forEach((f, i) => tone({ type: 'triangle', f, dur: 0.3, vol: 0.1, delay: 0.06 + i * 0.05 }));
    }
    if (t > TOAST && t < TOAST + 0.5) {
      p.action.s.spill = prog(t, TOAST, TOAST + 0.4);
      if (Math.random() < 0.6) fx.add({ type: 'drop', x: home + dir * rand(80, 110), y: rand(-190, -165), vx: rand(-80, 80), vy: rand(-180, -40), life: 0.5, max: 0.5, size: rand(3, 6), color: Math.random() < 0.6 ? '#fffaf0' : '#f6c445', grav: 1300 });
    }
    if (this.cue('sparkle', TOAST + 0.08)) for (let i = 0; i < 6; i++) fx.glow(home + dir * 95 + rand(-20, 20), -180 + rand(-20, 20), '#fff3a8', rand(6, 10), 0.4, rand(-90, 90), rand(-90, 30));
    if (this.cue('lower', 1.42)) p.set(HOLD, { prop: cana, expr: 'idle' });
  }

  drawBack(ctx) {
    const t = this.t;
    const x = this.doorX();
    const fade = 1 - ramp(t, SEG - 0.35, SEG - 0.05);
    const show = ramp(t, 0, 0.12) * fade;
    if (show <= 0) return;
    const open = ramp(t, OPEN[0], OPEN[1]) * (1 - ramp(t, 1.15, 1.4));
    ctx.save();
    ctx.globalAlpha = show;
    // fachada
    rect(ctx, '#5a3a28', x - 70, -200, 140, 200, 0, 4);
    // interior cálido
    rect(ctx, '#3a1c10', x - 46, -168, 92, 168, 0, 0);
    if (open > 0) {
      ctx.fillStyle = `rgba(255,200,110,${0.85 * open})`;
      ctx.fillRect(x - 46, -168, 92, 168);
      // luz que sale al suelo
      ctx.fillStyle = `rgba(255,205,120,${0.35 * open})`;
      ctx.beginPath();
      ctx.moveTo(x - 46, 0);
      ctx.lineTo(x + 46, 0);
      ctx.lineTo(x + 46 + this.dir * 120, 26);
      ctx.lineTo(x - 46 + this.dir * 40, 26);
      ctx.closePath();
      ctx.fill();
    }
    // puerta de cristal que se abre hacia dentro
    ctx.save();
    ctx.translate(x - this.dir * 46, -168);
    ctx.scale(this.dir * (1 - open * 0.82), 1);
    rect(ctx, '#7a4a2e', 0, 0, 92, 168, 0, 3);
    rect(ctx, 'rgba(255,220,160,0.55)', 12, 14, 68, 86, 3, 2);
    circle(ctx, '#f6c445', 80, 104, 4, 1.5);
    ctx.restore();
    // toldo a rayas
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 ? CREAM : RED;
      ctx.beginPath();
      ctx.moveTo(x - 84 + i * 24, -222);
      ctx.lineTo(x - 60 + i * 24, -222);
      ctx.lineTo(x - 60 + i * 24 + 6, -196);
      ctx.lineTo(x - 84 + i * 24 + 6, -196);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 84, -222, 168, 26);
    // letrero
    rect(ctx, '#1d2a22', x - 74, -262, 148, 36, 5, 3);
    write(ctx, 'El Carmen', x, -244, { font: 'lobster', size: 24, color: '#f6c445' });
    ctx.restore();
  }

  drawCard(ctx, view) {
    const c = this.card(0.5, 0.01);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const r = Math.min(92, w * 0.22);
    const k = prog(this.t, 0.5, 0.82);
    const land = backOut(k);
    const y = view.h * 0.3;
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(lerp(x + this.dir * 260, x, land), lerp(y - 140, y, land));
    ctx.rotate(lerp(this.dir * Math.PI * 3, this.dir * -0.12, ease3(k)));
    ctx.scale(lerp(1.4, 1, land), lerp(1.4, 1, land));
    // borde ondulado
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const rr = r + (i % 2 ? 0 : 4);
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = CREAM;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    // aros rojos y cerco de la caña
    ctx.strokeStyle = RED;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, r - 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r - 36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150,100,40,0.18)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(r * 0.18, r * 0.12, r * 0.5, 0.3, 5.2);
    ctx.stroke();
    arcText(ctx, 'BAR · EL CARMEN', 0, r - 24, 'lobster', 15, RED, -Math.PI / 2);
    arcText(ctx, tr('entrada.cheers.desde'),0, r - 24, 'lobster', 13, RED, Math.PI / 2, true);
    write(ctx, this.cfg.name, 0, 2, { font: 'lobster', size: 50, color: RED, stroke: CREAM, line: 6, maxW: (r - 38) * 2, rot: -0.06 });
    ctx.restore();
    // frase y grupos debajo
    const a2 = prog(this.t, 0.72, 0.85);
    ctx.save();
    ctx.globalAlpha = c.alpha * a2;
    write(ctx, pj(this.cfg, 'tagline') || '', x, y + r + 28, { font: 'lobster', size: 26, color: '#fff', stroke: OUTLINE, line: 6, maxW: w });
    badges(ctx, this.cfg, x, y + r + 62, {
      font: 'lobster', size: 18, align: 'center', upper: false, padX: 10, h: 29, color: () => RED, short: true,
      chip: (cx, g, bx, by, bw, bh) => {
        rect(cx, CREAM, bx, by, bw, bh, 12, 2.5);
        cx.fillStyle = g.color;
        cx.fillRect(bx + 8, by + bh - 5, bw - 16, 2);
      },
    });
    ctx.restore();
  }
}

const ease3 = (k) => 1 - (1 - k) ** 3;

/** Texto curvado sobre un círculo de radio r, centrado en el ángulo `at`. `inside`: por debajo, legible. */
function arcText(ctx, str, cx, r, key, size, color, at, inside = false) {
  ctx.save();
  ctx.font = font(key, size);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const widths = [...str].map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0);
  let a = at - ((inside ? -1 : 1) * total) / r / 2;
  [...str].forEach((ch, i) => {
    const half = widths[i] / r / 2;
    a += (inside ? -1 : 1) * half;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * r, Math.sin(a) * r);
    ctx.rotate(a + (inside ? -Math.PI / 2 : Math.PI / 2));
    ctx.fillText(ch, 0, 0);
    ctx.restore();
    a += (inside ? -1 : 1) * half;
  });
  ctx.restore();
}

export default Cheers;
