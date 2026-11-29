// REMATE DE MOGAILES: «Los primos al completo». Llegan en estampida, se monta la nube de
// pelea de tebeo, mantean al rival y en el tercer vuelo se pierde en el cielo.
import { Scene, scene, CONFETTI, lerp, rand, prog, pick, circle, star, text, sfx } from './scene.js';

const CHARGE = 2.7;
const CLOUD = 3.5;
const TOSS = 5.0;
const HOP = 0.55;

class FamilyBrawl extends Scene {
  static timing = { hitAt: TOSS + HOP * 2, winAt: 7.4 };
  static shout = '¡PRIMOS, VENID!';
  static title = '¡FAMILIA!';
  static colors = ['#1f3f9c', '#a8740a'];

  camera(t) {
    if (t >= CLOUD && t < TOSS) return { x: this.l.x, zoom: 1.4 };
    return null;
  }

  act(t) {
    const { w, l, fx, dir } = this;
    const crew = w.cfg.special.params.crew;
    if (t >= 2.25 && t < CHARGE) this.hold('callWind');
    if (this.cue('whistle', 2.35)) {
      sfx.whistle();
      // dos tandas, una por cada lado
      for (let i = 0; i < crew.length * 2; i++) {
        const side = i % 2 ? 1 : -1;
        const f = this.extra({ mod: crew[i % crew.length], x: this.mid + side * (620 + Math.floor(i / 2) * 55), facing: -side, anim: 'headRun' });
        f.side0 = side;
        f.i = i;
      }
    }
    if (t >= CHARGE && t < this.winAt) this.hold('callGo');
    for (const f of this.extras) {
      const side = f.side0;
      f.behind = t >= TOSS; // en el corro quedan detrás de Mogailes
      if (t < CLOUD) {
        const goal = this.to.l + side * 30;
        const k = prog(t, CHARGE - 0.25 + f.i * 0.025, CLOUD + 0.1);
        f.x = lerp(this.mid + side * (620 + Math.floor(f.i / 2) * 55), goal, k);
        f.walkPhase += 0.45;
      } else if (t < TOSS) {
        // dentro de la nube asoman de vez en cuando
        f.hidden = f.i > 5;
        const a = t * 7 + f.i * 1.1;
        f.x = this.to.l + Math.cos(a) * 85;
        f.y = -35 + Math.sin(a * 1.4) * 45;
        f.facing = -Math.sign(Math.cos(a)) || 1;
        f.anim = Math.floor(a * 2) % 2 ? 'flurryA' : 'kickHit';
      } else {
        // corro para mantearlo
        f.hidden = false;
        const slot = f.i < 8 ? (f.i % 2 ? 1 : -1) * (34 + Math.floor(f.i / 2) * 36) : side * (190 + (f.i - 8) * 30);
        f.x = this.to.l + slot;
        f.y = 0;
        f.facing = -Math.sign(slot);
        const up = (t - TOSS) % HOP < HOP * 0.35;
        f.anim = t >= this.hitAt ? 'win' : up ? 'slamUp' : 'callWind';
        f.expr = t >= this.hitAt ? 'win' : 'attack';
        if (t >= this.winAt) {
          // foto de familia: a los lados y en pequeño, sin taparle
          f.x = w.x + side * (105 + Math.floor(f.i / 2) * 42);
          f.facing = -side;
          f.scale = 0.85;
        }
      }
      f.onGround = f.y >= 0;
    }
    if (this.cue('crash', CLOUD)) this.blast({ y: -70, color: '#3d6bff', crack: false, freeze: 0.15 });
    if (t >= CLOUD && t < TOSS) this.fate.alpha = 0;
    this.each('punch', CLOUD, TOSS - 0.1, 0.13, (i) => {
      this.bonk({
        x: this.to.l + rand(-100, 100), y: rand(-160, -20), color: pick(CONFETTI), freeze: 0,
        word: i % 2 === 0 ? pick(['¡PUM!', '¡TOMA!', '¡AY!', '¡PLAF!', '¡CATAPUM!']) : '', sound: true,
      });
    });
    if (t >= TOSS && t < this.hitAt) {
      this.fate.alpha = 1;
      this.mode = 'air';
      const k = ((t - TOSS) % HOP) / HOP;
      this.fate.dy = -60 - Math.sin(k * Math.PI) * (t < TOSS + HOP ? 105 : 160);
      this.fate.rot = (t - TOSS) * 11 * dir;
    }
    this.each('hop', TOSS, TOSS + HOP, HOP, (i) => {
      sfx.jump();
      fx.text(l.x, -250 + i * 20, i ? '¡ALEEE...!' : '¡UNO!','#ffd23f', 48);
    });
    if (this.cue('throw', this.hitAt)) {
      this.blast({ y: -120, freeze: 0.3 });
      sfx.shoot();
    }
    this.launch(this.hitAt, { dur: 0.95 });
    if (this.cue('twinkle', this.hitAt + 0.95)) sfx.beep();
  }

  drawFront(ctx) {
    const { t } = this;
    if (t < CLOUD || t >= TOSS) return;
    const grow = Math.min(1, (t - CLOUD) * 6);
    ctx.save();
    ctx.translate(this.to.l, -75);
    ctx.scale(grow, grow);
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * Math.PI * 2 + t * 4;
      circle(ctx, '#e9e2d6', Math.cos(a) * 82, Math.sin(a) * 52, 40 + Math.sin(t * 17 + i * 3) * 9);
    }
    circle(ctx, '#e9e2d6', 0, 0, 92, 0);
    // manos, zapatillas y estrellas que asoman
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + Math.floor(t * 9) * 0.8;
      const r = 90 + (i % 2) * 32;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r * 0.65;
      if (i % 3 === 0) star(ctx, x, y, 22, 9, 5, '#ffd23f', t * 5);
      else circle(ctx, i % 3 === 1 ? '#f2c3a2' : '#e9edf2', x, y, 14);
    }
    text(ctx, '¡#@*!', Math.sin(t * 23) * 12, Math.cos(t * 19) * 8, 40, '#ff3d5a', Math.sin(t * 9) * 0.2);
    ctx.restore();
  }
}

export default scene(FamilyBrawl);
