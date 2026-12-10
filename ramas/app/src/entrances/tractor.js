// ENTRADA DE JD: «A todo tractor». Llega en tractor a toda pastilla, no frena, la rueda pega en
// un pedrusco y él sale disparado por encima del volante; da una voltereta y cae de pie. El tractor
// sale rebotando fuera de plano y se estrella (¡CATAPUM!) mientras él, sin mirar, se cruje los
// nudillos. Rótulo: una señal de «peligro, tractores» abollada con su nombre en una chapa.
import { Entrance, OUTLINE, P, lerp, rand, prog, ramp, backOut, write, badges, rect, circle, poly, tone, noise } from './base.js';
import { tr, pj } from '../i18n/index.js';

const DRIVE = [0, 0.55];
const HIT = 0.55;
const LAND = 0.98;
const BOOM = 1.28;
const CRACK = [1.3, 1.52];
const ROCK = 140; // distancia del pedrusco a su sitio, hacia fuera

const SEAT = P({ lean: 0.14, af: [1.5, 0.5], asF: 1.5, ab: [1.2, 0.7], lf: [1.45, -1.4], lb: [1.2, -1.2] });
const FLY = P({ af: [2.7, 0.2], asF: 2.2, ab: [-2.5, -0.2], asB: 2.2, lf: [0.9, -1.6], lb: [0.2, -1.1] });
const GRIP = P({ lean: 0.12, headTilt: 0.14, af: [1.15, 1.35], asF: 1.9, ab: [0.9, 1.5], asB: 1.9, lf: [0.45, -0.2], lb: [-0.45, -0.1] });
const SQUEEZE = P({ ...GRIP, lean: 0.24, headTilt: -0.1, af: [1.35, 0.9], ab: [1.1, 1.05], dy: 3, sy: 0.96, sx: 1.05 });

class Tractor extends Entrance {
  static fonts = ['stencil'];

  begin() {
    const p = this.p;
    p.hidden = false;
    p.shadow = false;
    p.onGround = false;
    p.set(SEAT, { expr: 'win', rate: 60 });
    this.tx = this.home - this.dir * 640;
    this.ty = 0;
    this.spin = 0;
    this.seat();
    for (let i = 0; i < 12; i++) tone({ type: 'sawtooth', f: 70 + i * 4, f2: 55 + i * 4, dur: 0.045, vol: 0.13, delay: i * 0.048 });
  }

  /** Plano abierto para ver llegar el tractor; luego se acerca. */
  camera(t) {
    return t < LAND ? { x: this.home - this.dir * 110, zoom: 1.05, speed: 6 } : this.focus(1.4, 0, 50);
  }

  /** Sienta a JD en el tractor. */
  seat() {
    this.p.x = this.tx - this.dir * 28;
    this.p.y = -46 + this.ty;
  }

