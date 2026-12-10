// REMATE DE TANQUE: «El meteorito». Un radar detecta algo que se acerca: es Tanque. Salta
// tan alto que sale de la atmósfera (corte al espacio: la Tierra, las estrellas y él hecho
// una bola de fuego), vuelve a entrar y cae sobre el rival, que queda hincado en el suelo
// hasta el cuello en medio del cráter. El sismógrafo se vuelve loco.
import { Scene, scene, OUTLINE, FONT, lerp, rand, prog, ramp, backOut, text, label, circle, oval, rect, poly, face, drawFighter, sfx } from './scene.js';
import { tr, pj } from '../../i18n/index.js';

const JUMP = 2.85;
const SPACE = 3.3; // corte al espacio
const CLOSE = 3.9; // plano cercano entrando en la atmósfera
const BACK = 4.5; // vuelta al suelo
const FALL = 4.65; // aparece cayendo en el cielo

class Meteor extends Scene {
  static timing = { hitAt: 5.7, winAt: 7.2 };

  slowmo(t) {
    return t > this.hitAt - 0.45 && t < this.hitAt ? 0.6 : 1;
  }

  camera(t) {
    if (t >= JUMP && t < SPACE) return { x: this.w.x, zoom: 1.15, y: -180 };
    if (t >= BACK && t < this.hitAt) return { x: this.l.x, zoom: 1.0, y: -70, snap: t < BACK + 0.05 };
    if (t >= this.hitAt && t < this.winAt) return { x: this.mid + this.dir * 20, zoom: 1.25 };
    return null;
  }

  inSpace() {
    return this.t >= SPACE && this.t < BACK;
  }

  act(t) {
    const { w, l, fx, dir } = this;
    if (this.cue('radar', 0.9)) sfx.beep();
    this.each('ping', 1.3, 2.0, 0.35, () => sfx.beep());
    if (t >= 2.35 && t < JUMP) this.hold('transform');
    if (this.cue('jump', JUMP)) {
      sfx.jump();
      sfx.boom();
      fx.dust(w.x, 0, 14);
      this.match.camera.shake(12);
    }
    if (t >= JUMP && t < this.hitAt) {
      this.hold(t < SPACE ? 'slamUp' : 'slamDown');
      w.onGround = false;
      w.y = -900 * ramp(t, JUMP, JUMP + 0.45);
    }
    if (this.cue('space', SPACE)) {
      fx.flash('#ffffff', 0.6);
      sfx.shoot();
    }
    if (this.cue('close', CLOSE)) {
      fx.flash('#ffb347', 0.5);
      sfx.boom();
    }
    if (this.cue('back', BACK)) {
      fx.flash('#ffffff', 0.5);
      w.x = l.x;
    }
    this.each('warn', BACK + 0.1, this.hitAt - 0.3, 0.25, () => sfx.beep());
    if (t >= BACK && t < this.hitAt) {
      this.fate.dx = rand(-3, 3); // tiembla de miedo
      this.mode = 'hurt';
    }
    this.hideWinner = (t >= SPACE && t < this.hitAt) || (t >= JUMP + 0.4 && t < SPACE);
    if (this.cue('boom', this.hitAt)) {
      fx.impact(l.x, -30, 3, '#c9a27a');
      for (const c of ['#c9a27a', '#8a6a48', '#2ec4b6', '#ffffff']) fx.debris(l.x, -10, 14, c, 900);
      for (let i = -5; i <= 5; i++) fx.dust(l.x + i * 55, 0, 5, Math.sign(i));
      for (const r of [200, 330, 480]) fx.ring(l.x, 0, '#fff3d0', r, 0.6, true);
      this.slam({ freeze: 0.55, shake: 34 });
      this.fate.dx = 0;
    }
    if (t >= this.hitAt) {
      // hincado hasta el cuello
      this.mode = 'dazed';
      this.fate.clip = true;
      this.fate.dy = -this.headY() - this.headR() * 0.75;
      const back = ramp(t, this.hitAt + 0.35, this.hitAt + 0.95);
      w.x = lerp(l.x, l.x - dir * 135, back);
      w.y = -this.headR() * 1.4 * (1 - back) - Math.sin(back * Math.PI) * 120;
      w.onGround = back >= 1;
      w.facing = dir;
      if (t < this.winAt) this.hold(back > 0 && back < 1 ? 'jumpUp' : back ? 'slamUp' : 'slamDown');
    }
    if (this.cue('land', this.hitAt + 0.95)) {
      sfx.land();
      fx.dust(w.x, 0, 8);
    }
  }

