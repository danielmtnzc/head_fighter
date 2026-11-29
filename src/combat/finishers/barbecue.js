// REMATE DE BRASAS: «La barbacoa». El rival acaba sobre una parrilla gigante, le caen
// bolas de fuego, un bolazo enorme lo deja hecho carbón y se sirve «al punto».
import { Scene, scene, lerp, rand, ease, prog, ramp, backOut, circle, rect, oval, text, sfx } from './scene.js';

const BALLS = [3.2, 3.65, 4.1, 4.5];
const FLIGHT = 0.28;
const BIG = 5.0;

function fireball(ctx, x, y, r, dir, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.beginPath();
  ctx.moveTo(r * 0.4, -r);
  ctx.quadraticCurveTo(-r * 2.4, -r * 0.5, -r * (2.8 + Math.sin(t * 40) * 0.4), 0);
  ctx.quadraticCurveTo(-r * 2.4, r * 0.5, r * 0.4, r);
  ctx.fillStyle = '#ff5a1f';
  ctx.fill();
  circle(ctx, '#ff8a1a', 0, 0, r);
  circle(ctx, '#ffd23f', r * 0.1, 0, r * 0.68, 0);
  circle(ctx, '#fff6c2', r * 0.2, 0, r * 0.32, 0);
  ctx.restore();
}

function flames(ctx, x, width, height, t, colors = ['#ff3d1a', '#ff8a1a', '#ffd23f']) {
  colors.forEach((c, j) => {
    const n = 9 - j * 2;
    const w = width * (1 - j * 0.18);
    ctx.beginPath();
    ctx.moveTo(x - w / 2, 0);
    for (let i = 0; i < n; i++) {
      const x0 = x - w / 2 + (i * w) / n;
      const h = height * (1 - j * 0.28) * (0.6 + 0.4 * Math.abs(Math.sin(t * 11 + i * 2.3 + j)));
      ctx.quadraticCurveTo(x0 + w / n / 4, -h * 0.4, x0 + w / n / 2, -h);
      ctx.quadraticCurveTo(x0 + (w / n) * 0.8, -h * 0.4, x0 + w / n, -h * 0.12);
    }
    ctx.lineTo(x + w / 2, 0);
    ctx.fillStyle = c;
    ctx.fill();
  });
}

class Barbecue extends Scene {
  static timing = { hitAt: 5.75, winAt: 7.2 };
  static shout = '¡HOY HAY BARBACOA!';
  static title = '¡AL PUNTO!';
  static colors = ['#8c2410', '#c24a08'];

  slowmo(t) {
    return t > BIG + 0.1 && t < this.hitAt ? 0.55 : 1;
  }

  camera(t) {
    if (t >= BIG && t < this.hitAt) return { x: lerp(this.w.x, this.l.x, ramp(t, BIG, this.hitAt)), zoom: 1.4 };
    return null;
  }

  act(t) {
    const { w, l, fx, dir } = this;
    if (this.cue('grill', 2.3)) {
      sfx.boom();
      this.match.camera.shake(10);
    }
    // la parrilla lo levanta
    const up = backOut(prog(t, 2.3, 2.8));
    if (t >= 2.3) this.fate.dy = -72 * up;
    if (t >= 2.6 && t < this.winAt && Math.random() < 0.4) {
      fx.glow(this.to.l + rand(-110, 110), -60, Math.random() < 0.5 ? '#ff8a1a' : '#ffd23f', rand(5, 10), 0.7, rand(-20, 20), rand(-190, -80));
    }
    BALLS.forEach((at, i) => {
      if (this.cue(`throw${i}`, at)) sfx.shoot();
      if (t >= at - 0.2 && t < at + 0.15) this.hold(t < at ? 'castWind' : 'castThrow');
      if (this.cue(`hit${i}`, at + FLIGHT)) {
        this.bonk({ y: this.headY() - 50, color: '#ff8a1a', word: ['¡CHSSS!', '¡FUEGO!', '¡TOSTA!', '¡ARDE!'][i] });
        this.fate.tint = `rgba(190,70,15,${0.15 + i * 0.1})`;
        sfx.splash();
      }
    });
    if (t >= BALLS.at(-1) + 0.3 && t < BIG) this.hold('slamUp');
    if (this.cue('charge', 4.72)) sfx.inhale();
    if (t >= BIG && t < this.winAt) this.hold('castThrow');
    if (this.cue('big', BIG)) {
      sfx.shoot();
      fx.flash('#ff8a1a', 0.6);
    }
    if (this.cue('boom', this.hitAt)) {
      this.blast({ color: '#ff8a1a', debris: ['#ff3d1a', '#ff8a1a', '#ffd23f', '#2a2126'], freeze: 0.4 });
      this.fate.tint = 'rgba(22,12,10,0.86)';
    }
    if (t >= this.hitAt) {
      this.mode = 'dazed';
      if (Math.random() < 0.3) {
        fx.add({ type: 'puff', x: l.x + rand(-40, 40), y: this.headY() - 90, vx: rand(-20, 20), vy: rand(-90, -40), life: 0.9, max: 0.9, size: rand(7, 12), color: '#6f6872', alpha: 0.65, grow: 1.8 });
      }
    }
    if (t >= this.hitAt && t < this.winAt) {
      w.facing = dir;
      this.hold('callGo');
    }
  }

