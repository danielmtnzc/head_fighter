// REMATE DE RAYO: «El apagón». Nubes de tormenta, pasadas a toda velocidad que dejan
// relámpagos y un rayo gigante que enseña el esqueleto y deja al rival chamuscado.
import { Scene, scene, lerp, rand, prog, ramp, circle, oval, rect, sfx } from './scene.js';

const PASSES = [2.9, 3.3, 3.7, 4.05, 4.35, 4.62];
const DUR = 0.22;

class Blackout extends Scene {
  static timing = { hitAt: 5.55, winAt: 7.2 };
  static shout = '¡SE VA LA LUZ!';
  static title = '¡CALAMBRAZO!';
  static colors = ['#2b2d55', '#4a3a00'];

  act(t) {
    const { w, l, fx, dir } = this;
    const [left, right] = [this.mid - 330, this.mid + 330];
    if (this.cue('thunder', 2.2)) {
      sfx.boom();
      this.match.camera.shake(8);
    }
    if (t >= 2.4 && t < PASSES[0]) this.hold('dashCharge');
    PASSES.forEach((at, i) => {
      const a = i % 2 ? right : left;
      const b = i % 2 ? left : right;
      if (t >= at && t < at + DUR) {
        this.hold('dashGo');
        w.facing = Math.sign(b - a);
        w.x = lerp(a, b, prog(t, at, at + DUR));
        w.y = i % 2 ? -34 : 0;
        for (let n = 0; n < 2; n++) {
          fx.bolt(w.x, w.y - rand(20, 120), w.x - w.facing * rand(140, 260), w.y - rand(10, 130), n ? '#ffe45c' : '#7df9ff', 0.2);
        }
        fx.speedLines(w.facing, 2);
      }
      if (this.cue(`zap${i}`, at + DUR / 2)) this.bonk({ color: '#ffe45c', word: i % 2 ? '¡ZAS!' : '¡BZZT!', freeze: 0.05 });
    });
    // se planta en su sitio y llama al rayo
    if (t >= PASSES.at(-1) + DUR) {
      w.x = this.to.w;
      w.y = 0;
      w.facing = dir;
      this.hold(t < this.hitAt ? 'slamUp' : 'castThrow');
      if (t < this.hitAt && Math.random() < 0.5) fx.bolt(w.x + rand(-50, 50), -230, w.x + dir * 10, this.headY(w) - 60, '#7df9ff');
    }
    if (this.cue('charge', 4.95)) sfx.inhale();
    if (this.cue('strike', this.hitAt)) {
      this.blast({ color: '#ffe45c', debris: ['#ffe45c', '#7df9ff', '#ffffff'], freeze: 0.25 });
      sfx.shotgun();
    }
    if (t >= this.hitAt && t < this.hitAt + 0.9) {
      this.mode = 'hurt';
      this.fate.dx = rand(-6, 6);
      const x = this.l.x;
      fx.bolt(x + rand(-90, 90), -340, x + rand(-14, 14), -10, '#ffe45c', 0.1);
      if (this.cue('buzz1', this.hitAt + 0.3)) sfx.shoot();
      if (this.cue('buzz2', this.hitAt + 0.6)) sfx.shoot();
    }
    if (this.cue('burnt', this.hitAt + 0.9)) {
      this.fate.dx = 0;
      sfx.ko();
    }
    // chamuscado y echando humo
    if (t >= this.hitAt + 0.9) {
      this.mode = 'dazed';
      this.fate.tint = 'rgba(18,12,14,0.82)';
      if (Math.random() < 0.35) {
        fx.add({ type: 'puff', x: l.x + rand(-25, 25), y: this.headY() - 30, vx: rand(-15, 15), vy: rand(-90, -50), life: 0.9, max: 0.9, size: rand(6, 11), color: '#8d8794', alpha: 0.7, grow: 1.6 });
      }
    }
  }

  /** Cielo a oscuras con nubarrones. */
  drawSky(ctx, view) {
    const k = ramp(this.t, 2.1, 2.5) * (1 - ramp(this.t, this.winAt - 0.3, this.winAt));
    if (k <= 0) return;
    ctx.fillStyle = `rgba(5,4,18,${0.6 * k})`;
    ctx.fillRect(0, 0, view.w, view.h);
    for (let i = 0; i < 12; i++) {
      const x = ((i * view.w) / 10 + Math.sin(this.t * 1.3 + i) * 30) % (view.w + 100);
      const y = view.h * (0.1 + (i % 3) * 0.035) - (1 - k) * 160;
      circle(ctx, i % 2 ? '#464b6b' : '#363a55', x, y, 62 + (i % 4) * 9, 0);
    }
  }

  drawFront(ctx) {
    const { t, l } = this;
    const since = t - this.hitAt;
    if (since < 0 || since > 0.9) return;
    // rayo gigante
    const wd = 70 * (1 - since / 1.2);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,228,92,0.35)';
    ctx.fillRect(l.x - wd, -420, wd * 2, 420);
    ctx.restore();
    // radiografía: parpadea el esqueleto sobre la silueta
    if (Math.floor(since * 14) % 2) return;
    const hy = this.headY();
    ctx.save();
    ctx.translate(l.x + this.fate.dx, 0);
    oval(ctx, '#0c0814', 0, hy * 0.62, 62, -hy * 0.7, 0, 0);
    const bone = (x, y, w, h) => rect(ctx, '#f4f7ff', x, y, w, h, Math.min(w, h) / 2, 2);
    circle(ctx, '#f4f7ff', 0, hy, 34);
    for (const s of [-1, 1]) {
      circle(ctx, '#0c0814', s * 13, hy - 4, 9, 0);
      bone(s * 14 - 3, -24, 6, 24);
      bone(s * 26 - 14, -52, 28, 5);
    }
    circle(ctx, '#0c0814', 0, hy + 9, 4, 0);
    for (let x = -14; x <= 10; x += 6) bone(x, hy + 20, 4, 9);
    bone(-4, hy + 32, 8, -hy - 54);
    for (let i = 0; i < 3; i++) bone(-17 + i * 2, hy + 40 + i * 9, 34 - i * 4, 5);
    ctx.restore();
  }

  drawScreen(ctx, view) {
    const since = this.t - this.hitAt;
    if (since < 0 || since > 0.9 || Math.floor(since * 20) % 3) return;
    ctx.fillStyle = 'rgba(255,240,150,0.22)';
    ctx.fillRect(0, 0, view.w, view.h);
  }
}

export default scene(Blackout);