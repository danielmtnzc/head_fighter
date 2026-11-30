// ENTRADA DE MINIMOCHO: «La cena». Llega dando tumbos, verde, con la mano en la tripa; le suenan
// las tripas, se le escapan burbujitas y suelta un eructo descomunal que hace temblar la imagen,
// sacude el ticket y lo deja como nuevo. Rótulo: el ticket de la cena, que sale de una impresora
// térmica línea a línea y acaba con el total.
import { Entrance, P, lerp, rand, prog, ramp, write, paintPuppet, rect, tone, noise } from './base.js';
import { groupsOf } from '../characters/groups.js';

const WALK = [0, 0.72];
const GURGLE = [0.72, 1.0];
const BURP = 1.0;
const RELIEF = 1.22;
const PRINT = [0.4, 0.9];
const PAPER = { w: 236, h: 300 };
const BELLY = P({ lean: 0.32, headTilt: 0.15, headY: 3, af: [0.55, 2.3], ab: [0.45, 2.3], lf: [0.5, -0.8], lb: [-0.4, -0.5], sx: 1.04, sy: 0.96 });

class BadDinner extends Entrance {
  static fonts = ['dot'];

  begin() {
    const p = this.p;
    const sick = this.cfg.special.params?.sickSkin || '#a9c77a';
    this.sick = { ...this.cfg, head: { ...this.cfg.head, art: { ...this.cfg.head.art, skin: sick } } };
    p.rest('walk');
    p.set('walk', { form: this.sick, expr: 'hurt' });
    p.x = this.home - this.dir * 240;
    p.vx = this.dir * 70;
  }

  act(t) {
    const { p, fx, home, dir } = this;
    if (t < WALK[1]) {
      p.x = lerp(home - dir * 240, home, ramp(t, WALK[0], WALK[1]));
      p.walkPhase += 0.2;
      p.rot = Math.sin(t * 9) * 0.12;
    }
    if (this.cue('belly', GURGLE[0])) {
      p.x = home;
      p.vx = 0;
      p.rot = 0;
      p.set(BELLY, { form: this.sick, expr: 'hurt', rate: 20 });
      [[120, 80, 0], [90, 150, 0.09], [140, 70, 0.17], [80, 120, 0.24]].forEach(([f, f2, d]) => tone({ type: 'sine', f, f2, dur: 0.1, vol: 0.3, delay: d }));
    }
    if (t >= GURGLE[0] && t < BURP) {
      p.rot = Math.sin(t * 40) * 0.025;
      if (Math.random() < 0.35) fx.glow(home + dir * rand(20, 36), p.headY + 14, '#c6e86a', rand(4, 7), 0.4, dir * rand(10, 40), rand(-90, -40));
    }
    if (this.cue('burp', BURP)) {
      p.rot = 0;
      p.set('sickGo', { form: this.sick, expr: 'attack', rate: 50 });
      const mx = home + dir * 34;
      const my = p.headY + 14;
      fx.ring(mx, my, '#c6e86a', 130, 0.4);
      fx.ring(mx + dir * 40, my, '#9bc53d', 220, 0.55);
      for (let i = 0; i < 12; i++) fx.add({ type: 'puff', x: mx + dir * rand(30, 60), y: my + rand(-10, 10), vx: dir * rand(300, 620), vy: rand(-120, 80), life: 0.7, max: 0.7, size: rand(10, 20), color: i % 2 ? '#b6d96a' : '#d9f0a0', grow: 1.6, alpha: 0.7, grav: 0, drag: 2.5 });
      fx.text(home - dir * 10, my - 100, '¡BUAAARP!', '#c6e86a', 52, 0.9, -dir * 0.1);
      this.intro.cam.shake(18);
      tone({ type: 'sawtooth', f: 98, f2: 58, dur: 0.55, vol: 0.28 });
      tone({ type: 'square', f: 72, f2: 64, dur: 0.5, vol: 0.09 });
      noise({ dur: 0.45, vol: 0.32, freq: 320 });
    }
    if (this.cue('relief', RELIEF)) {
      p.set('idle', { expr: 'win' });
      tone({ type: 'sine', f: 520, f2: 780, dur: 0.15, vol: 0.08 });
    }
    if (this.cue('calm', 1.5)) p.set('idle', { expr: 'idle' });
    this.each('tick', PRINT[0], PRINT[1], 0.035, () => noise({ dur: 0.02, vol: 0.07, freq: 5000, type: 'highpass' }));
  }

