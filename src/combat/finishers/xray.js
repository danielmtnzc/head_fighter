// REMATE DE PIPO: «La radiografía». La rodilla se vuelve de acero, coge altura, rodillazo
// volador, y una radiografía a pantalla completa enseña el destrozo.
import { Scene, scene, OUTLINE, lerp, rand, prog, ramp, backOut, circle, rect, poly, star, text, sfx } from './scene.js';

const MORPH = 2.55;
const LEAP = 3.4;
const DIVE = 4.35;
const PLATE = 0.35; // espera hasta que aparece la radiografía

class Xray extends Scene {
  static timing = { hitAt: 5.0, winAt: 7.4 };
  static shout = '¡AHÍ VA MI RODILLA!';
  static title = '¡CLONC!';
  static colors = ['#1f4d78', '#5a6b7a'];

  slowmo(t) {
    return t > DIVE + 0.2 && t < this.hitAt ? 0.45 : 1;
  }

  camera(t) {
    if (t >= MORPH - 0.2 && t < LEAP) return { x: this.w.x + this.dir * 20, zoom: 1.8 };
    if (t >= LEAP && t < DIVE) return { x: this.mid - this.dir * 50, zoom: 1.12 };
    if (t >= DIVE && t < this.hitAt) return { x: this.mid - this.dir * 40, zoom: 1.15 };
    if (t >= DIVE) return { x: this.l.x - this.dir * 50, zoom: 1.4 };
    return null;
  }

  act(t) {
    const { w, l, fx, dir } = this;
    if (t >= MORPH - 0.2 && t < LEAP) this.hold('kneeWind');
    if (this.cue('steel', MORPH)) {
      this.hold('kneeWind', { form: { ...w.cfg, body: { ...w.cfg.body, steelKnee: true } } });
      fx.flash('#cfe8ff', 0.6);
      fx.ring(w.x + dir * 25, -45, '#ffffff', 110, 0.4);
      sfx.glass();
    }
    this.each('shine', MORPH + 0.3, LEAP - 0.2, 0.25, () => sfx.beep());
    if (t >= LEAP && t < DIVE) {
      const k = ramp(t, LEAP, DIVE);
      w.onGround = false;
      w.x = lerp(this.to.w, this.mid - dir * 220, k);
      w.y = -140 * Math.sin(k * Math.PI * 0.5);
      this.hold('jumpUp');
    }
    if (this.cue('leap', LEAP)) {
      sfx.jump();
      fx.dust(w.x, 0, 10);
    }
    if (t >= DIVE && t < this.hitAt) {
      const k = prog(t, DIVE, this.hitAt) ** 2;
      w.x = lerp(this.mid - dir * 220, this.to.l - dir * 55, k);
      w.y = lerp(-140, -52, k);
      this.hold('kneeFly');
      fx.glow(w.x - dir * 30, w.y - 40 + rand(-25, 25), '#9fc3dd', rand(12, 24), 0.3);
      fx.speedLines(dir, 2);
    }
    if (this.cue('dive', DIVE)) sfx.shoot();
    if (this.cue('clonc', this.hitAt)) {
      this.blast({ y: this.headY() + 25, color: '#cfe8ff', debris: ['#cfe8ff', '#8794a3', '#ffffff'], freeze: 0.3, crack: false });
      sfx.shotgun();
    }
    // tras la radiografía, Pipo aterriza y el rival sale disparado
    if (t >= this.hitAt + PLATE && t < this.winAt) {
      w.x = this.to.l - dir * 130;
      w.y = 0;
      w.onGround = true;
      this.hold('callGo');
    }
    const out = this.winAt - 0.75;
    if (this.cue('fly', out)) {
      this.blast({ freeze: 0.1 });
      sfx.shoot();
    }
    if (t >= this.hitAt && t < out) {
      this.mode = 'hurt';
      this.fate.rot = dir * 0.35;
      this.fate.dx = dir * 30;
    }
    this.launch(out, { dur: 0.75 });
  }

  drawFront(ctx) {
    const { t, w, dir } = this;
    // destello en la rodilla de acero
    if (t >= MORPH && t < LEAP) {
      const r = 14 + Math.abs(Math.sin(t * 9)) * 26;
      star(ctx, w.x + dir * 34, -46, r, r * 0.14, 4, '#ffffff', t * 2, 2);
    }
  }

  /** La placa: huesos del rival y la rodilla de acero entrando. */
  drawScreen(ctx, view) {
    const from = this.hitAt + PLATE;
    const to = this.winAt - 0.75;
    if (this.t < from || this.t >= to) return;
    const k = backOut(prog(this.t, from, from + 0.3));
    const hit = ramp(this.t, from + 0.25, from + 0.65);
    const broken = hit >= 1;
    if (broken && this.cue('crunch', from + 0.65)) {
      sfx.glass();
      this.match.camera.shake(14);
    }
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.5);
    ctx.scale(k, k);
    rect(ctx, '#dfe6ee', -225, -190, 450, 380, 18, 6);
    rect(ctx, '#06243a', -205, -170, 410, 340, 8, 3);
    const bone = '#bfeaff';
    // cráneo, columna y costillas
    circle(ctx, bone, 55, -80, 55);
    for (const x of [35, 75]) circle(ctx, '#06243a', x, -86, 13, 0);
    poly(ctx, '#06243a', [[55, -70], [48, -55], [62, -55]], 0);
    for (let x = 30; x < 80; x += 12) rect(ctx, bone, x, -36, 8, 16, 3, 2);
    for (let i = 0; i < 6; i++) rect(ctx, bone, 47, -14 + i * 26, 18, 20, 5, 2);
    for (let i = 0; i < 4; i++) {
      const gap = broken && i < 3 ? 16 + i * 3 : 0;
      ctx.lineCap = 'round';
      for (const [wd, c] of [[13, OUTLINE], [8, bone]]) {
        ctx.lineWidth = wd;
        ctx.strokeStyle = c;
        ctx.beginPath();
        ctx.moveTo(45 - gap, 2 + i * 27);
        ctx.quadraticCurveTo(-35, i * 27 - 14, -45 + gap, 24 + i * 27);
        ctx.moveTo(67 + gap, 2 + i * 27);
        ctx.quadraticCurveTo(145, i * 27 - 14, 152 + gap, 24 + i * 27);
        ctx.stroke();
      }
    }
    // la rodilla de acero
    const kx = lerp(-190, -30, hit * hit);
    rect(ctx, '#8794a3', kx - 150, 18, 140, 36, 16);
    circle(ctx, '#c3ced9', kx, 36, 40);
    circle(ctx, '#ffffff', kx - 12, 24, 12, 0);
    if (broken) {
      star(ctx, 6, 36, 62 + Math.sin(this.t * 30) * 6, 24, 11, '#ffd23f');
      text(ctx, '¡CRAC!', 6, 38, 38, '#ff3d5a', -0.15);
    }
    text(ctx, 'RADIOGRAFÍA', 0, -190, 36, '#ffffff', 0);
    ctx.restore();
  }
}

export default scene(Xray);