  onWin() {
    this.hold('slamUp');
    sfx.win();
  }

  // ------------------------------------------------------------ atardecer de desierto
  drawBackdrop(ctx, view) {
    ctx.fillStyle = this.cached('sky', view, () => {
      const g = ctx.createLinearGradient(0, 0, 0, view.groundY);
      g.addColorStop(0, '#2c1840');
      g.addColorStop(0.6, '#b4483a');
      g.addColorStop(1, '#f2a04a');
      return g;
    });
    ctx.fillRect(0, 0, view.w, view.h);
    const red = this.t >= BACK && this.t < this.hitAt ? ramp(this.t, BACK, this.hitAt) : 0;
    this.layer(ctx, view, 0.15, () => circle(ctx, '#ffd39a', 160, -120, 70, 0));
    this.layer(ctx, view, 0.3, () => {
      ctx.fillStyle = '#5a2a3c';
      ctx.beginPath();
      ctx.moveTo(-1400, 0);
      for (let x = -1400; x <= 1400; x += 100) ctx.lineTo(x, -60 - Math.abs(Math.sin(x * 0.0071)) * 140 - (x % 300 === 0 ? 40 : 0));
      ctx.lineTo(1400, 0);
      ctx.fill();
    });
    this.layer(ctx, view, 0.55, () => {
      ctx.fillStyle = '#7a3a34';
      for (const [x, wd, h] of [[-700, 220, 110], [-200, 140, 70], [380, 260, 130], [900, 180, 90]]) {
        ctx.fillRect(x - wd / 2, -h, wd, h);
        ctx.fillRect(x - wd / 2 - 20, -h, wd + 40, 14);
      }
    });
    if (red > 0) {
      ctx.fillStyle = `rgba(255,70,20,${red * 0.35})`;
      ctx.fillRect(0, 0, view.w, view.h);
    }
    this.layer(ctx, view, 1, () => {
      ctx.fillStyle = '#9a6440';
      ctx.fillRect(-1500, 0, 3000, 400);
      ctx.fillStyle = '#86553a';
      for (let i = -14; i < 14; i++) oval(ctx, '#86553a', i * 110 + 40, 30 + (i % 3) * 22, 26, 6, 0, 0);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(-1500, 0, 3000, 4);
    });
  }

