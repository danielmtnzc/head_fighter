// REMATE DE ZELAKING: «El rey de la nube». Calada eterna, humo que lo tiñe todo de
// colores, el rival se hincha como un globo, sale flotando y revienta. Zelaking, coronado.
import { Scene, scene, lerp, rand, prog, ramp, backOut, pick, circle, poly, text, sfx } from './scene.js';
import smoke from '../specials/smoke.js';

const DRAG = 2.35;
const BLOW = 3.7;
const FLOAT = 4.6;
const SMOKE = ['#6fd65a', '#c4f59a', '#9ee06f'];

class KingCloud extends Scene {
  static timing = { hitAt: 6.1, winAt: 7.3 };
  static shout = 'ESPERA, UNA CALADITA...';
  static title = '¡VIVA EL REY!';
  static colors = ['#2f6b1f', '#7a2a9c'];

  camera(t) {
    if (t >= DRAG && t < BLOW) return { x: this.w.x + this.dir * 20, zoom: 1.85 };
    return null;
  }

  act(t) {
    const { w, l, fx, dir } = this;
    const puff = (x, y, vx, vy, size, life = 1) =>
      fx.add({ type: 'puff', x, y, vx, vy, drag: 1.8, life, max: life, size, color: pick(SMOKE), alpha: 0.7 });
    if (t >= DRAG && t < BLOW) {
      this.hold('smokeDrag', { prop: smoke.prop });
      if (Math.random() < 0.35) puff(w.x + dir * 40, -70, rand(-15, 25), rand(-90, -50), rand(2, 5), 0.7);
    }
    this.each('drag', DRAG + 0.15, BLOW - 0.4, 0.5, () => sfx.inhale());
    if (t >= BLOW && t < FLOAT + 0.4) {
      this.hold('smokeBlow', { prop: smoke.prop });
      for (let i = 0; i < 6; i++) puff(w.x + dir * 30, -60 + rand(-8, 8), dir * rand(260, 900), rand(-130, 90), rand(9, 20), rand(0.7, 1.1));
    }
    this.each('blow', BLOW, FLOAT, 0.3, () => {
      sfx.exhale();
      this.match.camera.shake(6);
    });
    if (t >= FLOAT + 0.4 && t < this.winAt) this.hold('callGo');
    // se hincha, palidece y sube
    if (t >= BLOW + 0.25) l.paleT = t < this.hitAt ? 1 : 0;
    const k = ramp(t, FLOAT, this.hitAt);
    if (t >= FLOAT && t < this.hitAt) {
      this.mode = 'air';
      const s = 1 + ramp(t, FLOAT, this.hitAt - 0.15) * 0.75;
      this.fate.sx = s * (1 + Math.sin(t * 17) * 0.05 * k);
      this.fate.sy = s * (1 - Math.sin(t * 17) * 0.05 * k) * 0.85;
      this.fate.dy = -85 * k + Math.sin(t * 4) * 8;
      this.fate.rot = Math.sin(t * 3) * 0.5;
      this.fate.dx = Math.sin(t * 2.2) * 30;
    }
    this.each('inflate', FLOAT + 0.2, this.hitAt - 0.2, 0.3, () => sfx.jump());
    if (this.cue('pop', this.hitAt)) {
      this.blast({ y: -175, color: '#6fd65a', debris: SMOKE, freeze: 0.4 });
      for (let i = 0; i < 40; i++) puff(l.x, -165, rand(-520, 520), rand(-400, 300), rand(10, 24), rand(0.8, 1.3));
      fx.text(l.x, -215, '¡PLOP!', '#ffffff', 70, 1.2);
      sfx.shotgun();
    }
    if (t >= this.hitAt) {
      this.fate.alpha = 0;
      this.twinkle ??= { x: l.x, y: -210, at: this.hitAt + 0.3 };
    }
  }

  /** Cielo psicodélico. */
  drawSky(ctx, view) {
    const k = ramp(this.t, BLOW, FLOAT) * (1 - ramp(this.t, this.winAt - 0.3, this.winAt));
    if (k <= 0) return;
    ctx.save();
    ctx.globalAlpha = k * 0.8;
    const R = Math.hypot(view.w, view.h) * 0.6;
    for (let i = 11; i >= 0; i--) {
      const r = ((i / 12 + this.t * 0.35) % 1) * R;
      ctx.fillStyle = `hsl(${(i * 47 + this.t * 130) % 360} 75% 48%)`;
      ctx.beginPath();
      for (let j = 0; j <= 40; j++) {
        const a = (j / 40) * Math.PI * 2;
        const rr = r * (1 + Math.sin(a * 6 + this.t * 4 + i) * 0.12);
        ctx.lineTo(view.w / 2 + Math.cos(a) * rr, view.h / 2 + Math.sin(a) * rr);
      }
      ctx.fill();
    }
    ctx.restore();
  }

  drawBack(ctx) {
    // trono de nubes bajo el rey
    const k = ramp(this.t, this.winAt - 0.5, this.winAt);
    if (k <= 0) return;
    ctx.save();
    ctx.globalAlpha = k;
    for (let i = -4; i <= 4; i++) circle(ctx, i % 2 ? '#c4f59a' : '#9ee06f', this.w.x + i * 30, -6 + Math.sin(this.t * 4 + i) * 5, 34 - Math.abs(i) * 3);
    ctx.restore();
  }

  drawFront(ctx) {
    const { t, w } = this;
    const from = this.hitAt + 0.35;
    if (t < from) return;
    // la corona baja sobre su cabeza
    const k = prog(t, from, this.winAt);
    const hop = t >= this.winAt ? -Math.abs(Math.sin(w.animT * 6.5)) * 22 : 0;
    const top = this.headY(w) - 44 * (w.cfg.head.size || 1) * (w.cfg.body.scale || 1);
    ctx.save();
    ctx.translate(w.x + this.dir * 3, lerp(-420, top, backOut(k)) + hop * k);
    ctx.rotate(Math.sin(t * 5) * 0.07);
    poly(ctx, '#ffd23f', [[-34, 0], [-40, -38], [-18, -18], [0, -46], [18, -18], [40, -38], [34, 0]], 4);
    for (const [x, y, c] of [[-40, -38, '#ff3d5a'], [0, -46, '#7df9ff'], [40, -38, '#ff3d5a'], [0, -10, '#2fbf71']]) circle(ctx, c, x, y, 6, 2.5);
    ctx.restore();
    if (t < this.winAt) text(ctx, '♛', w.x - this.dir * 90, -190, 40, '#ffd23f', Math.sin(t * 8) * 0.3);
  }
}

export default scene(KingCloud);
