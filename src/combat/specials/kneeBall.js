// ESPECIAL: RÓTULA. Se la saca de un tirón, la planta en el suelo y la chuta. Sale botando
// a ras de suelo, rebota en el borde del escenario y vuelve hasta él. Golpea una sola vez, a
// la ida o a la vuelta; se esquiva saltándola.
// params: startup (hasta el chut), recovery, speed, backSpeed, bounce (altura del bote),
//         wait (pausa en el borde antes de volver)
import { STAGE } from '../../config.js';
import { specialHit } from './common.js';
import { ITEMS } from './items.js';
import { sfx } from '../../engine/audio.js';

const POP = 0.34; // momento del ¡CLAC! en que sale la rótula
const RADIUS = 20;
const BOUNCE_TIME = 0.34;
const SPOT = 52; // distancia a la que la planta

class Kneecap {
  /** `delay`: tiempo quieta antes de rodar; `drop`: altura desde la que cae al plantarla. */
  constructor(owner, sp, { x, dir, speed, delay, drop = 0, back = false, hit = false }) {
    this.owner = owner;
    this.sp = sp;
    this.dir = dir;
    this.speed = speed;
    this.x = x;
    this.drop = drop;
    this.y = -RADIUS - drop;
    this.vx = 0;
    this.t = 0;
    this.delay = delay;
    this.back = back;
    this.hit = hit;
    this.dangerous = false;
    this.dead = false;
    this.rot = 0;
  }

  update(dt, world) {
    this.t += dt;
    const o = this.owner;
    o.kneeOutT = 0.1;
    if (this.t < this.delay) {
      // plantada (o rebotando contra el borde antes de volver)
      const k = this.t / this.delay;
      const fall = this.back ? Math.sin(k * Math.PI) * 60 : this.drop * Math.max(0, 1 - k * 2.5) ** 2;
      this.y = -RADIUS - fall;
      if (this.back) this.rot += dt * 14 * this.dir;
      return;
    }
    if (!this.vx) {
      this.vx = this.dir * this.speed;
      this.dangerous = !this.hit;
      if (!this.back) {
        world.fx.ring(this.x, -RADIUS, this.sp.fx?.color2 || '#fff', 80, 0.25);
        world.fx.dust(this.x, 0, 8);
        world.camera.shake(7);
        sfx.shoot();
      }
    }
    this.x += this.vx * dt;
    this.rot += dt * 16 * this.dir;
    const phase = (this.t - this.delay) / BOUNCE_TIME;
    this.y = -RADIUS - Math.abs(Math.sin(phase * Math.PI)) * this.sp.params.bounce;
    world.fx.glow(this.x - this.dir * 18, this.y, this.sp.fx?.color || '#fff', 12, 0.2, -this.vx * 0.1, 0);

    if (!this.hit) {
      const box = { x: this.x - RADIUS, y: this.y - RADIUS, w: RADIUS * 2, h: RADIUS * 2 };
      if (world.tryHit(o, world.opponentOf(o), box, specialHit(this.sp, { dir: this.dir }))) {
        this.hit = true;
        this.dangerous = false;
        sfx.boom();
      }
    }

    if (!this.back) {
      const edge = this.dir > 0 ? STAGE.right : STAGE.left;
      if ((this.x - edge) * this.dir >= 0) {
        this.dead = true;
        world.fx.impact(edge, this.y, 1, this.sp.fx?.color || '#fff');
        sfx.land();
        // la vuelta es otra entidad: así el rival (y la IA) la ven venir de nuevo
        world.spawn(new Kneecap(o, this.sp, {
          x: edge, dir: -this.dir, speed: this.sp.params.backSpeed, delay: this.sp.params.wait, back: true, hit: this.hit,
        }));
      }
    } else if ((this.x - o.x) * this.dir >= -14 || this.x < STAGE.left - 40 || this.x > STAGE.right + 40) {
      // vuelve a su sitio
      this.dead = true;
      o.kneeOutT = 0;
      world.fx.ring(o.x, -45, this.sp.fx?.color2 || '#fff', 60, 0.25);
      world.fx.text(o.x, -190, '¡CLAC!', this.sp.fx?.color2 || '#fff', 30, 0.6);
      sfx.hit(1);
    }
  }

  draw(ctx) {
    // sombra, para calcular el salto
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(this.x, 3, 18, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    ITEMS.kneecap.draw(ctx);
    ctx.restore();
  }
}

export default {
  start(f, sp, world, a) {
    a.s.popped = false;
    a.s.kicked = false;
  },
  update(f, sp, world, dt, a) {
    const p = sp.params;
    if (!a.s.popped && a.t >= POP) {
      a.s.popped = true;
      a.s.ball = new Kneecap(f, sp, { x: f.x + f.facing * SPOT, dir: f.facing, speed: p.speed, delay: p.startup - POP, drop: 40 });
      world.spawn(a.s.ball);
      world.fx.text(f.x + f.facing * 30, -150, '¡CLAC!', sp.fx?.color2 || '#fff', 40, 0.7);
      world.fx.debris(f.x + f.facing * 20, -45, 6, '#f4ead2', 300);
      world.camera.shake(6);
      sfx.hit(2);
    }
    if (!a.s.kicked && a.t >= p.startup) a.s.kicked = true;
    return a.t >= p.startup + p.recovery;
  },
  pose(f, a, sp) {
    const kick = sp.params.startup;
    if (a.t < POP + 0.08) return 'kneeGrab';
    if (a.t < kick - 0.2) return 'kneeHop';
    return a.t < kick ? 'kneeShotWind' : 'kneeShot';
  },
  /** Si le golpean antes de chutar, la rótula vuelve a su sitio. */
  cancel(f, a) {
    if (a.s.ball && !a.s.kicked) {
      a.s.ball.dead = true;
      f.kneeOutT = 0;
    }
  },
};
