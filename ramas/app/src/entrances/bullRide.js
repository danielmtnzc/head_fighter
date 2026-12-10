// ENTRADA DE ROMY: «El toro». Sale un toro revolucionado dando saltos con Romy encima, primero
// agarrado como puede y luego tumbado sobre el lomo; el toro cocea, Romy sale volando, da una
// voltereta y cae de pie en su sitio mientras el toro se marcha. Rótulo de cartel de toros.
import { Entrance, OUTLINE, P, lerp, prog, ramp, write, badges, rect, sfx, tone, noise } from './base.js';
import { drawBull } from '../characters/mounts.js';
import { tr, pj } from '../i18n/index.js';

const IN = [0, 0.7]; // llega el toro
const LIE = 0.82; // se queda tumbado encima
const KICK = 1.5;
const LAND = 2.0;
const SIZE = 1.15;
const BACK = 84; // altura del lomo

const RIDE = P({ lean: -0.15, headTilt: -0.1, af: [1.0, 0.5], asF: 1.5, ab: [-2.5, -0.4], asB: 2.2, lf: [1.15, -1.5], lb: [0.8, -1.4] });
const LYING = P({ rot: -1.45, lean: 0, headTilt: 0.35, af: [0.5, 0.4], ab: [-2.4, -0.4], asB: 1.8, lf: [0.9, -0.9], lb: [0.4, -0.3] });

class BullRide extends Entrance {
  static fonts = ['rye'];

  begin() {
    const p = this.p;
    p.hidden = false;
    p.shadow = false;
    p.onGround = false;
    p.set(RIDE, { expr: 'hurt', rate: 22 });
    Object.assign(p.pose, RIDE);
    this.bull = { x: this.home - this.dir * 380, y: 0, tilt: 0, facing: this.dir, step: 0 };
    this.place();
    tone({ type: 'sawtooth', f: 140, f2: 80, dur: 0.5, vol: 0.14 }); // mugido
  }

  camera(t) {
    return { x: this.home + this.dir * 75, zoom: t < LAND ? 1.3 : 1.45, y: t < LAND ? 22 : 0, speed: 6 };
  }

  /** Coloca a Romy sobre el lomo, siguiendo los saltos y el cabeceo del toro. */
  place() {
    const { p, bull } = this;
    const lying = this.t >= LIE;
    const pivot = 45 * SIZE;
    const up = BACK * SIZE - pivot;
    const sx = bull.x + Math.sin(bull.tilt) * up * bull.facing;
    const sy = bull.y - pivot - Math.cos(bull.tilt) * up;
    // la cadera queda a unas 55 unidades por encima de los pies de la marioneta
    p.x = sx - bull.facing * (lying ? 4 : 14);
    p.y = sy + (lying ? 42 : 52);
    p.rot = bull.tilt * bull.facing * (lying ? 0.4 : 0.8);
  }

