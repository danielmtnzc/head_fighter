// REMATE DE LOISON: «El truco final». Función de magia: telón rojo, foco y cartel antiguo
// del Gran Loison. Cae una caja de mago sobre el rival (asoman la cabeza y los pies), la
// sierra la parte en dos, cada mitad se va por su lado (los pies, corriendo)... y ¡TACHÁN!:
// en una nube de humo y cartones aparece una chistera, y de ella sale un conejo con su cara.
import { Scene, scene, OUTLINE, lerp, rand, prog, ramp, backOut, pick, text, label, circle, oval, rect, star, face, drawHead, sfx } from './scene.js';

const COLORS = ['#ff4f8b', '#ffd23f', '#3ddc97', '#3d9bff', '#b56bff', '#ff8a3d'];
const BOX = 2.55; // cae la caja
const SAW = 3.05;
const SPLIT = 4.1;
const POOF = 5.3; // ¡TACHÁN!
const BUNNY = 5.6; // sale el conejo

class MagicTrick extends Scene {
  static timing = { hitAt: POOF, winAt: 7.2 };
  static bars = false;

  camera(t) {
    if (t >= BOX && t < this.winAt) return { x: this.mid + this.dir * 40, zoom: 1.2 };
    if (t >= this.winAt) return { x: lerp(this.w.x, this.to.l, 0.45), zoom: 1.25 };
    return null;
  }

  act(t) {
    const { w, fx, dir } = this;
    if (this.cue('drum', 0.9)) sfx.boom();
    if (t >= 2.2 && t < this.winAt) {
      const wave = t < BOX ? 'castWind' : t < SAW ? 'castThrow' : t < SPLIT ? (Math.floor(t * 7) % 2 ? 'itemWind' : 'castThrow') : t < POOF ? 'castWind' : 'castThrow';
      this.hold(wave, { prop: wand });
    }
    if (this.cue('volunteer', 2.25)) fx.text(w.x, this.headY(w) - 90, '¡UN VOLUNTARIO!', '#ffd23f', 34, 1);
    if (this.cue('box', BOX + 0.25)) {
      sfx.hit(3);
      this.match.camera.shake(12);
      fx.dust(this.to.l, 0, 10);
    }
    this.hideLoser = t >= BOX + 0.22;
    this.each('saw', SAW, SPLIT - 0.1, 0.16, () => {
      sfx.swing();
      for (let i = 0; i < 3; i++) fx.add({ type: 'chunk', x: this.to.l + rand(-50, 50), y: this.cut(), vx: rand(-150, 150), vy: rand(-200, -40), rot: 0, vr: rand(-8, 8), life: 0.5, max: 0.5, size: rand(3, 6), color: '#e8c07a', grav: 900 });
    });
    if (this.cue('ayy', SAW + 0.3)) fx.text(this.to.l, -230, '¡AAAY!', '#ffffff', 40, 0.9);
    if (this.cue('split', SPLIT)) {
      sfx.glass();
      fx.text(this.to.l, -260, '¡ÑIIIC!', '#ff4f8b', 46, 0.9);
    }
    this.each('steps', SPLIT + 0.2, POOF - 0.1, 0.14, () => sfx.land());
    if (this.cue('poof', POOF)) {
      for (let i = 0; i < 28; i++) {
        fx.add({ type: 'puff', x: this.to.l + rand(-90, 90), y: rand(-200, -10), vx: rand(-200, 200), vy: rand(-160, 40), drag: 2, life: rand(0.8, 1.3), max: 1.3, size: rand(18, 34), color: pick(['#f4eefc', '#e3d6f5', '#ffffff']), alpha: 0.9 });
      }
      for (const c of COLORS) fx.debris(this.to.l, -120, 6, c, 700);
      this.slam({ freeze: 0.35, flash: '#ffffff', flashA: 0.8 });
      sfx.shotgun();
    }
    if (this.cue('bunny', BUNNY)) {
      sfx.jump();
      fx.text(this.to.l, -230, '¡TACHÁN!', '#ffd23f', 60, 1.1, 0);
    }
  }

  /** Altura del corte de la sierra. */
  cut() {
    return (this.neck() - 18) / 2;
  }

  /** Techo de la caja (la cabeza asoma por encima). */
  neck() {
    return -120;
  }

  onWin() {
    // brazos abiertos, como al terminar un número
    this.hold('castThrow', { prop: wand });
    sfx.win();
  }