  drawPuppet(ctx) {
    paintPuppet(ctx, this.p);
  }

  drawCard(ctx, view) {
    const c = this.card(PRINT[0], 0.01);
    if (!c.on) return;
    const { x } = this.zone(view);
    const slot = view.h * 0.06;
    const len = PAPER.h * (1 - (1 - prog(this.t, PRINT[0], PRINT[1])) ** 1.6);
    // el eructo sacude el papel
    const gust = this.t > BURP ? Math.sin((this.t - BURP) * 30) * Math.exp(-(this.t - BURP) * 5) : 0;
    ctx.save();
    ctx.globalAlpha = c.alpha;
    // ranura de la impresora
    rect(ctx, '#2b2d36', x - PAPER.w / 2 - 22, slot - 26, PAPER.w + 44, 30, 8, 3);
    ctx.fillStyle = '#0c0d12';
    ctx.fillRect(x - PAPER.w / 2 - 4, slot - 6, PAPER.w + 8, 6);
    ctx.fillStyle = '#9bc53d';
    ctx.fillRect(x + PAPER.w / 2 + 6, slot - 18, 6, 6);
    ctx.translate(x, slot);
    ctx.rotate(gust * 0.12 * -this.dir);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-PAPER.w / 2 - 20, 0, PAPER.w + 40, len + 14);
    ctx.clip();
    // papel con el borde de abajo rasgado
    ctx.beginPath();
    ctx.moveTo(-PAPER.w / 2, 0);
    ctx.lineTo(PAPER.w / 2, 0);
    ctx.lineTo(PAPER.w / 2, len);
    for (let i = 0; i <= 16; i++) ctx.lineTo(PAPER.w / 2 - (i / 16) * PAPER.w, len + (i % 2 ? 8 : 0));
    ctx.closePath();
    ctx.fillStyle = '#fbfaf2';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(26,16,38,0.5)';
    ctx.stroke();
    // líneas del ticket (las de abajo salen primero de la impresora: se dibujan desde el final)
    const ink = '#2a2a33';
    const top = len - PAPER.h;
    const line = (str, y, size = 22, color = ink, align = 'center', maxW = PAPER.w - 26) =>
      write(ctx, str, align === 'left' ? -PAPER.w / 2 + 14 : 0, top + y, { font: 'dot', size, color, align, maxW });
    line('*** LA CENA ***', 22, 24);
    line('MESA 7 · 23:47', 44, 18, '#6b6b78');
    line(this.cfg.name.toUpperCase(), 84, 50, '#1a1a22');
    dashes(ctx, top + 114);
    line(this.cfg.tagline || '', 136, 22);
    dashes(ctx, top + 158);
    // grupos como líneas de la cuenta
    let yy = 180;
    for (const n of groupLines(this.cfg)) {
      line(`1 x ${n.name}`, yy, 20, ink, 'left');
      write(ctx, 'OK', PAPER.w / 2 - 14, top + yy, { font: 'dot', size: 20, color: n.color, align: 'right' });
      yy += 20;
    }
    dashes(ctx, top + yy + 2);
    if (this.t > BURP) {
      const k = prog(this.t, BURP, BURP + 0.12);
      ctx.globalAlpha *= k;
      line('TOTAL:', yy + 26, 24, ink, 'left');
      write(ctx, '¡BUARP!', PAPER.w / 2 - 14, top + yy + 26, { font: 'dot', size: 28, color: '#5f8f1d', align: 'right' });
    }
    ctx.restore();
    ctx.restore();
  }
}

function dashes(ctx, y) {
  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = 'rgba(42,42,51,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-PAPER.w / 2 + 12, y);
  ctx.lineTo(PAPER.w / 2 - 12, y);
  ctx.stroke();
  ctx.restore();
}

/** Grupos del personaje como líneas de la cuenta. */
const groupLines = (cfg) => groupsOf(cfg).map((g) => ({ name: g.id === 'quinta' ? 'LA QUINTA' : g.name, color: '#3d8a2a' }));

export default BadDinner;
