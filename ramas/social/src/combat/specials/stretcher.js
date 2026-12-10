// ESPECIAL: CAMILLA. Señala y ordena; dos bichitos entran corriendo por detrás empujando una
// camilla con sirena que atropella al rival. Golpea una sola vez y es baja: se salta.
// params: startup, recovery, speed, behind (distancia inicial por detrás)
import { OUTLINE, STAGE } from '../../config.js';
import { specialHit } from './common.js';
import { drawBicho } from '../../characters/bichos.js';
import { sfx, tone } from '../../engine/audio.js';

/** Camilla con sus dos bichitos, mirando a +x, con las ruedas en y = 0. */
function drawStretcher(ctx, t) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  drawBicho(ctx, { x: -86, s: 0.9, step: t * 22, arm: 'front', expr: 'attack' });
  const box = (fill, x, y, w, h, r) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
  };
  // armazón en tijera y ruedas
  for (const [w, c] of [[8, OUTLINE], [3.5, '#c9d2de']]) {
    ctx.lineWidth = w;
    ctx.strokeStyle = c;
    ctx.beginPath();
    ctx.moveTo(-36, -32);
    ctx.lineTo(34, -9);
    ctx.moveTo(36, -32);
    ctx.lineTo(-34, -9);
    ctx.stroke();
  }
  for (const x of [-34, 34]) {
    ctx.save();
    ctx.translate(x, -8);
    ctx.rotate(t * 26);
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#2b2f3a';
    ctx.fill();
    ctx.fillStyle = '#c9d2de';
    ctx.fillRect(-5, -1.5, 10, 3);
    ctx.restore();
  }
  box('#ffffff', -42, -50, 22, 12, 5); // almohada
  box('#ffffff', -46, -42, 94, 9, 4);
  box('#e5484d', -46, -35, 94, 7, 3);
  // sirena
  const on = Math.floor(t * 9) % 2 === 0;
  box('#c9d2de', 42, -58, 4, 18, 1);
  box(on ? '#ff3d5a' : '#3a86ff', 35, -69, 18, 13, 6);
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = on ? '#ff3d5a' : '#3a86ff';
  ctx.beginPath();
  ctx.arc(44, -63, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  drawBicho(ctx, { x: 84, s: 0.9, step: t * 22 + 1.6, expr: 'attack' });
  ctx.restore();
}

class Stretcher {
  constructor(owner, sp) {
    const p = sp.params;
    this.owner = owner;
    this.sp = sp;
    this.dir = owner.facing;
    this.x = owner.x - this.dir * p.behind;
    this.y = 0;
    this.vx = this.dir * p.speed;
    this.t = 0;
    this.beat = -1;
    this.dangerous = true;
    this.dead = false;
    this.hit = false;
  }

  update(dt, world) {
    this.t += dt;
    this.x += this.vx * dt;
    if (Math.random() < 0.4) world.fx.dust(this.x - this.dir * 80, 0, 1, -this.dir);
    // sirena: ni-no, ni-no
    const beat = Math.floor(this.t / 0.22);
    if (beat !== this.beat) {
      this.beat = beat;
      tone({ type: 'square', f: beat % 2 ? 660 : 880, dur: 0.18, vol: 0.05 });
    }
    if (!this.hit) {
      const box = { x: this.x - 40, y: -60, w: 80, h: 60 }; // bajita: se salta
      const spec = specialHit(this.sp, { dir: this.dir, knockback: { x: 600, y: -520 } });
      if (world.tryHit(this.owner, world.opponentOf(this.owner), box, spec)) {
        this.hit = true;
        this.dangerous = false;
        sfx.boom();
      }
    }
    const edge = this.dir > 0 ? STAGE.right - this.x : this.x - STAGE.left;
    if (edge < -170) this.dead = true;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, 0);
    ctx.scale(this.dir * 1.12, 1.12);
    drawStretcher(ctx, this.t);
    ctx.restore();
  }
}

export default {
  start(f, sp, world, a) {
    a.s.called = false;
  },
  update(f, sp, world, dt, a) {
    const p = sp.params;
    if (!a.s.called && a.t >= p.startup) {
      a.s.called = true;
      world.spawn(new Stretcher(f, sp));
      world.camera.shake(8);
    }
    return a.t >= p.startup + p.recovery;
  },
  pose(f, a, sp) {
    return a.t < sp.params.startup ? 'callWind' : 'callGo';
  },
};