  // ------------------------------------------------------------ escenario de teatro
  drawBackdrop(ctx, view) {
    const t = this.t;
    ctx.fillStyle = '#140a1c';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.fillStyle = '#ffe9a8';
    for (let i = 0; i < 30; i++) {
      if ((i + Math.floor(t * 3)) % 5 === 0) continue;
      ctx.fillRect((i * 151) % view.w, (i * 67) % (view.groundY * 0.7), 3, 3);
    }
    this.layer(ctx, view, 1, () => {
      // tablas del escenario
      ctx.fillStyle = '#6b3f22';
      ctx.fillRect(-1500, 0, 3000, 400);
      ctx.fillStyle = '#5a331b';
      for (let y = 10; y < 400; y += 22) ctx.fillRect(-1500, y, 3000, 3);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(-1500, 0, 3000, 4);
      // foco sobre el número
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#fff3c4';
      const x = this.to.l;
      ctx.beginPath();
      ctx.moveTo(x - 40, -900);
      ctx.lineTo(x + 40, -900);
      ctx.lineTo(x + 170, 0);
      ctx.lineTo(x - 170, 0);
      ctx.fill();
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.ellipse(x, 6, 175, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  /** Telón rojo con su bambalina, en pantalla. */
  drawFrame(ctx, view) {
    const cw = Math.min(110, view.w * 0.1);
    for (const s of [0, 1]) {
      const x0 = s ? view.w - cw : 0;
      ctx.fillStyle = '#9c1428';
      ctx.fillRect(x0, 0, cw, view.h);
      ctx.fillStyle = '#c21f37';
      for (let i = 0; i < 4; i++) ctx.fillRect(x0 + (i * cw) / 4 + cw / 16, 0, cw / 10, view.h);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(s ? x0 : x0 + cw - 4, 0, 4, view.h);
    }
    ctx.fillStyle = '#9c1428';
    ctx.fillRect(0, 0, view.w, 34);
    for (let x = 0; x < view.w + 60; x += 60) {
      shape2(ctx, x, 34);
    }
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(0, 30, view.w, 5);
  }

  drawFront(ctx) {
    const { t, l, dir } = this;
    const x = this.to.l;
    // la caja de mago
    if (t >= BOX && t < POOF) {
      const drop = prog(t, BOX, BOX + 0.25);
      const neck = this.neck();
      const mid = this.cut();
      const sep = ramp(t, SPLIT, SPLIT + 0.4);
      const rise = sep * 30;
      const run = prog(t, SPLIT + 0.4, POOF);
      const topX = x + dir * (sep * 70 + run * 60) + Math.sin(t * 3) * 6 * run;
      const botX = x - dir * (sep * 40) + Math.sin(run * Math.PI * 4) * 110 * run;
      const lift = (1 - drop * drop) * -560;
      // mitad de abajo, con los pies corriendo
      const step = Math.sin(t * 22) * (run > 0 ? 1 : 0.3);
      for (const s of [-1, 1]) {
        oval(ctx, l.cfg.body.shoes || '#333', botX + s * 18 + step * s * 8, -8 + lift - Math.max(0, step * s) * 8, 15, 9, 0, 3);
      }
      this.half(ctx, botX, mid + lift, -16 + lift, false);
      // mitad de arriba, con la cabeza
      const bob = run > 0 ? Math.sin(t * 9) * 6 : 0;
      ctx.save();
      ctx.translate(topX, neck - this.headR() * 0.62 + lift + bob - rise);
      drawHead(ctx, l.cfg, 40 * (l.cfg.body.scale || 1), 'hurt', t, -dir);
      ctx.restore();
      this.half(ctx, topX, neck + lift + bob - rise, mid + lift + bob - rise, true);
      // sierra
      if (t >= SAW - 0.2 && t < SPLIT + 0.2) {
        const a = Math.min(ramp(t, SAW - 0.2, SAW), 1 - ramp(t, SPLIT, SPLIT + 0.2));
        const push = Math.sin(t * 24) * 40;
        ctx.save();
        ctx.translate(x + push - dir * (1 - a) * 200, mid);
        ctx.scale(dir, 1);
        rect(ctx, '#8a5a32', -190, -22, 50, 44, 10, 4);
        circle(ctx, '#140a1c', -165, 0, 9, 0);
        shape3(ctx);
        ctx.restore();
      }
    }
    // chistera y conejo
    if (t >= POOF) {
      const k = backOut(prog(t, POOF + 0.05, POOF + 0.3));
      ctx.save();
      ctx.translate(x, 0);
      ctx.scale(k, k);
      oval(ctx, '#1a1026', 0, -6, 62, 12, 0, 3);
      rect(ctx, '#1a1026', -42, -86, 84, 82, 4, 3);
      rect(ctx, '#c21f37', -42, -30, 84, 14, 0, 2);
      oval(ctx, '#2a2036', 0, -86, 42, 9, 0, 3);
      ctx.restore();
      if (t >= BUNNY) this.bunny(ctx, x - dir * 105, t);
    }
  }

  /** Media caja: morada con estrellas doradas. */
  half(ctx, x, y0, y1, top) {
    const W = 120;
    rect(ctx, '#5b2a86', x - W / 2, y0, W, y1 - y0, top ? [10, 10, 0, 0] : [0, 0, 10, 10], 4);
    for (const [sx, sy] of [[-0.25, 0.35], [0.22, 0.65]]) star(ctx, x + sx * W, y0 + (y1 - y0) * sy, 12, 5, 5, '#ffd23f', 0, 2);
    if (top) rect(ctx, '#ffd23f', x - W / 2 - 4, y0 - 6, W + 8, 10, 4, 3);
    else rect(ctx, '#ffd23f', x - W / 2 - 4, y1 - 4, W + 8, 10, 4, 3);
  }

  /** Conejo blanco con la cara del rival. */
  bunny(ctx, x, t) {
    const k = backOut(prog(t, BUNNY, BUNNY + 0.3));
    const hop = Math.abs(Math.sin((t - BUNNY) * 5)) * 18;
    const l = this.l;
    ctx.save();
    ctx.translate(lerp(this.to.l, x, Math.min(1, k)), -hop);
    ctx.scale(k * 0.9, k * 0.9);
    oval(ctx, '#ffffff', 0, -28, 34, 26, 0, 3);
    circle(ctx, '#ffffff', this.dir * 32, -34, 9, 3);
    for (const s of [-1, 1]) oval(ctx, '#ffffff', s * 16, -4, 14, 7, 0, 3);
    const tw = Math.sin(t * 9) * 0.15;
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * 12, -96);
      ctx.rotate(s * 0.2 + tw * s);
      oval(ctx, '#ffffff', 0, -36, 10, 34, 0, 3);
      oval(ctx, '#ffb3c8', 0, -34, 5, 24, 0, 0);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(0, -78);
    drawHead(ctx, l.cfg, 30, 'hurt', t, -this.dir);
    ctx.restore();
    ctx.restore();
  }

  /** Cartel antiguo del Gran Loison. */
  drawIntro(ctx, view) {
    const t = this.t;
    if (t < 0.85 || t > 2.25) return;
    const k = backOut(prog(t, 0.85, 1.2));
    const out = ramp(t, 2.0, 2.25);
    const H = view.h * 0.84;
    const W = Math.min(H * 0.78, view.w * 0.7);
    ctx.save();
    ctx.translate(view.w / 2, view.h / 2);
    ctx.scale(Math.max(0.01, k * (1 - out)), k * (1 - out) || 0.01);
    ctx.rotate(-0.03);
    rect(ctx, '#f3e2b8', -W / 2, -H / 2, W, H, 4, 5);
    rect(ctx, '#9c1428', -W / 2 + 14, -H / 2 + 14, W - 28, H - 28, 4, 3);
    rect(ctx, '#f3e2b8', -W / 2 + 22, -H / 2 + 22, W - 44, H - 44, 2, 2);
    label(ctx, 'EL GRAN', 0, -H / 2 + 52, 28, '#9c1428');
    text(ctx, this.w.cfg.name.toUpperCase(), 0, -H / 2 + 98, 58, '#ffd23f', 0, W - 70);
    oval(ctx, '#140a1c', 0, -6, W * 0.26, H * 0.18, 0, 4);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + t;
      star(ctx, Math.cos(a) * W * 0.34, -6 + Math.sin(a) * H * 0.23, 10, 4, 5, '#ffd23f', a, 2);
    }
    face(ctx, this.w.cfg, 0, 0, Math.min(64, W * 0.17), 'attack', t, 1);
    text(ctx, '¡CARTONES MÁGICOS!', 0, H * 0.27, 40, '#ff4f8b', -0.03, W - 60);
    label(ctx, this.w.cfg.finisher.name.toUpperCase(), 0, H * 0.37, 26, '#9c1428', { maxW: W - 70 });
    ctx.restore();
  }

  /** Marquesina dorada. */
  drawTitle(ctx, view, pop) {
    const W = Math.min(480, view.w * 0.6);
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.22);
    ctx.scale(pop, pop);
    rect(ctx, '#9c1428', -W / 2, -58, W, 116, 58, 6);
    rect(ctx, '#ffd23f', -W / 2 + 10, -48, W - 20, 96, 48, 3);
    rect(ctx, '#c21f37', -W / 2 + 18, -40, W - 36, 80, 40, 3);
    text(ctx, '¡TACHÁN!', 0, 2, 76, '#ffd23f', 0, W - 80);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + this.t * 1.5;
      const r = 14 + Math.sin(this.t * 8 + i) * 5;
      star(ctx, Math.cos(a) * (W / 2 + 20), Math.sin(a) * 74, r, r * 0.3, 4, '#ffffff', a, 2);
    }
    ctx.restore();
  }
}

/** Varita mágica en la mano. */
function wand(ctx) {
  ctx.rotate(-Math.PI / 2);
  rect(ctx, '#1a1026', -3, -44, 6, 44, 2, 1.5);
  rect(ctx, '#ffffff', -3.5, -50, 7, 10, 2, 1.5);
}

/** Festón de la bambalina. */
function shape2(ctx, x, y) {
  ctx.beginPath();
  ctx.moveTo(x - 30, y);
  ctx.quadraticCurveTo(x, y + 40, x + 30, y);
  ctx.fillStyle = '#9c1428';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
}

/** Hoja de sierra dentada. */
function shape3(ctx) {
  ctx.beginPath();
  ctx.moveTo(-140, -16);
  ctx.lineTo(150, -12);
  for (let x = 150; x >= -140; x -= 14) {
    ctx.lineTo(x, 14);
    ctx.lineTo(x - 7, 22);
  }
  ctx.lineTo(-140, 16);
  ctx.closePath();
  ctx.fillStyle = '#c8ced8';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
}

export default scene(MagicTrick);
