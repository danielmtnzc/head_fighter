// REMATE DE ÑAÑI: «La caseta de feria». La caseta sale del suelo detrás del rival, tres
// tapones seguidos, un taponazo gigante que lo manda a las estrellas (con la pantalla
// rota) y el peluche de premio.
import { Scene, scene, CONFETTI, OUTLINE, clamp, lerp, rand, ease, prog, ramp, backOut, text, shape, circle, sfx } from './scene.js';
import shotgun from '../specials/shotgun.js';

const SHOTS = [3.35, 3.85, 4.35]; // disparos rápidos
const FLIGHT = 0.16; // lo que tarda un tapón en llegar
const BIG_FIRE = 5.05; // taponazo final

class ShootingGallery extends Scene {
  static timing = { hitAt: 5.85, winAt: 6.9 };
  static shout = '¡TIRO AL PATO!';
  static title = '¡PREMIO!';
  static colors = ['#a8341f', '#1c3f8f'];

  // cámara lenta mientras vuela el tapón gigante
  slowmo(t) {
    return t > BIG_FIRE + 0.1 && t < this.hitAt ? 0.5 : 1;
  }

  camera(t) {
    // acompaña al tapón gigante
    if (t >= BIG_FIRE && t < this.hitAt) return { x: lerp(this.w.x, this.l.x, ramp(t, BIG_FIRE, this.hitAt)), zoom: 1.4 };
    return null;
  }

  act(t) {
    const { l, fx, match } = this;
    if (this.cue('booth', 2.15)) {
      sfx.boom();
      match.camera.shake(12);
      for (let i = -3; i <= 3; i++) fx.dust(l.x + i * 45, 0, 5);
    }
    if (this.cue('gun', 2.75)) sfx.swing();
    if (t >= 2.75 && t < this.winAt) {
      const recoil = [...SHOTS, BIG_FIRE].some((at) => t >= at && t < at + 0.16);
      this.hold(t < 3 ? 'gunDraw' : recoil ? 'gunRecoil' : 'gunAim', { prop: shotgun.prop, s: { fired: t >= BIG_FIRE } });
    }
    SHOTS.forEach((at, i) => {
      if (this.cue(`fire${i}`, at)) this.muzzle(1);
      if (this.cue(`hit${i}`, at + FLIGHT)) {
        const y = this.headY() + [20, -14, 4][i];
        this.bonk({ y, color: CONFETTI[i], word: ['¡PUM!', '¡PAF!', '¡CRAC!'][i], freeze: 0.09 });
        for (const c of CONFETTI) fx.debris(l.x, y, 3, c, 460);
      }
    });
    if (this.cue('charge', 4.65)) sfx.inhale();
    if (this.cue('bigFire', BIG_FIRE)) {
      this.muzzle(2.2);
      fx.flash('#ffd23f', 0.6);
    }
    if (this.cue('bigHit', this.hitAt)) {
      this.blast({ freeze: 0.55 });
      for (const c of ['#e63946', '#a85f2e', '#ffffff']) fx.debris(l.x + this.dir * 40, -120, 16, c, 760);
      sfx.shotgun();
    }
    this.launch(this.hitAt);
    if (this.cue('twinkle', this.hitAt + 1.15)) sfx.beep();
  }

  muzzle(size) {
    const { match, w, dir } = this;
    const x = w.x + dir * 98;
    match.fx.add({ type: 'burst', x, y: -57, life: 0.18, max: 0.18, size: 46 * size, rot: rand(Math.PI), color: '#ff9f45' });
    for (let i = 0; i < 8 * size; i++) {
      match.fx.add({
        type: 'dust', x, y: -57, vx: dir * rand(40, 280) * size, vy: rand(-110, 60),
        life: rand(0.3, 0.6), max: 0.6, size: rand(7, 14) * size, color: 'rgba(255,245,225,0.7)', grav: -60,
      });
    }
    match.camera.shake(8 * size);
    sfx.shotgun();
  }