  act(t) {
    const { p, fx, home, dir } = this;
    const rock = home - dir * ROCK;
    if (t < HIT) {
      this.tx = lerp(home - dir * 640, rock - dir * 55, prog(t, DRIVE[0], DRIVE[1]) ** 1.3);
      this.ty = -Math.abs(Math.sin(t * 34)) * 5;
      this.seat();
      if (Math.random() < 0.8) fx.dust(this.tx - dir * 70, 0, 2, -dir);
    }
    if (this.cue('yeah', 0.22)) fx.text(home - dir * 190, -230, tr('entrada.tractor.yiiiha'), '#ffd23f', 40, 0.4, -dir * 0.1);
    if (this.cue('hit', HIT)) {
      p.set(FLY, { expr: 'attack', rate: 40 });
      this.from = { x: p.x, y: p.y };
      fx.text(rock, -70, tr('entrada.tractor.clonc'), '#ffffff', 40, 0.45, dir * 0.15);
      fx.debris(rock, -14, 10, '#8d8478', 420);
      fx.flash('#fff', 0.35);
      this.intro.cam.shake(16);
      noise({ dur: 0.2, vol: 0.45, freq: 600 });
      tone({ type: 'square', f: 240, f2: 90, dur: 0.18, vol: 0.2 });
    }
    if (t >= HIT && t < LAND) {
      // JD vuela por encima del volante dando una voltereta
      const k = prog(t, HIT, LAND);
      p.x = lerp(this.from.x, home, k);
      p.y = lerp(this.from.y, 0, k) - Math.sin(k * Math.PI) * 170;
      p.rot = dir * k * Math.PI * 2;
    }
    if (t >= HIT) {
      // el tractor sale rebotando hacia atrás, por donde ha venido
      const k = prog(t, HIT, BOOM - 0.1);
      this.tx = rock - dir * (55 + k * 640);
      this.ty = -Math.sin(k * Math.PI * 0.8) * 190;
      this.spin = -k * 3.6;
    }
    if (this.cue('land', LAND)) {
      p.x = home;
      p.y = 0;
      p.rot = 0;
      p.onGround = true;
      p.shadow = true;
      p.set('slamDown', { expr: 'win', rate: 60 });
      fx.dust(home, 0, 16);
      fx.ring(home, 0, '#fff', 150, 0.35, true);
      this.intro.cam.shake(14);
      noise({ dur: 0.3, vol: 0.45, freq: 320 });
    }
    if (this.cue('stand', LAND + 0.16)) p.set(GRIP, { expr: 'win', rate: 18 });
    if (this.cue('boom', BOOM)) {
      fx.text(home - dir * 250, -150, tr('entrada.tractor.catapum'), '#ff8a3d', 46, 0.6, dir * 0.08);
      for (const c of ['#c0392b', '#3a3f4a', '#ffd23f']) fx.debris(home - dir * 360, -80, 8, c, 620);
      this.intro.cam.shake(20);
      noise({ dur: 0.55, vol: 0.55, freq: 260 });
      tone({ type: 'sine', f: 130, f2: 35, dur: 0.5, vol: 0.4 });
    }
    this.each('knuckle', CRACK[0], CRACK[1], 0.2, (i) => {
      p.set(SQUEEZE, { expr: 'win', rate: 50 });
      fx.text(home + dir * (i ? 55 : -20), p.headY - 80 - i * 18, tr('entrada.tractor.crac'), '#ffffff', 28, 0.4, (i ? 1 : -1) * 0.15);
      noise({ dur: 0.05, vol: 0.35, freq: 2600, type: 'highpass' });
    });
    this.each('ease', CRACK[0] + 0.1, CRACK[1] + 0.1, 0.2, () => p.set(GRIP, { expr: 'win', rate: 30 }));
    if (this.cue('idle', 1.85)) p.set('idle', { expr: 'win' });
  }

  drawBack(ctx) {
    // el pedrusco
    const x = this.home - this.dir * ROCK;
    const k = 1 - ramp(this.t, 1.9, 2.2);
    ctx.save();
    ctx.globalAlpha = k;
    poly(ctx, '#8d8478', [[x - 24, 2], [x - 16, -16], [x + 2, -23], [x + 18, -13], [x + 25, 2]], 3);
    ctx.restore();
  }

  drawFront(ctx) {
    if (this.t >= BOOM - 0.1) return;
    ctx.save();
    ctx.translate(this.tx, this.ty - 40);
    ctx.rotate(this.spin * this.dir);
    ctx.scale(this.dir, 1); // el morro hacia donde va
    ctx.translate(0, 40);
    const roll = this.t * 22;
    // volante
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(32, -52);
    ctx.lineTo(18, -74);
    ctx.stroke();
    circle(ctx, '#2a2e38', 17, -76, 8, 3);
    // chimenea y humo
    rect(ctx, '#3a3f4a', 52, -122, 10, 62, 3, 3);
    for (let i = 0; i < 3; i++) {
      const k = (this.t * 3 + i / 3) % 1;
      ctx.fillStyle = `rgba(90,90,100,${0.6 * (1 - k)})`;
      ctx.beginPath();
      ctx.arc(57 - k * 60, -128 - k * 34, 7 + k * 13, 0, Math.PI * 2);
      ctx.fill();
    }
    // chasis, capó y guardabarros
    rect(ctx, '#3a3f4a', -52, -40, 140, 20, 6, 3);
    rect(ctx, '#c0392b', 24, -70, 74, 38, [14, 20, 4, 4], 4);
    for (let i = 0; i < 3; i++) rect(ctx, '#2a2e38', 70 + i * 9, -62, 4, 20, 2, 0);
    circle(ctx, '#fff3a8', 98, -58, 6, 2.5);
    ctx.beginPath();
    ctx.arc(-46, -34, 52, Math.PI * 1.08, Math.PI * 1.9);
    ctx.lineWidth = 17;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.lineWidth = 11;
    ctx.strokeStyle = '#c0392b';
    ctx.stroke();
    // ruedas: la grande detrás y la pequeña delante
    wheel(ctx, -46, -34, 38, roll);
    wheel(ctx, 70, -19, 22, roll * 1.7);
    ctx.restore();
  }

