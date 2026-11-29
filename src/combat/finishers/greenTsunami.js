// REMATE DE MINIMOCHO: «El tsunami verde». Se le revuelve la tripa, se hincha, suelta un
// chorro descomunal que se convierte en una ola y al bajar deja al rival hecho un asco.
import { Scene, scene, OUTLINE, rand, prog, ramp, circle, oval, sfx } from './scene.js';

const SICK = 2.4;
const SPEW = 3.7;
const WAVE = 4.4;
const DOWN = 6.1;
const GREEN = '#9bc53d';

class GreenTsunami extends Scene {
  static timing = { hitAt: 5.0, winAt: 7.3 };
  static shout = 'UY... QUE ME VIENE...';
  static title = '¡QUÉ ASCO!';
  static colors = ['#4a6a1a', '#2f5a14'];

  camera(t) {
    if (t >= SICK - 0.2 && t < SPEW) return { x: this.w.x, zoom: 1.75 };
    return null;
  }

  act(t) {
    const { w, l, fx, dir } = this;
    const sp = w.cfg.special.params;
    if (t >= SICK && t < SPEW) {
      const form = { ...w.cfg, head: { ...w.cfg.head, size: (w.cfg.head.size || 1) * (1 + ramp(t, SICK, SPEW) * 0.45), art: { ...w.cfg.head.art, skin: sp.sickSkin } } };
      this.hold('sickWind', { form });
      w.x = this.to.w + Math.sin(t * 55) * 5 * prog(t, SICK, SPEW);
    }
    this.each('gurgle', SICK, SPEW - 0.3, 0.4, (i) => {
      sfx.splash();
      fx.text(w.x + (i % 2 ? 95 : -95), -105 - i * 6, i % 2 ? '¡GLUB!' : '¡BRRR!', GREEN, 36);
    });
    if (t >= SPEW && t < DOWN) {
      w.x = this.to.w;
      this.hold('sickGo');
      const force = 1 - ramp(t, DOWN - 0.6, DOWN);
      for (let i = 0; i < 10 * force; i++) {
        fx.add({
          type: 'drop', x: w.x + dir * 22, y: -55 + rand(-14, 14), vx: dir * rand(420, 900), vy: rand(-290, 40),
          life: rand(0.35, 0.55), max: 0.55, size: rand(7, 17), color: i % 3 ? GREEN : '#d6e86a', grav: 700,
        });
      }
    }
    if (this.cue('spew', SPEW)) {
      sfx.splash();
      sfx.boom();
      this.match.camera.shake(14);
    }
    this.each('slosh', SPEW + 0.3, DOWN, 0.35, () => {
      sfx.splash();
      this.match.camera.shake(8);
    });
    if (this.cue('wave', this.hitAt)) {
      this.blast({ color: GREEN, debris: [GREEN, '#d6e86a', '#6f8f22'], crack: false, freeze: 0.2 });
    }
    // se lo lleva la corriente
    const tide = this.level();
    if (t >= this.hitAt && t < this.winAt) {
      this.mode = 'air';
      this.fate.dy = -Math.max(0, tide - 55) * 0.85 + Math.sin(t * 8) * 8;
      this.fate.rot = tide > 70 ? (t - this.hitAt) * 3.4 * dir : 0;
      this.fate.tint = 'rgba(120,175,30,0.55)';
    }
    if (t >= DOWN + 0.5) {
      this.mode = 'ko';
      this.fate.dy = this.fate.rot = 0;
      if (Math.random() < 0.2) fx.add({ type: 'drop', x: l.x + rand(-40, 40), y: rand(-80, -20), vx: 0, vy: 0, life: 0.4, max: 0.4, size: rand(4, 8), color: GREEN, grav: 500 });
    }
    if (t >= DOWN && t < this.winAt) this.hold('lose');
  }

  /** Altura de la inundación en cada momento. */
  level() {
    const t = this.t;
    return 175 * ramp(t, WAVE, this.hitAt + 0.35) * (1 - ramp(t, DOWN - 0.2, DOWN + 0.6));
  }

  drawBack(ctx) {
    // charco que queda
    const k = ramp(this.t, SPEW + 0.2, DOWN);
    if (k > 0) oval(ctx, '#6f9226', this.to.l, 4, 240 * k, 22 * k);
  }

  drawFront(ctx) {
    const { t, dir } = this;
    const h = this.level();
    if (h > 3) {
      const x0 = this.mid - 900;
      for (const [off, c, a] of [[0, GREEN, 0.78], [38, '#6f9226', 0.7]]) {
        const y = (x) => -(h - off) - Math.sin(x * 0.028 * dir - t * 9 + off) * 15;
        if (h <= off) continue;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.moveTo(x0, 200);
        for (let x = x0; x <= x0 + 1800; x += 24) ctx.lineTo(x, y(x));
        ctx.lineTo(x0 + 1800, 200);
        ctx.fillStyle = c;
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = OUTLINE;
        ctx.stroke();
        ctx.restore();
      }
      // tropezones
      for (let i = 0; i < 16; i++) {
        const x = this.mid + ((((i * 97 + t * 260 * dir) % 800) + 800) % 800) - 400;
        const y = -((i * 37) % Math.max(1, h - 12)) + Math.sin(t * 6 + i) * 6;
        circle(ctx, ['#e08a2c', '#d6e86a', '#c1452d'][i % 3], x, Math.min(y, -4), 5 + (i % 3) * 3, 2);
      }
    }
  }

  drawScreen(ctx, view) {
    // salpicones en la cámara que van chorreando
    const since = this.t - this.hitAt;
    if (since < 0) return;
    const a = 1 - ramp(this.t, this.winAt - 0.3, this.winAt + 0.5);
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a * 0.9;
    [[0.1, 0.25, 46], [0.88, 0.3, 62], [0.72, 0.7, 34], [0.2, 0.75, 52], [0.5, 0.16, 28]].forEach(([px, py, r], i) => {
      const x = view.w * px;
      const y = view.h * py + since * 12;
      const s = ramp(since, i * 0.08, i * 0.08 + 0.15);
      if (!s) return;
      ctx.fillStyle = GREEN;
      ctx.fillRect(x - r * 0.18, y, r * 0.36, since * 22 * s);
      circle(ctx, GREEN, x, y, r * s, 0);
      circle(ctx, GREEN, x, y + since * 22 * s, r * 0.18 * s, 0);
      for (let j = 0; j < 5; j++) circle(ctx, GREEN, x + Math.cos(j * 1.3) * r * 1.35, y + Math.sin(j * 1.3) * r * 1.2, r * 0.22 * s, 0);
      circle(ctx, '#d6e86a', x - r * 0.3, y - r * 0.3, r * 0.25 * s, 0);
    });
    ctx.restore();
  }
}

export default scene(GreenTsunami);
