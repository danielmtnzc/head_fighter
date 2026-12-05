// ESPECIAL: CABALLERÍA. Llama a Santi, que llega al galope por detrás; el luchador se sube de un
// salto con la bandera y cargan juntos. Golpea una sola vez y es bajo: se salta. Al impactar,
// llegar al borde o agotarse la carga, el luchador se baja y el caballo se va.
// params: startup (llamada, hasta montar), speed, duration (carga), recovery,
//         behind (distancia desde la que llega el caballo), reach (alcance del golpe)
import { STAGE, BODY, rand } from '../../config.js';
import { specialHit } from './common.js';
import { drawCavalry } from '../../characters/mounts.js';
import { sfx, tone, noise } from '../../engine/audio.js';

const SIZE = 1.05;

class Cavalry {
  constructor(owner, sp) {
    const p = sp.params;
    this.owner = owner;
    this.dir = owner.facing;
    this.x = owner.x - this.dir * p.behind;
    this.y = 0;
    this.vx = (this.dir * p.behind) / p.startup;
    this.t = 0;
    this.phase = 'come'; // come (llega) | ride (con el luchador) | leave (se va)
    this.behind = true;
    this.dangerous = false;
    this.dead = false;
    this.beat = -1;
  }

  mount() {
    this.phase = 'ride';
    this.x = this.owner.x;
    this.vx = this.owner.vx;
    this.behind = false;
    this.dangerous = true;
  }

  leave(speed) {
    this.phase = 'leave';
    this.behind = true;
    this.dangerous = false;
    this.vx = this.dir * speed;
  }

  update(dt, world) {
    this.t += dt;
    if (this.phase === 'ride') this.x = this.owner.x;
    else this.x += this.vx * dt;
    if (Math.random() < 0.5) world.fx.dust(this.x - this.dir * 60, 0, 1, -this.dir);
    // cascos
    const beat = Math.floor(this.t / 0.13);
    if (beat !== this.beat) {
      this.beat = beat;
      noise({ dur: 0.05, vol: beat % 3 === 2 ? 0.08 : 0.18, freq: 260 });
    }
    const edge = this.dir > 0 ? STAGE.right - this.x : this.x - STAGE.left;
    if (this.phase === 'leave' && edge < -190) this.dead = true;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, 0);
    ctx.scale(this.dir * SIZE, SIZE);
    drawCavalry(ctx, { step: this.t * 19, t: this.t, owner: this.phase === 'ride' ? this.owner.cfg : null });
    ctx.restore();
  }
}

/** Termina la carga: el luchador salta del caballo, que sigue su camino. */
function dismount(f, sp, a) {
  const s = a.s;
  s.phase = 'rec';
  s.t1 = a.t;
  a.keepVel = false;
  f.ridingT = 0;
  f.vx = f.facing * 90;
  f.vy = -430;
  f.onGround = false;
  s.horse.leave(sp.params.speed);
}

export default {
  start(f, sp, world, a) {
    a.s.phase = 'call';
    a.s.hit = false;
    a.s.horse = null;
    // corneta
    [392, 523, 659, 784, 659, 784].forEach((n, i) => tone({ type: 'sawtooth', f: n, dur: 0.11, vol: 0.07, delay: i * 0.1 }));
  },
  update(f, sp, world, dt, a) {
    const p = sp.params;
    const s = a.s;
    if (s.phase === 'call') {
      if (!s.horse) {
        s.horse = new Cavalry(f, sp);
        world.spawn(s.horse);
      }
      if (a.t >= p.startup) {
        s.phase = 'ride';
        s.t0 = a.t;
        a.keepVel = true;
        f.vx = f.facing * p.speed;
        s.horse.mount();
        f.ridingT = 0.1;
        world.fx.ring(f.x, f.y - 80, sp.fx?.color2 || '#fff', 120, 0.3);
        world.camera.shake(9);
        sfx.jump();
      }
    } else if (s.phase === 'ride') {
      f.ridingT = 0.1; // solo dibujo: lo pinta el caballo
      f.vx = f.facing * p.speed;
      world.fx.speedLines(f.facing, 2);
      if (!s.hit) {
        const box = { x: f.facing > 0 ? f.x : f.x - p.reach, y: -64, w: p.reach, h: 64 }; // bajo: se salta
        const opp = world.opponentOf(f);
        if (world.tryHit(f, opp, box, specialHit(sp, { knockback: { x: 680, y: -500 } }))) {
          s.hit = true;
          s.endAt = a.t + 0.1;
          for (const c of ['#d62828', '#ffc300', '#d62828']) world.fx.debris(opp.x, -80 + rand(-20, 20), 10, c, 380);
          sfx.boom();
        }
      }
      const wall = f.facing > 0 ? f.x >= STAGE.right - BODY.halfW - 1 : f.x <= STAGE.left + BODY.halfW + 1;
      if (a.t - s.t0 >= p.duration || (s.hit && a.t >= s.endAt) || (wall && a.t - s.t0 > 0.1)) dismount(f, sp, a);
    } else return a.t - s.t1 >= p.recovery;
    return false;
  },
  pose(f, a) {
    if (a.s.phase === 'call') return 'callWind';
    return f.onGround ? 'recover' : 'jumpDown';
  },
  cancel(f, a) {
    f.ridingT = 0;
    if (a.s.horse && a.s.horse.phase !== 'leave') a.s.horse.leave(640);
  },
};
