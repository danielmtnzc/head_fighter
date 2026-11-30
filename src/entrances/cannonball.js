// ENTRADA DE JD: «Cabeza de hierro». ¡Bum! Un cañonazo fuera de plano y JD cruza la pantalla
// volando de cabeza como una bala humana; se clava de cabeza en el suelo con un ¡CLANG! metálico y
// se queda pataleando. Sale de un salto mortal, cae de pie y se da dos golpecitos en la cabeza:
// ni un rasguño. Rótulo: una placa de acero que entra de lado y se remacha tornillo a tornillo.
import { Entrance, P, lerp, rand, prog, write, badges, paintPuppet, rect, circle, tone, noise } from './base.js';

const FLY = [0.1, 0.55];
const STUCK = [0.55, 0.95];
const FLIP = [0.95, 1.2];
const TONK = 1.32;
const FROM = 380; // de dónde sale (distancia desde su sitio)
const BULLET = P({ lean: 0.05, headTilt: 0, af: [-0.3, 0.2], ab: [-0.5, 0.2], asF: 1.2, asB: 1.2, lf: [-0.1, -0.1], lb: [0.1, -0.1], sx: 0.92, sy: 1.08 });
const TUCK = P({ lean: 0.5, headY: 4, af: [1.2, 1.9], ab: [1.0, 2.0], lf: [1.6, -2.4], lb: [1.3, -2.3] });
const KNOCK = P({ lean: -0.05, headTilt: 0.18, af: [2.9, 2.3], asF: 1.15, ab: [-0.5, 1.2], lf: [0.4, -0.4], lb: [-0.4, -0.1] });

function clang(vol = 1) {
  [523, 1247, 2093, 2960].forEach((f, i) => tone({ type: 'triangle', f, f2: f * 0.98, dur: 0.55 - i * 0.08, vol: 0.14 * vol }));
  noise({ dur: 0.08, vol: 0.4 * vol, freq: 6000, type: 'highpass' });
}

class Cannonball extends Entrance {
  static fonts = ['bungee'];

  begin() {
    this.p.hidden = true;
    this.p.onGround = false;
    this.rivets = 0;
  }

  camera(t) {
    return this.focus(t < FLY[1] ? 1.35 : 1.55, -10);
  }

  /** Trayectoria de la bala humana: x, y y velocidad. */
  arc(t) {
    const k = prog(t, FLY[0], FLY[1]);
    const x0 = this.home - this.dir * FROM;
    const x = lerp(x0, this.home, k);
    const y = -100 - Math.sin(k * Math.PI) * 95 + k * k * 100;
    const vx = this.dir * FROM;
    const vy = -Math.cos(k * Math.PI) * 95 * Math.PI + 2 * k * 100;
    return { x, y, vx, vy };
  }

  act(t) {
    const { p, fx, home, dir } = this;
    if (this.cue('boom', 0.02)) {
      const sx = home - dir * (FROM + 30);
      for (let i = 0; i < 10; i++) fx.add({ type: 'puff', x: sx + rand(-20, 20), y: -100 + rand(-20, 20), vx: dir * rand(80, 260), vy: rand(-60, 20), life: 0.7, max: 0.7, size: rand(18, 32), color: '#d9d4cc', grow: 1.4, alpha: 0.85, grav: 0, drag: 2 });
      this.intro.cam.shake(14);
      noise({ dur: 0.5, vol: 0.6, freq: 380 });
      tone({ type: 'sine', f: 110, f2: 35, dur: 0.45, vol: 0.5 });
      tone({ type: 'sine', f: 1300, f2: 500, dur: 0.5, vol: 0.06, delay: 0.1 });
    }
    if (t >= FLY[0] && t < FLY[1]) {
      const a = this.arc(t);
      p.hidden = false;
      p.onGround = false;
      p.shadow = true;
      p.x = a.x;
      p.y = a.y;
      p.rot = Math.atan2(a.vy, a.vx) + Math.PI / 2;
      p.set(BULLET, { expr: 'attack', rate: 40 });
      if (Math.random() < 0.6) fx.add({ type: 'puff', x: a.x - dir * 30, y: a.y - 50, vx: -dir * 40, vy: 0, life: 0.35, max: 0.35, size: 9, color: '#e8e2da', grow: 1, alpha: 0.6, grav: 0 });
    }
    if (this.cue('hit', STUCK[0])) {
      fx.impact(home, -6, 3, '#c8ccd4');
      fx.text(home - dir * 20, -190, '¡CLANG!', '#d6dbe4', 50, 0.6, -dir * 0.12);
      fx.dust(home, 0, 16);
      for (let i = 0; i < 8; i++) fx.debris(home, 0, 1, '#4b2e83', 420);
      this.intro.cam.shake(24);
      clang();
    }
    if (t >= STUCK[0] && t < STUCK[1]) {
      // clavado de cabeza, pataleando
      p.x = home;
      p.rot = Math.PI;
      p.onGround = false;
      p.shadow = false;
      p.y = 44 * (this.cfg.body.scale || 1);
      const s = Math.sin(t * 34);
      p.set(P({ lean: 0, af: [0.6, 0.4], ab: [-0.6, 0.4], lf: [0.4 + s * 0.6, -0.4 - Math.max(0, s) * 0.8], lb: [-0.4 - s * 0.6, -0.4 - Math.max(0, -s) * 0.8] }), { expr: 'hurt', rate: 50 });
      if (Math.random() < 0.3) fx.dust(home + rand(-20, 20), 0, 1);
    }
    if (t >= FLIP[0] && t < FLIP[1]) {
      // sale de un salto mortal y cae de pie
      const k = prog(t, FLIP[0], FLIP[1]);
      p.x = home;
      p.y = 44 * (1 - k) - Math.sin(k * Math.PI) * 115;
      p.rot = Math.PI + k * Math.PI;
      p.shadow = true;
      p.set(TUCK, { expr: 'attack', rate: 30 });
      if (this.cue('pop', FLIP[0])) {
        fx.dust(home, 0, 10);
        tone({ type: 'square', f: 300, f2: 900, dur: 0.12, vol: 0.08 });
      }
    }
    if (this.cue('land', FLIP[1])) {
      p.y = 0;
      p.rot = 0;
      p.onGround = true;
      p.set('slamDown', { expr: 'win', rate: 50 });
      fx.dust(home, 0, 8);
      noise({ dur: 0.08, vol: 0.2, freq: 500 });
    }
    if (this.cue('knock', TONK - 0.06)) p.set(KNOCK, { expr: 'win', rate: 30 });
    this.each('tonk', TONK, TONK + 0.12, 0.12, () => {
      fx.text(home + dir * 50, -200, '¡TONK!', '#d6dbe4', 26, 0.35, rand(-0.2, 0.2));
      [880, 2200].forEach((f) => tone({ type: 'triangle', f, dur: 0.18, vol: 0.12 }));
    });
    if (this.cue('idle', 1.55)) p.set('idle', { expr: 'idle' });
    // remaches de la placa
    this.each('rivet', 0.98, 1.2, 0.07, (i) => {
      this.rivets = i + 1;
      tone({ type: 'triangle', f: 1800 + i * 120, dur: 0.08, vol: 0.08 });
    });
  }

