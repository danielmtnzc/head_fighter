// REMATE DE TANQUE: «El meteorito». Salta hasta salirse de la pantalla, su sombra crece
// sobre el rival y cae como un meteorito: lo deja plano y el suelo, hecho pedazos.
import { Scene, scene, OUTLINE, lerp, rand, prog, ramp, circle, poly, text, sfx } from './scene.js';
import { drawFighter } from '../../characters/fighterRenderer.js';

const JUMP = 2.9;
const FALL = 5.0;

class Meteor extends Scene {
  static timing = { hitAt: 5.7, winAt: 7.2 };
  static shout = '¡QUE VOY!';
  static title = '¡APLASTADO!';
  static colors = ['#14604f', '#8a4a16'];

  slowmo(t) {
    return t > FALL + 0.15 && t < this.hitAt ? 0.6 : 1;
  }

  camera(t) {
    if (t >= 3.4 && t < this.hitAt) return { x: this.l.x, zoom: 1.15 };
    return null;
  }

  act(t) {
    const { w, l, fx } = this;
    if (t >= 2.45 && t < JUMP) this.hold('transform');
    if (this.cue('jump', JUMP)) {
      sfx.jump();
      sfx.boom();
      fx.dust(w.x, 0, 14);
      this.match.camera.shake(12);
    }
    if (t >= JUMP && t < FALL) {
      this.hold('slamUp');
      w.onGround = false;
      w.y = -900 * ramp(t, JUMP, JUMP + 0.5);
    }
    this.each('warn', 3.7, 4.7, 0.33, () => sfx.beep());
    if (t >= 3.6 && t < this.hitAt) this.fate.dx = rand(-3, 3); // tiembla de miedo
    if (this.cue('fall', FALL)) {
      sfx.shoot();
      w.x = l.x;
    }
    this.hideWinner = t >= FALL && t < this.hitAt; // en la caída se dibuja aparte, gigante
    if (this.cue('boom', this.hitAt)) {
      this.blast({ y: -30, color: '#c9a27a', debris: ['#c9a27a', '#8a6a48', '#2ec4b6', '#ffffff'], freeze: 0.55 });
      for (let i = -5; i <= 5; i++) fx.dust(l.x + i * 55, 0, 5, Math.sign(i));
      for (const r of [200, 330, 480]) fx.ring(l.x, 0, '#fff3d0', r, 0.6, true);
      this.fate.dx = 0;
    }
    if (t >= this.hitAt && t < this.winAt) {
      // plano como una pegatina; Tanque, sentado encima
      this.fate.sy = 0.3;
      this.fate.sx = 1.75;
      const back = ramp(t, this.hitAt + 0.5, this.hitAt + 1.1);
      w.x = lerp(l.x, this.to.w, back);
      w.y = -24 * (1 - back) - Math.sin(back * Math.PI) * 120;
      w.onGround = back >= 1;
      this.hold(back > 0 && back < 1 ? 'jumpUp' : back ? 'callGo' : 'slamDown');
    }
    if (t >= this.winAt) {
      this.fate.sy = 0.3 + Math.max(0, Math.sin(t * 9)) * 0.04;
      this.fate.sx = 1.75;
    }
  }

  drawBack(ctx) {
    const { t, l } = this;
    // sombra que avisa
    const k = ramp(t, 3.5, this.hitAt);
    if (k > 0 && t < this.hitAt) {
      ctx.fillStyle = `rgba(10,4,20,${0.25 + 0.45 * k})`;
      ctx.beginPath();
      ctx.ellipse(l.x, 2, 40 + 140 * k, 8 + 20 * k, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // cráter y grietas
    if (t >= this.hitAt) {
      ctx.save();
      ctx.translate(this.to.l, 0);
      ctx.strokeStyle = OUTLINE;
      ctx.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + 0.2;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 60, Math.sin(a) * 12);
        ctx.lineTo(Math.cos(a + 0.12) * 140, Math.sin(a + 0.12) * 26);
        ctx.lineTo(Math.cos(a - 0.05) * 220, Math.sin(a - 0.05) * 38);
        ctx.stroke();
      }
      for (let i = 0; i < 10; i++) {
        const x = (i < 5 ? -1 : 1) * (100 + (i % 5) * 28);
        const h = (62 - (i % 5) * 9) * Math.min(1, (t - this.hitAt) * 8);
        poly(ctx, i % 2 ? '#8a6a48' : '#b08a62', [[x - 16, 6], [x + (x < 0 ? -12 : 12), -h], [x + 18, 6]]);
      }
      ctx.restore();
    }
  }

  drawFront(ctx) {
    const { t, w, l } = this;
    if (t >= 3.5 && t < FALL) {
      const s = 1 + Math.sin(t * 14) * 0.12;
      ctx.save();
      ctx.translate(l.x, this.headY() - 90);
      ctx.scale(s, s);
      text(ctx, '¡!', 0, 0, 70, '#ff3d5a');
      ctx.restore();
    }
    if (!this.hideWinner) return;
    // cae envuelto en fuego, cada vez más grande
    const k = prog(t, FALL, this.hitAt);
    const y = lerp(-520, -20, k * k);
    const s = lerp(1.4, 2.5, k);
    ctx.save();
    ctx.translate(l.x, y);
    for (let i = 5; i >= 0; i--) {
      ctx.globalAlpha = 0.55;
      circle(ctx, ['#ffd23f', '#ff8a1a', '#ff3d1a'][i % 3], Math.sin(t * 30 + i) * 8, -80 * s * 0.6 - i * 42, 78 - i * 8, 0);
    }
    ctx.globalAlpha = 1;
    ctx.scale(s, s);
    ctx.translate(-w.x, -w.y);
    drawFighter(ctx, w);
    ctx.restore();
  }
}

export default scene(Meteor);
