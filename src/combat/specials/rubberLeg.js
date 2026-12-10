// ESPECIAL: PIERNA DE GOMA. Sus «rodillas de goma» dan para esto: la pierna delantera se estira
// como un chicle por todo el escenario y arrea una patada larguísima a ras de suelo. Llega hasta
// el borde, tensa como una goma, y vuelve de golpe (¡BOING!) hasta su cadera. Golpea una sola vez,
// a la ida o a la vuelta; se esquiva saltándola.
// params: startup (hasta el chut), recovery, speed, backSpeed, bounce (vaivén de la patada),
//         wait (pausa tensa en el borde antes de soltarla)
import { STAGE, OUTLINE } from '../../config.js';
import { specialHit } from './common.js';
import { sfx } from '../../engine/audio.js';
import { tr } from '../../i18n/index.js';

const HALF = 26; // medio lado de la caja de golpe del pie
const FOOT_Y = -34; // altura del pie
const REACH = 40; // lo que sobresale la bota del tobillo

/** Altura de la cadera sobre el suelo y distancia delante del centro, para anclar la goma. */
function hipOf(o) {
  const b = o.cfg.body;
  const s = b.scale || 1;
  return { x: o.x + o.facing * 7 * s, y: -(21 * (b.legs || 1) + 6) * s };
}

class Stretch {
  /** Pie que viaja; `back` es la vuelta (otra entidad, para que la IA la vea venir de nuevo). */
  constructor(owner, sp, { x, dir, speed, delay = 0, back = false, hit = false }) {
    this.owner = owner;
    this.sp = sp;
    this.dir = dir;
    this.speed = speed;
    this.x = x;
    this.y = FOOT_Y;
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
    o.legStretchT = 0.1;
    if (this.t < this.delay) {
      this.vx = 0; // tensa, vibrando, antes de soltarse
      return;
    }
    if (!this.vx) {
      this.vx = this.dir * this.speed;
      this.dangerous = !this.hit;
      if (!this.back) {
        world.fx.ring(this.x, FOOT_Y, this.sp.fx?.color2 || '#fff', 90, 0.25);
        world.fx.dust(this.x, 0, 6);
        world.camera.shake(9);
        sfx.shoot();
      }
    }
    this.x += this.vx * dt;
    this.y = FOOT_Y - Math.abs(Math.sin(this.t * 14)) * this.sp.params.bounce * (this.back ? 0.5 : 1);
    this.rot = this.vx ? Math.sin(this.t * 22) * 0.18 : 0;
    world.fx.glow(this.x - this.dir * 26, this.y + 4, this.sp.fx?.color || '#fff', 10, 0.18, -this.vx * 0.1, 0);

    if (!this.hit) {
      const box = { x: this.x - HALF, y: this.y - HALF, w: HALF * 2, h: HALF * 2 };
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
        world.spawn(new Stretch(o, this.sp, {
          x: edge, dir: -this.dir, speed: this.sp.params.backSpeed, delay: this.sp.params.wait, back: true, hit: this.hit,
        }));
      }
    } else if ((this.x - o.x) * this.dir >= -26 || this.x < STAGE.left - 60 || this.x > STAGE.right + 60) {
      // la goma encoge de golpe: vuelve a su sitio
      this.dead = true;
      o.legStretchT = 0;
      world.fx.ring(o.x, -45, this.sp.fx?.color2 || '#fff', 70, 0.25);
      world.fx.text(o.x, -205, tr('remate.especial.boing'), this.sp.fx?.color2 || '#fff', 34, 0.6);
      world.camera.shake(6);
      sfx.hit(1);
    }
  }

  draw(ctx) {
    const o = this.owner;
    const b = o.cfg.body;
    const hip = hipOf(o);
    const x0 = hip.x;
    const y0 = hip.y;
    const x1 = this.x - this.dir * REACH * 0.4;
    const y1 = this.y + 6;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const taut = this.t < this.delay; // tensa en el borde
    const stretch = Math.min(1, len / 560);
    const w = 14 - stretch * 6; // más fina cuanto más estirada
    const N = 26;
    const pts = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const amp = (taut ? 7 * Math.max(0, 1 - this.t / Math.max(0.01, this.delay)) : 3 + (1 - stretch) * 10) * Math.sin(u * Math.PI);
      const wob = Math.sin(u * 9 - this.t * (taut ? 60 : 26)) * amp;
      pts.push([x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + wob]);
    }
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const line = (from, to, width, color) => {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.beginPath();
      for (let i = from; i <= to; i++) ctx.lineTo(...pts[i]);
      ctx.stroke();
    };
    // contorno, luego el pantalón en el muslo, la media en el resto y su vuelta granate
    const thigh = Math.round(N * 0.14);
    line(0, N, w + 5, OUTLINE);
    line(0, thigh, w, b.shorts);
    line(thigh, N, w, b.socks || b.skin);
    ctx.lineCap = 'butt';
    const trim = b.sockTrim || b.socks || b.skin;
    for (let i = thigh + 2; i < N - 1; i += 4) line(i, i + 1, w, trim);
    ctx.lineCap = 'round';
    // rodillera, que se queda cerca de la cadera
    const [kx, ky] = pts[thigh];
    ctx.beginPath();
    ctx.arc(kx, ky, w * 0.78, 0, Math.PI * 2);
    ctx.fillStyle = b.kneeBrace || '#3a4256';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    // bota con tacos al final
    ctx.translate(this.x, this.y + 4);
    ctx.rotate(this.rot);
    ctx.scale(this.dir, 1);
    ctx.beginPath();
    ctx.ellipse(2, 2, 20, 12, 0, 0, Math.PI * 2);
    ctx.fillStyle = b.shoes;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.fillStyle = '#f4f6f8';
    for (const cx of [-8, 4, 15]) ctx.fillRect(cx - 1.5, 10, 3, 5);
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.lineTo(10, -4);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.stroke();
    ctx.restore();
  }
}

export default {
  start(f, sp, world, a) {
    a.s.kicked = false;
  },
  update(f, sp, world, dt, a) {
    const p = sp.params;
    if (!a.s.kicked && a.t >= p.startup) {
      a.s.kicked = true;
      world.spawn(new Stretch(f, sp, { x: f.x + f.facing * 44, dir: f.facing, speed: p.speed }));
      world.fx.text(f.x + f.facing * 60, -150, tr('remate.especial.boiiing'), sp.fx?.color2 || '#fff', 40, 0.7);
      world.camera.shake(8);
      sfx.hit(2);
    }
    return a.t >= p.startup + p.recovery;
  },
  pose(f, a, sp) {
    return a.t < sp.params.startup ? 'kneeShotWind' : 'kneeShot';
  },
  /** Si le golpean antes del chut, la pierna no llega a soltarse. */
  cancel() {},
};