  drawPuppet(ctx) {
    const t = this.t;
    if (t >= STUCK[0] && t < STUCK[1] + 0.02) {
      // la cabeza bajo el suelo: solo se ve de la superficie para arriba
      ctx.save();
      ctx.beginPath();
      ctx.rect(this.home - 300, -800, 600, 802);
      ctx.clip();
      paintPuppet(ctx, this.p);
      ctx.restore();
      // agujero
      ctx.fillStyle = '#120720';
      ctx.beginPath();
      ctx.ellipse(this.home, 2, 34, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    paintPuppet(ctx, this.p);
  }

  drawCard(ctx, view) {
    const c = this.card(0.72, 0.01);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const pw = Math.min(w, 410);
    const ph = 132;
    const slide = 1 - (1 - prog(this.t, 0.72, 0.95)) ** 3;
    const y = view.h * 0.36;
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(lerp(this.dir > 0 ? view.w + pw : -pw, x, slide), y);
    const steel = this.cached('steel', view, () => {
      const g = ctx.createLinearGradient(0, -ph / 2, 0, ph / 2);
      g.addColorStop(0, '#e6e9ef');
      g.addColorStop(0.45, '#a9b0bc');
      g.addColorStop(0.55, '#959dab');
      g.addColorStop(1, '#c5cad3');
      return g;
    });
    rect(ctx, steel, -pw / 2, -ph / 2, pw, ph, 10, 5);
    // cepillado
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const yy = -ph / 2 + 6 + i * 9;
      ctx.moveTo(-pw / 2 + 8, yy);
      ctx.lineTo(pw / 2 - 8, yy + 2);
    }
    ctx.stroke();
    rect(ctx, '#8b5cf6', -pw / 2 + 12, ph / 2 - 20, pw - 24, 8, 3, 2);
    // remaches (entran uno a uno)
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy], i) => {
      if (i >= this.rivets) return;
      circle(ctx, '#7d8593', sx * (pw / 2 - 16), sy * (ph / 2 - 16), 6, 2);
      circle(ctx, '#eef1f5', sx * (pw / 2 - 16) - 1.5, sy * (ph / 2 - 16) - 1.5, 2, 0);
    });
    // letras estampadas en relieve
    const name = this.cfg.name.toUpperCase();
    const opts = { font: 'bungee', size: 64, maxW: pw - 70 };
    write(ctx, name, -2, -18, { ...opts, color: 'rgba(255,255,255,0.75)' });
    write(ctx, name, 3, -13, { ...opts, color: 'rgba(30,30,45,0.55)' });
    write(ctx, name, 0, -16, { ...opts, color: '#6d4bd1' });
    write(ctx, this.cfg.tagline || '', 0, 30, { font: 'bungee', size: 17, color: '#3b4252', maxW: pw - 60 });
    ctx.restore();
    // chapas de identificación
    ctx.save();
    ctx.globalAlpha = c.alpha * prog(this.t, 0.95, 1.05);
    badges(ctx, this.cfg, x, y + ph / 2 + 22, {
      font: 'bungee', size: 15, align: 'center', short: true, padX: 12, h: 28, color: () => '#2b303c',
      chip: (cx, g, bx, by, bw, bh) => {
        rect(cx, '#c5cad3', bx, by, bw, bh, 8, 2);
        circle(cx, g.color, bx + 7, by + bh / 2, 3, 1);
      },
    });
    ctx.restore();
  }
}

export default Cannonball;
