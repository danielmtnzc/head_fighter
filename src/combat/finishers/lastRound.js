// REMATE DE ESCU: «La última ronda». Llueven pollos asados, el cielo anuncia la comanda y
// el bar El Carmen entero cae encima. De postre, la cuenta.
import { Scene, scene, lerp, rand, prog, backOut, pick, circle, oval, rect, poly, text, sfx } from './scene.js';
import { FONT, OUTLINE } from '../../config.js';
import { BUILDINGS } from '../specials/skyDrop.js';

const RAIN = 2.6;
const BAR = 4.7;

function chicken(ctx, s) {
  ctx.save();
  ctx.scale(s, s);
  for (const side of [-1, 1]) {
    oval(ctx, '#b86a22', side * 20, 10, 15, 9, side * 0.7);
    rect(ctx, '#f6ead2', side * 31 - 3, 13, 6, 13, 3, 2);
  }
  oval(ctx, '#d4842c', 0, 0, 27, 20);
  oval(ctx, '#eaa94a', -7, -7, 12, 7, -0.4, 0);
  ctx.restore();
}

class LastRound extends Scene {
  static timing = { hitAt: 5.45, winAt: 7.3 };
  static shout = '¡CERVEZA EN EL CARMEN!';
  static title = '¡LA CUENTA!';
  static colors = ['#8c1236', '#a87408'];

  slowmo(t) {
    return t > BAR + 0.25 && t < this.hitAt ? 0.6 : 1;
  }

  camera(t) {
    if (t >= BAR && t < this.winAt) return { x: this.mid + this.dir * 30, zoom: 1.1 };
    return null;
  }

  act(t) {
    const { w, l, fx } = this;
    this.chickens ??= [];
    if (t >= 2.25 && t < BAR) this.hold('callWind');
    if (this.cue('order', 2.35)) {
      sfx.whistle();
      fx.text(this.mid, -255, '¡UNA RONDA DE POLLOS!', '#f6c445', 38, 2);
    }
    this.each('drop', RAIN, RAIN + 1.7, 0.1, (i) => {
      this.chickens.push({ at: this.t, x: this.to.l + (i % 3 === 2 ? rand(-200, 200) : rand(-45, 45)), spin: rand(-7, 7), s: rand(0.8, 1.35), done: false, rest: null });
    });
    for (const c of this.chickens) {
      if (c.done || t < c.at + 0.5) continue;
      c.done = true;
      const onHead = Math.abs(c.x - l.x) < 60;
      c.rest = onHead ? null : 0;
      if (onHead) this.bonk({ x: c.x, y: this.headY() - 20, color: '#eaa94a', word: pick(['¡COC!', '¡PLOF!', '', '']), freeze: 0, power: 1 });
      else {
        fx.dust(c.x, 0, 3);
        sfx.land();
      }
    }
    if (t >= BAR && t < this.winAt) this.hold('callGo');
    if (this.cue('barCall', BAR)) sfx.shoot();
    if (this.cue('bar', this.hitAt)) {
      this.blast({ y: -90, color: '#f6c445', debris: ['#b5482e', '#f1e4c8', '#f6c445', '#ffffff'], freeze: 0.55 });
      fx.dust(l.x - 140, 0, 14, -1);
      fx.dust(l.x + 140, 0, 14, 1);
      fx.ring(l.x, 0, '#f6c445', 420, 0.6, true);
    }
    if (t >= this.hitAt) this.fate.alpha = 0; // debajo del bar
    this.each('cheer', this.hitAt + 0.5, this.winAt - 0.1, 0.4, () => sfx.glass());
  }

  drawFront(ctx) {
    const { t } = this;
    for (const c of this.chickens || []) {
      if (c.done && c.rest === null) continue;
      if (t >= this.hitAt && Math.abs(c.x - this.to.l) < 150) continue;
      const k = prog(t, c.at, c.at + 0.5);
      ctx.save();
      ctx.translate(c.x, c.done ? -14 : lerp(-420, -14, k * k));
      ctx.rotate(c.done ? 0.2 : (t - c.at) * c.spin);
      chicken(ctx, c.s);
      ctx.restore();
    }
    if (t >= BAR) {
      const k = prog(t, BAR, this.hitAt);
      const since = t - this.hitAt;
      const squash = since >= 0 && since < 0.2 ? Math.sin((since / 0.2) * Math.PI) * 0.14 : 0;
      ctx.save();
      ctx.translate(this.to.l, -640 * (1 - k * k));
      ctx.scale(1.3 + squash, 1.3 - squash);
      BUILDINGS.bar.draw(ctx, 'EL CARMEN', t, since >= 0);
      ctx.restore();
      // los pies que asoman por debajo
      if (since >= 0) {
        for (const s of [-1, 1]) {
          const x = this.to.l - this.dir * 118 + s * 3;
          oval(ctx, this.l.cfg.body.shoes, x - this.dir * (8 + s * 12), -8 - Math.max(0, Math.sin(t * 13 + s)) * 7, 15, 9, 0.2 * s);
        }
      }
    }
  }

  /** El tique, que se va imprimiendo. */
  drawScreen(ctx, view) {
    const from = this.hitAt + 0.55;
    if (this.t < from || this.t >= this.winAt) return;
    const k = backOut(prog(this.t, from, from + 0.3));
    const lines = [['BAR EL CARMEN', 30], ['12 CERVEZAS', 22], ['40 POLLOS', 22], [`PAGA ${this.l.cfg.name.toUpperCase()}`, 28]];
    ctx.save();
    ctx.translate(view.w * (0.5 - this.dir * 0.28), view.h * 0.46);
    ctx.rotate(-0.1);
    ctx.scale(k, k);
    const pts = [[-105, -110], [105, -110], [105, 100]];
    for (let x = 105; x >= -105; x -= 21) pts.push([x - 10, 112], [x - 21, 100]);
    pts.pop();
    pts.push([-105, 100]);
    poly(ctx, '#fffdf2', pts, 4);
    lines.forEach(([s, size], i) => {
      if (this.t < from + 0.2 + i * 0.18) return;
      ctx.font = `${size + 4}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = i === 3 ? '#d6203f' : OUTLINE;
      ctx.fillText(s, 0, -76 + i * 46, 190);
    });
    circle(ctx, '#ff3d5a', 0, -110, 7);
    ctx.restore();
  }
}

export default scene(LastRound);