  act(t, dt) {
    const { p, bull, fx, home, dir } = this;
    bull.step += dt * 18;
    // las órdenes van antes del movimiento, que usa lo que guardan
    if (this.cue('lie', LIE)) {
      p.set(LYING, { expr: 'win', rate: 20 });
      sfx.jump();
    }
    if (this.cue('kick', KICK)) {
      this.from = { x: p.x, y: p.y, rot: p.rot };
      this.bullFrom = bull.x;
      bull.tilt = 0.4;
      p.set('jumpUp', { expr: 'attack', rate: 26 });
      tone({ type: 'sawtooth', f: 180, f2: 90, dur: 0.45, vol: 0.14 });
      fx.impact(p.x, p.y - 40, 2, '#ffc400');
      sfx.hit(3);
      this.intro.cam.shake(13);
    }
    if (t < KICK) {
      const arrive = ramp(t, IN[0], IN[1]);
      const sway = Math.sin(t * 8.5) * 34 * arrive;
      bull.x = lerp(home - dir * 380, home + dir * 20, arrive) + sway;
      bull.y = -Math.abs(Math.sin(t * 10)) * 42;
      bull.tilt = Math.sin(t * 10 + 0.8) * 0.28;
      this.place();
    } else if (t < LAND) {
      // coz: Romy vuela hasta su sitio dando una voltereta
      const k = prog(t, KICK, LAND);
      p.x = lerp(this.from.x, home, k);
      p.y = lerp(this.from.y, 0, k) - Math.sin(k * Math.PI) * 90;
      p.rot = lerp(this.from.rot, dir * Math.PI * 2, k);
    }
    if (t >= KICK) {
      const out = prog(t, KICK + 0.05, 2.4);
      bull.facing = -dir;
      bull.x = this.bullFrom - dir * out * 560;
      bull.y = -Math.abs(Math.sin(t * 14)) * 20 * (1 - out);
      bull.tilt = Math.sin(t * 14) * 0.14;
    }
    this.each('hop', 0.3, KICK - 0.1, 0.31, (i) => {
      noise({ dur: 0.09, vol: 0.3, freq: 220 });
      this.intro.cam.shake(6);
      fx.dust(bull.x, 0, 6);
      if (i === 1) fx.text(home, -205, tr('entrada.bullRide.muuu'), '#ffffff', 36, 0.55, -0.12);
    });
    if (this.cue('land', LAND)) {
      p.rest('win');
      p.expr = 'win';
      fx.dust(home, 0, 14);
      fx.text(home, -230, tr('entrada.bullRide.ole'), '#ffc400', 52, 0.45);
      sfx.land();
      [523, 659, 784].forEach((f, i) => tone({ type: 'square', f, dur: 0.1, vol: 0.07, delay: i * 0.08 }));
    }
    if (this.cue('rest', 2.3)) p.rest();
  }

  drawBack(ctx) {
    const { bull, t } = this;
    const alpha = 1 - ramp(t, 2.15, 2.4);
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(bull.x, 3, 80, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(bull.x, bull.y - 45 * SIZE);
    ctx.rotate(bull.tilt * bull.facing);
    ctx.scale(bull.facing * SIZE, SIZE);
    ctx.translate(0, 45);
    drawBull(ctx, { step: bull.step, t });
    ctx.restore();
  }

  drawCard(ctx, view) {
    const c = this.card(1.25, 0.3);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const bw = Math.min(w, 330);
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(x, view.h * 0.37);
    ctx.rotate(this.dir * 0.035);
    ctx.scale(c.pop, c.pop);
    // cartel de toros: papel crema, marco rojo y franja amarilla
    rect(ctx, '#f3e4bd', -bw / 2, -118, bw, 236, 4, 5);
    ctx.strokeStyle = '#b3121f';
    ctx.lineWidth = 6;
    ctx.strokeRect(-bw / 2 + 10, -108, bw - 20, 216);
    rect(ctx, '#b3121f', -bw / 2 + 18, -98, bw - 36, 34, 2, 0);
    write(ctx, tr('entrada.bullRide.plaza'),0, -80, { font: 'rye', size: 20, color: '#ffd23f', maxW: bw - 50 });
    write(ctx, this.cfg.name.toUpperCase(), 0, -26, { font: 'rye', size: 66, color: '#b3121f', stroke: OUTLINE, line: 6, maxW: bw - 44 });
    rect(ctx, '#ffc400', -bw / 2 + 18, 14, bw - 36, 6, 0, 0);
    write(ctx, (pj(this.cfg, 'tagline') || '').toUpperCase(), 0, 44, { font: 'rye', size: 16, color: '#2a1710', maxW: bw - 44 });
    badges(ctx, this.cfg, 0, 82, { font: 'rye', size: 13, align: 'center', short: true, padX: 10, h: 26, color: () => '#fff' });
    ctx.restore();
  }
}

export default BullRide;