  drawBack(ctx) {
    const { t, l } = this;
    // sombra que avisa
    const k = ramp(t, BACK, this.hitAt);
    if (k > 0 && t < this.hitAt) {
      ctx.fillStyle = `rgba(10,4,20,${0.25 + 0.45 * k})`;
      ctx.beginPath();
      ctx.ellipse(l.x, 2, 40 + 140 * k, 8 + 20 * k, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (t >= this.hitAt) {
      // cráter y grietas
      ctx.save();
      ctx.translate(this.to.l, 0);
      oval(ctx, '#5a3624', 0, 2, 150, 22, 0, 4);
      ctx.strokeStyle = OUTLINE;
      ctx.lineCap = 'round';
      ctx.lineWidth = 5;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + 0.2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 150, Math.sin(a) * 22);
        ctx.lineTo(Math.cos(a + 0.12) * 220, Math.sin(a + 0.12) * 34);
        ctx.lineTo(Math.cos(a - 0.05) * 290, Math.sin(a - 0.05) * 46);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawFront(ctx) {
    const { t, w, l } = this;
    if (t >= BACK && t < FALL + 0.1) {
      const s = 1 + Math.sin(t * 14) * 0.12;
      ctx.save();
      ctx.translate(l.x, this.headY() - 95);
      ctx.scale(s, s);
      text(ctx, tr('remate.meteor.alarma'), 0, 0, 70, '#ff3d5a');
      ctx.restore();
    }
    if (t >= this.hitAt) {
      // rocas del borde del cráter, delante del enterrado
      const up = Math.min(1, (t - this.hitAt) * 8);
      for (let i = 0; i < 8; i++) {
        const x = this.to.l + (i < 4 ? -1 : 1) * (70 + (i % 4) * 26);
        const h = (48 - (i % 4) * 8) * up;
        poly(ctx, i % 2 ? '#8a6a48' : '#b08a62', [[x - 18, 8], [x + (x < this.to.l ? -10 : 10), -h], [x + 18, 8]]);
      }
      // estrellitas alrededor de la cabeza que asoma
      const hy = -this.headR() * 0.75 - this.headR() * 1.1;
      for (let i = 0; i < 3; i++) {
        const a = t * 5 + (i * Math.PI * 2) / 3;
        star2(ctx, l.x + Math.cos(a) * 34, hy + Math.sin(a) * 8, a);
      }
    }
    // cae envuelto en fuego, cada vez más grande
    if (t < FALL || t >= this.hitAt) return;
    const k = prog(t, FALL, this.hitAt);
    const y = lerp(-380, -20, k * k);
    const s = lerp(0.45, 2.2, k * k);
    ctx.save();
    ctx.translate(l.x, y);
    for (let i = 5; i >= 0; i--) {
      ctx.globalAlpha = 0.6;
      circle(ctx, ['#ffd23f', '#ff8a1a', '#ff3d1a'][i % 3], Math.sin(t * 30 + i) * 8 * s, (-50 - i * 40) * s, (80 - i * 8) * s, 0);
    }
    ctx.globalAlpha = 1;
    ctx.scale(s, s);
    ctx.translate(-w.x, -w.y);
    drawFighter(ctx, w);
    ctx.restore();
  }

  /** Corte al espacio: la Tierra, estrellas y Tanque hecho meteorito. */
  drawScreen(ctx, view) {
    if (!this.inSpace()) return;
    const t = this.t;
    const close = t >= CLOSE;
    ctx.fillStyle = '#05041a';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 60; i++) {
      const x = (i * 211 + (close ? t * 900 : t * 40)) % view.w;
      const y = (i * 97) % view.h;
      ctx.fillRect(view.w - x, y, i % 7 ? 2 : 3, i % 7 ? 2 : 3);
    }
    // la Tierra
    const R = close ? view.h * 2.2 : view.h * 0.75;
    const cx = close ? view.w * 0.5 : view.w * 0.68;
    const cy = close ? view.h + R * 0.72 : view.h * 1.05;
    circle(ctx, '#6fb8ff', cx, cy, R + 14, 0);
    circle(ctx, '#2a6fd6', cx, cy, R, 5);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();
    const spin = t * 0.15;
    for (const [a, d, rx, ry] of [[0.2, 0.55, 0.32, 0.2], [1.3, 0.35, 0.22, 0.3], [2.6, 0.6, 0.3, 0.16], [3.9, 0.3, 0.2, 0.22], [5.0, 0.62, 0.26, 0.14]]) {
      oval(ctx, '#3fae5a', cx + Math.cos(a + spin) * R * d, cy + Math.sin(a + spin) * R * d * 0.9, R * rx, R * ry, a, 3);
    }
    if (close) {
      // nubes que pasan a toda velocidad
      for (let i = 0; i < 7; i++) {
        const x = ((i * 260 - t * 1400) % (view.w + 400) + view.w + 400) % (view.w + 400) - 200;
        oval(ctx, 'rgba(255,255,255,0.85)', x, view.h * (0.62 + (i % 3) * 0.1), 120, 26, 0, 0);
      }
    }
    ctx.restore();
    // Tanque, bola de fuego que cruza
    const k = close ? prog(t, CLOSE, BACK) : prog(t, SPACE, CLOSE);
    const x = close ? lerp(view.w * 0.3, view.w * 0.55, k) : lerp(view.w * 0.08, view.w * 0.5, k);
    const y = close ? lerp(view.h * 0.15, view.h * 0.55, k) : lerp(view.h * 0.12, view.h * 0.55, k);
    const s = close ? lerp(0.9, 1.6, k) : lerp(0.35, 0.6, k);
    const ang = Math.atan2(close ? 0.4 : 0.43, close ? 0.25 : 0.42);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    for (let i = 6; i >= 0; i--) {
      ctx.globalAlpha = 0.75;
      circle(ctx, ['#ffd23f', '#ff8a1a', '#ff3d1a'][i % 3], -i * 34 * s - Math.sin(t * 40 + i) * 5, 0, (70 - i * 7) * s, 0);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.rotate(t * 6);
    ctx.translate(0, 65);
    ctx.translate(-this.w.x, -this.w.y);
    drawFighter(ctx, this.w);
    ctx.restore();
    label(ctx, close ? tr('remate.meteor.entrando') : tr('remate.meteor.orbita'),24, view.h - 34, 26, '#ffffff', { align: 'left' });
  }

  /** Radar que detecta el objeto que se acerca. */
  drawIntro(ctx, view) {
    const t = this.t;
    if (t < 0.85 || t > 2.25) return;
    const k = backOut(prog(t, 0.85, 1.15));
    const out = ramp(t, 2.0, 2.25);
    const R = Math.min(150, view.w * 0.16);
    const cx = view.w * 0.3;
    const cy = view.h * 0.5;
    ctx.save();
    ctx.globalAlpha = 1 - out;
    ctx.fillStyle = 'rgba(2,14,8,0.82)';
    ctx.fillRect(0, view.h * 0.16, view.w, view.h * 0.68);
    ctx.translate(cx, cy);
    ctx.scale(k, k);
    circle(ctx, '#06321a', 0, 0, R, 6);
    ctx.strokeStyle = 'rgba(80,255,140,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const r of [R * 0.33, R * 0.66]) {
      ctx.moveTo(r, 0);
      ctx.arc(0, 0, r, 0, Math.PI * 2);
    }
    ctx.moveTo(-R, 0);
    ctx.lineTo(R, 0);
    ctx.moveTo(0, -R);
    ctx.lineTo(0, R);
    ctx.stroke();
    const a = t * 4;
    ctx.fillStyle = 'rgba(80,255,140,0.3)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, R, a - 0.7, a);
    ctx.fill();
    // el objeto: la cabeza de Tanque, que se acerca al centro
    const d = lerp(R * 0.85, R * 0.15, prog(t, 1.0, 2.1));
    face(ctx, this.w.cfg, Math.cos(-0.8) * d, Math.sin(-0.8) * d, 26, 'attack', t, 1);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = (1 - out) * ramp(t, 1.0, 1.2);
    const tx = view.w * 0.68;
    text(ctx, tr('remate.meteor.queVoy'),tx, view.h * 0.4, 76, '#ffffff', -0.05, view.w * 0.5);
    text(ctx, pj(this.w.cfg, 'finisher.name').toUpperCase(), tx, view.h * 0.53, 38, '#50ff8c', -0.05, view.w * 0.5);
    label(ctx, Math.floor(t * 3) % 2 ? tr('remate.meteor.objeto') : '', tx, view.h * 0.63, 22, '#50ff8c', { font: 'bold monospace' });
    ctx.restore();
  }

  /** Tira de sismógrafo con la aguja desatada. */
  drawTitle(ctx, view, pop) {
    const W = Math.min(620, view.w * 0.82);
    const H = 130;
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.2);
    ctx.scale(pop, pop);
    rect(ctx, '#fffaf0', -W / 2, -H / 2, W, H, 6, 5);
    ctx.strokeStyle = 'rgba(214,64,44,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = -W / 2 + 20; x < W / 2; x += 20) {
      ctx.moveTo(x, -H / 2 + 4);
      ctx.lineTo(x, H / 2 - 4);
    }
    for (let y = -H / 2 + 16; y < H / 2; y += 16) {
      ctx.moveTo(-W / 2 + 4, y);
      ctx.lineTo(W / 2 - 4, y);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(26,16,38,0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = -W / 2 + 6; x < W / 2 - 6; x += 5) {
      const amp = Math.max(4, 54 * Math.exp(-(((x + W * 0.15) / (W * 0.2)) ** 2)));
      ctx.lineTo(x, Math.sin(x * 0.9 + this.t * 30) * amp * (0.5 + Math.random() * 0.5));
    }
    ctx.stroke();
    text(ctx, tr('remate.meteor.enterrado'),0, -6, 66, '#2ec4b6', -0.03, W - 40);
    label(ctx, tr('remate.meteor.magnitud'),0, 44, 20, '#d6402c', { maxW: W - 40 });
    ctx.restore();
  }
}

function star2(ctx, x, y, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let j = 0; j < 10; j++) {
    const r = j % 2 ? 3 : 8;
    const b = (j / 10) * Math.PI * 2;
    ctx.lineTo(Math.cos(b) * r, Math.sin(b) * r);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffd23f';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.restore();
}

export default scene(Meteor);