  /** La caseta que sale del suelo y revienta con el taponazo. */
  drawBack(ctx) {
    const { t, l, dir } = this;
    if (t < 2.1) return;
    const up = backOut(prog(t, 2.1, 2.6));
    const fall = prog(t, this.hitAt, this.hitAt + 0.7);
    if (fall >= 1) return;
    ctx.save();
    ctx.translate(this.to.l, (1 - up) * 330 + fall * fall * 380);
    ctx.rotate(fall * 0.5 * dir);
    shape(ctx, '#5b3418', () => ctx.rect(-150, -240, 300, 240), 5);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let x = -150; x < 150; x += 38) ctx.fillRect(x, -240, 4, 240);
    // dianas girando
    for (const [x, y] of [[-100, -178], [100, -178], [-108, -70], [108, -70]]) {
      const s = 0.75 + Math.abs(Math.sin(t * 3 + x + y)) * 0.25;
      ['#ffffff', '#e63946', '#ffffff', '#e63946'].forEach((c, i) => circle(ctx, c, x, y, (28 - i * 7) * s, i ? 0 : 3));
    }
    // patos que desfilan
    for (let i = 0; i < 5; i++) {
      const x = ((((t * 90 + i * 62) % 310) + 310) % 310) - 155;
      if (Math.abs(x) > 130) continue;
      const y = -124 + Math.sin(t * 9 + i) * 4;
      circle(ctx, '#ffd23f', x, y, 14);
      circle(ctx, '#ffd23f', x - 10 * dir, y - 15, 9);
      shape(ctx, '#ff8a3d', () => {
        ctx.moveTo(x - 17 * dir, y - 18);
        ctx.lineTo(x - 29 * dir, y - 13);
        ctx.lineTo(x - 17 * dir, y - 10);
      }, 2);
      circle(ctx, OUTLINE, x - 12 * dir, y - 17, 2, 0);
    }
    shape(ctx, '#8a4b23', () => ctx.rect(-160, -113, 320, 11));
    // toldo a rayas y cartel
    for (let i = 0; i < 8; i++) {
      const x = -168 + i * 42;
      shape(ctx, i % 2 ? '#ffffff' : '#e63946', () => {
        ctx.moveTo(x, -262);
        ctx.lineTo(x + 42, -262);
        ctx.lineTo(x + 42, -232);
        ctx.arc(x + 21, -232, 21, 0, Math.PI);
        ctx.closePath();
      });
    }
    shape(ctx, '#ffd23f', () => ctx.roundRect(-105, -298, 210, 40, 10), 4);
    text(ctx, 'TIRO AL PATO', 0, -276, 28, '#ffffff');
    for (let i = 0; i < 11; i++) {
      circle(ctx, (Math.floor(t * 7) + i) % 2 ? '#fff6c2' : '#7df9ff', -150 + i * 30, -262, 5, 2);
    }
    ctx.restore();
  }

  drawFront(ctx) {
    const { w, l, t, dir } = this;
    const hy = this.headY();
    // diana pintada en la frente
    const d = ramp(t, 2.6, 2.95) * (t < SHOTS[0] + FLIGHT ? 1 : 0);
    if (d > 0) {
      ctx.save();
      ctx.translate(l.x, hy - 8);
      ctx.scale(d * (2 - d), d * (2 - d));
      ['#ffffff', '#e63946', '#ffffff', '#e63946'].forEach((c, i) => circle(ctx, c, 0, 0, 24 - i * 6, i ? 0 : 2.5));
      ctx.restore();
    }
    const x0 = w.x + dir * 100;
    SHOTS.forEach((at, i) => {
      const k = (t - at) / FLIGHT;
      if (k >= 0 && k < 1) this.cork(ctx, lerp(x0, l.x, k), lerp(-57, hy + [20, -14, 4][i], k), 15);
    });
    if (t >= BIG_FIRE && t < this.hitAt + 0.001) {
      const k = clamp((t - BIG_FIRE) / (this.hitAt - BIG_FIRE), 0, 1);
      this.cork(ctx, lerp(x0, l.x - dir * 30, k), lerp(-57, hy, k), lerp(20, 74, ease(k)));
    }
    if (t >= this.winAt) this.drawBear(ctx);
  }

  cork(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(this.dir, 1);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineCap = 'round';
    ctx.lineWidth = r * 0.22;
    for (const o of [-0.6, 0, 0.6]) {
      ctx.beginPath();
      ctx.moveTo(-r * 1.3, r * o);
      ctx.lineTo(-r * (3 - Math.abs(o)), r * o);
      ctx.stroke();
    }
    ctx.rotate(Math.sin(this.t * 40) * 0.12);
    shape(ctx, '#d9a066', () => {
      ctx.moveTo(-r, -r * 0.65);
      ctx.lineTo(r, -r * 0.9);
      ctx.lineTo(r, r * 0.9);
      ctx.lineTo(-r, r * 0.65);
      ctx.closePath();
    });
    ctx.fillStyle = '#9c6532';
    for (const [px, py] of [[-0.4, -0.2], [0.15, 0.35], [0.5, -0.35]]) ctx.fillRect(px * r, py * r, r * 0.2, r * 0.2);
    ctx.restore();
  }

  /** El peluche de premio, que cae junto al ganador. */
  drawBear(ctx) {
    const since = this.t - this.winAt;
    const k = clamp(since / 0.45, 0, 1);
    const bounce = k < 1 ? (1 - k * k) * -340 : -Math.abs(Math.sin((since - 0.45) * 9)) * 30 * Math.max(0, 1 - (since - 0.45) * 1.6);
    ctx.save();
    ctx.translate(this.w.x - this.dir * 105, bounce);
    const fur = '#c07a3d';
    for (const s of [-1, 1]) {
      circle(ctx, fur, s * 22, -10, 15);
      circle(ctx, fur, s * 31, -48, 12);
    }
    circle(ctx, fur, 0, -34, 30);
    circle(ctx, '#f0c79a', 0, -28, 17, 0);
    for (const s of [-1, 1]) {
      circle(ctx, fur, s * 25, -108, 13);
      circle(ctx, '#f0c79a', s * 25, -108, 6, 0);
    }
    circle(ctx, fur, 0, -82, 31);
    circle(ctx, '#f0c79a', 0, -72, 14, 2);
    for (const s of [-1, 1]) circle(ctx, OUTLINE, s * 12, -88, 4, 0);
    circle(ctx, OUTLINE, 0, -77, 5, 0);
    shape(ctx, '#e63946', () => {
      ctx.moveTo(0, -52);
      ctx.lineTo(-22, -64);
      ctx.lineTo(-22, -42);
      ctx.closePath();
      ctx.moveTo(0, -52);
      ctx.lineTo(22, -64);
      ctx.lineTo(22, -42);
      ctx.closePath();
    });
    ctx.restore();
  }
}

export default scene(ShootingGallery);