  drawCard(ctx, view) {
    const c = this.card(LAND + 0.1, 0.26);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const pw = Math.min(w - 10, 380);
    const y = view.h * 0.22;
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(x, y);
    // se tambalea al caer
    ctx.rotate(Math.sin((this.t - LAND) * 16) * 0.12 * Math.exp(-(this.t - LAND) * 3) - this.dir * 0.03);
    ctx.scale(c.pop, c.pop);
    // señal triangular de peligro
    poly(ctx, '#d7332c', [[0, -88], [74, 24], [-74, 24]], 5);
    poly(ctx, '#fdfbf7', [[0, -66], [52, 12], [-52, 12]], 2);
    circle(ctx, OUTLINE, -14, -6, 14, 0);
    circle(ctx, OUTLINE, 22, 1, 8, 0);
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-12, -24, 38, 18);
    ctx.fillRect(-12, -40, 5, 20);
    ctx.fillRect(14, -36, 4, 14);
    // chapa con el nombre, abollada
    poly(ctx, '#ffd23f', [[-pw / 2, 24], [-pw * 0.18, 30], [pw / 2, 22], [pw / 2 - 6, 104], [pw * 0.22, 96], [-pw / 2 + 4, 102]], 5);
    for (const [bx, by] of [[-pw / 2 + 16, 40], [pw / 2 - 18, 38], [-pw / 2 + 18, 86], [pw / 2 - 20, 86]]) circle(ctx, '#8d939e', bx, by, 4.5, 2);
    write(ctx, this.cfg.name.toUpperCase(), 0, 54, { font: 'stencil', size: 46, color: '#14161c', maxW: pw - 70 });
    write(ctx, (pj(this.cfg, 'tagline') || '').toUpperCase(), 0, 84, { font: 'stencil', size: 17, color: '#14161c', maxW: pw - 50 });
    ctx.restore();
    if (this.t > LAND + 0.34) {
      ctx.save();
      ctx.globalAlpha = c.alpha;
      ctx.translate(x, y + 128);
      const s = backOut(prog(this.t, LAND + 0.34, LAND + 0.52));
      ctx.scale(s, s);
      badges(ctx, this.cfg, 0, 0, {
        font: 'stencil', size: 16, align: 'center', short: true, padX: 12, h: 30, color: () => OUTLINE,
        chip: (cx, g, bx, by, bw, bh) => rect(cx, g.color, bx, by, bw, bh, 4, 3),
      });
      ctx.restore();
    }
  }
}

/** Rueda de tractor con tacos y llanta amarilla. */
function wheel(ctx, x, y, r, a) {
  circle(ctx, '#1a1026', x, y, r, 3);
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = r * 0.16;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const b = a + (i / 10) * Math.PI * 2;
    ctx.moveTo(x + Math.cos(b) * r * 0.72, y + Math.sin(b) * r * 0.72);
    ctx.lineTo(x + Math.cos(b + 0.16) * r * 0.94, y + Math.sin(b + 0.16) * r * 0.94);
  }
  ctx.stroke();
  circle(ctx, '#ffd23f', x, y, r * 0.5, 2.5);
  for (let i = 0; i < 5; i++) {
    const b = a + (i / 5) * Math.PI * 2;
    circle(ctx, '#8a6a10', x + Math.cos(b) * r * 0.3, y + Math.sin(b) * r * 0.3, r * 0.07, 0);
  }
  circle(ctx, '#8d939e', x, y, r * 0.14, 2);
}

export default Tractor;
