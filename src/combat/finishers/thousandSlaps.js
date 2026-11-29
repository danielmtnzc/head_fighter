// REMATE DE CHISPA: «Las cien tortas». Aparece por todos lados repartiendo, un contador
// que se dispara hasta cien y un último gancho que manda al rival a las estrellas.
import { Scene, scene, CONFETTI, rand, prog, ramp, backOut, pick, circle, star, text, sfx } from './scene.js';

const FROM = 2.7;
const TO = 5.2;
const UPPER = 5.7;

class ThousandSlaps extends Scene {
  static timing = { hitAt: UPPER, winAt: 7.2 };
  static shout = '¡TOMA, TOMA Y TOMA!';
  static title = '¡CIEN TORTAS!';
  static colors = ['#6a1f8f', '#b02668'];

  camera(t) {
    if (t >= FROM && t < UPPER) return { x: this.l.x, zoom: 1.45 };
    return null;
  }

  act(t) {
    const { w, l, fx, dir } = this;
    if (this.cue('start', 2.3)) {
      // sus copias, que pegan a la vez desde otros ángulos
      for (const [dx, dy] of [[-95, -70], [100, -10], [80, -110]]) {
        const c = this.extra({ x: l.x + dx, y: dy, facing: -Math.sign(dx), anim: 'flurryA' });
        c.off = [dx, dy];
        c.hidden = true;
      }
    }
    if (t >= 2.4 && t < FROM) this.hold('dashCharge');
    if (t >= FROM && t < TO) {
      const fast = ramp(t, FROM, TO);
      // salta de un lado a otro del rival
      const side = Math.floor(t * (5 + fast * 9)) % 2 ? 1 : -1;
      w.x = l.x + side * 82 * dir;
      w.facing = -side * dir;
      this.hold(Math.floor(t * 22) % 2 ? 'flurryA' : 'flurryB');
      this.extras.forEach((c, i) => {
        c.hidden = t < FROM + 0.5 + i * 0.55;
        c.x = l.x + c.off[0] + rand(-10, 10);
        c.anim = Math.floor(t * 20 + i) % 2 ? 'flurryA' : 'flurryB';
      });
      this.mode = 'hurt';
      this.fate.dx = rand(-9, 9);
      this.fate.rot = rand(-0.12, 0.12);
    }
    this.each('slap', FROM, TO, 0.1, (i) => {
      this.bonk({
        x: l.x + rand(-45, 45), y: this.headY() + rand(-30, 70), color: pick(CONFETTI), power: 1,
        word: i % 4 === 0 ? pick(['¡TOMA!', '¡PAF!', '¡ZAS!', '¡PIM!']) : '', freeze: 0, sound: i % 2 === 0,
      });
    });
    // toma carrerilla y suelta el gancho
    if (t >= TO && t < UPPER) {
      w.x = l.x - dir * 80;
      w.facing = dir;
      this.mode = 'dazed';
      this.fate.dx = this.fate.rot = 0;
      this.extras.forEach((c) => (c.hidden = true));
      this.hold('punchWind');
      if (Math.random() < 0.7) fx.glow(w.x - dir * 30 + rand(-30, 30), -60 + rand(-30, 30), '#ffd23f', rand(8, 16), 0.25);
    }
    if (this.cue('inhale', TO)) sfx.inhale();
    if (t >= UPPER && t < this.winAt) {
      const k = ramp(t, UPPER, UPPER + 0.3);
      w.y = -110 * Math.sin(prog(t, UPPER, UPPER + 0.8) * Math.PI);
      w.onGround = w.y > -2;
      this.hold('uppercut');
      w.x = l.x - dir * (80 - 35 * k);
    }
    if (this.cue('upper', UPPER)) {
      this.blast({ color: '#ff5d8f', freeze: 0.5 });
      sfx.shotgun();
    }
    this.launch(UPPER);
    if (this.cue('twinkle', UPPER + 1.15)) sfx.beep();
  }

  drawFront(ctx) {
    const { t, w } = this;
    if (t >= UPPER && t < UPPER + 0.5) {
      const k = prog(t, UPPER, UPPER + 0.5);
      ctx.save();
      ctx.globalAlpha = 1 - k;
      star(ctx, w.x + this.dir * 55, this.headY(w) - 20 - k * 90, 50 + k * 40, 22, 9, '#ffd23f');
      ctx.restore();
    }
    if (t >= FROM && t < TO) {
      // lluvia de guantes
      for (let i = 0; i < 5; i++) {
        const a = t * 19 + i * 1.9;
        circle(ctx, w.cfg.body.gloves, this.l.x + Math.cos(a) * (35 + i * 9), this.headY() + 30 + Math.sin(a * 1.7) * 55, 12);
      }
    }
  }

  drawScreen(ctx, view) {
    const { t } = this;
    if (t < FROM || t > TO + 0.45) return;
    const n = Math.max(1, Math.round(100 * prog(t, FROM, TO) ** 1.6));
    const s = n >= 100 ? 1.35 * backOut(prog(t, TO, TO + 0.3)) : 1 + Math.sin(t * 40) * 0.07;
    ctx.save();
    ctx.translate(view.w * 0.8, view.h * 0.28);
    ctx.scale(s, s);
    text(ctx, `x${n}`, 0, 0, 84, n >= 100 ? '#ff3d5a' : '#ffd23f', -0.12);
    text(ctx, 'TORTAS', 0, 52, 34, '#ffffff', -0.12);
    ctx.restore();
  }
}

export default scene(ThousandSlaps);
