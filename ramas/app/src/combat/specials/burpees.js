// ESPECIAL: BURPEES. Se pone la gorra de sargento, pita y suelta un grito que avanza a ras
// de suelo (se salta). Al que alcanza lo deja haciendo burpees sin poder moverse.
// params: startup, recovery, speed, burpee (segundos haciendo burpees),
//         radius? (medio ancho de la onda)
import { OUTLINE, FONT, STAGE } from '../../config.js';
import { specialHit } from './common.js';
import { sfx } from '../../engine/audio.js';
import { tr } from '../../i18n/index.js';

class Shout {
  constructor(owner, sp) {
    this.owner = owner;
    this.sp = sp;
    this.dir = owner.facing;
    this.x = owner.x + this.dir * 40;
    this.y = 0;
    this.vx = this.dir * sp.params.speed;
    this.t = 0;
    this.dangerous = true;
    this.dead = false;
    this.hit = false;
  }

  update(dt, world) {
    this.t += dt;
    this.x += this.vx * dt;
    if (!this.hit) {
      const r = this.sp.params.radius ?? 28;
      const box = { x: this.x - r, y: -60, w: r * 2, h: 60 }; // bajita: se salta
      const spec = specialHit(this.sp, {
        dir: this.dir, knockback: { x: 60, y: 0 }, hitstun: 0.2, burpee: this.sp.params.burpee,
      });
      if (world.tryHit(this.owner, world.opponentOf(this.owner), box, spec)) {
        this.hit = true;
        this.dangerous = false;
        this.dead = true;
        sfx.boom();
      }
    }
    if (this.x < STAGE.left - 80 || this.x > STAGE.right + 80) this.dead = true;
  }

  draw(ctx) {
    const { color, color2 } = this.sp.fx || {};
    const grow = Math.min(1, this.t / 0.15);
    ctx.save();
    ctx.translate(this.x, -34);
    ctx.scale(this.dir * grow, grow);
    ctx.lineCap = 'round';
    // tres arcos de sonido
    for (let i = 0; i < 3; i++) {
      const rad = 34 - i * 8;
      for (const [w, c] of [[10, OUTLINE], [5, i % 2 ? color2 : color]]) {
        ctx.lineWidth = w;
        ctx.strokeStyle = c || '#fff';
        ctx.beginPath();
        ctx.arc(-i * 20, 0, rad, -1.1, 1.1);
        ctx.stroke();
      }
    }
    ctx.scale(this.dir, 1); // el texto no se voltea
    ctx.font = `30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = OUTLINE;
    ctx.fillStyle = color2 || '#fff';
    ctx.strokeText(tr('remate.especial.ya'), -this.dir * 8, -44);
    ctx.fillText(tr('remate.especial.ya'), -this.dir * 8, -44);
    ctx.restore();
  }
}

export default {
  start(f, sp, world, a) {
    a.s.called = false;
    // gorra de sargento mientras dura el especial
    const head = { ...f.cfg.head, art: { ...f.cfg.head.art, extra: [...(f.cfg.head.art?.extra || []), 'drillCap'] } };
    a.s.form = { ...f.cfg, head };
    sfx.whistle();
  },
  update(f, sp, world, dt, a) {
    const p = sp.params;
    if (!a.s.called && a.t >= p.startup) {
      a.s.called = true;
      world.spawn(new Shout(f, sp));
      world.camera.shake(8);
    }
    return a.t >= p.startup + p.recovery;
  },
  pose(f, a, sp) {
    return a.t < sp.params.startup ? 'callWind' : 'callGo';
  },
  prop(ctx, f, a, sp) {
    if (a.t >= sp.params.startup) return;
    // silbato en la mano
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = OUTLINE;
    ctx.fillStyle = '#d9dee6';
    ctx.beginPath();
    ctx.arc(8, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-4, -6, 11, 5);
    ctx.strokeRect(-4, -6, 11, 5);
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(8, 0, 2, 0, Math.PI * 2);
    ctx.fill();
  },
};