  drawBack(ctx) {
    const { t } = this;
    if (t < 2.3) return;
    // columna de fuego tras el bolazo
    const boom = t - this.hitAt;
    if (boom >= 0) flames(ctx, this.to.l, 280, 300 * Math.max(0.2, 1 - boom * 0.55), t);
  }

  drawFront(ctx) {
    const { t, w, l, dir } = this;
    if (t >= 2.3) {
      const y = (1 - backOut(prog(t, 2.3, 2.8))) * 150;
      ctx.save();
      ctx.translate(this.to.l, y);
      // patas, cuba con brasas, llamas y rejilla
      for (const s of [-1, 1]) rect(ctx, '#2b2630', s * 90 - 7, -40, 14, 40, 4);
      flames(ctx, 0, 220, 62 + (t > BIG ? 25 : 0), t);
      ctx.translate(0, -68);
      for (let x = -112; x <= 112; x += 22) rect(ctx, '#c8ced8', x - 2.5, -8, 5, 18, 2, 2);
      rect(ctx, '#8b929e', -122, -6, 244, 9, 4, 2.5);
      rect(ctx, '#b3261e', -122, 10, 244, 36, 16, 4);
      for (let i = 0; i < 7; i++) circle(ctx, (Math.floor(t * 8) + i) % 2 ? '#ffd23f' : '#ff7a1a', -90 + i * 30, 27, 6, 2);
      ctx.restore();
    }
    const hy = this.headY() - 40;
    const x0 = w.x + dir * 60;
    BALLS.forEach((at, i) => {
      const k = (t - at) / FLIGHT;
      if (k >= 0 && k < 1) fireball(ctx, lerp(x0, l.x, k), lerp(-75, hy, k) - Math.sin(k * Math.PI) * (30 + i * 15), 20, dir, t);
    });
    if (t >= BALLS.at(-1) + 0.3 && t < BIG) {
      const s = ramp(t, BALLS.at(-1) + 0.3, BIG);
      fireball(ctx, w.x, this.headY(w) - 70, 15 + 40 * s, dir, t);
    }
    if (t >= BIG && t < this.hitAt) {
      const k = prog(t, BIG, this.hitAt);
      fireball(ctx, lerp(w.x, l.x, ease(k)), lerp(this.headY(w) - 70, hy, k), lerp(55, 85, k), dir, t);
    }
    // el veredicto del cocinero
    if (t >= this.hitAt + 0.7 && t < this.winAt) {
      ctx.save();
      ctx.translate(l.x, this.headY() - 125);
      const s = backOut(prog(t, this.hitAt + 0.7, this.hitAt + 1));
      ctx.scale(s, s);
      oval(ctx, '#ffffff', 0, 0, 80, 30);
      text(ctx, 'BIEN HECHO', 0, 2, 28, '#ff5a1f', 0, 140);
      ctx.restore();
    }
  }
}

export default scene(Barbecue);
