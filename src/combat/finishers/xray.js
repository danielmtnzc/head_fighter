// REMATE DE PIPO: «La radiografía». En la consulta del hospital: historia clínica en la
// carpeta, la rodilla se vuelve de acero, rodillazo volador a cámara lenta, la placa en el
// negatoscopio enseña las costillas partiéndose, el monitor se vuelve loco y el rival acaba
// escayolado de arriba abajo y con muletas.
import { Scene, scene, OUTLINE, lerp, rand, prog, ramp, backOut, text, label, circle, rect, poly, star, face, sfx } from './scene.js';
import { tr, pj } from '../../i18n/index.js';

const MORPH = 2.55;
const LEAP = 3.4;
const DIVE = 4.35;
const PLATE = 0.35; // espera hasta que aparece la radiografía
const CAST = 6.75; // sale escayolado

class Xray extends Scene {
  static timing = { hitAt: 5.0, winAt: 7.5 };

  slowmo(t) {
    return t > DIVE + 0.2 && t < this.hitAt ? 0.45 : 1;
  }

  camera(t) {
    if (t >= MORPH - 0.2 && t < LEAP) return { x: this.w.x + this.dir * 20, zoom: 1.8 };
    if (t >= LEAP && t < this.hitAt) return { x: this.mid - this.dir * 40, zoom: 1.12 };
    if (t >= this.hitAt && t < this.winAt) return { x: this.mid + this.dir * 20, zoom: 1.2 };
    return null;
  }

  act(t) {
    const { w, l, fx, dir } = this;
    if (this.cue('paper', 0.9)) sfx.swing();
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
      fx.impact(l.x, this.headY() + 25, 3, '#cfe8ff');
      for (const c of ['#cfe8ff', '#8794a3', '#ffffff']) fx.debris(l.x, this.headY(), 10, c, 800);
      this.slam({ freeze: 0.3 });
      sfx.shotgun();
    }
    // tras la radiografía, Pipo aterriza
    if (t >= this.hitAt && t < this.winAt) {
      w.x = this.to.l - dir * 150;
      w.y = 0;
      w.onGround = true;
      this.hold('callGo');
    }
    if (t >= this.hitAt && t < CAST) {
      this.mode = 'hurt';
      this.fate.rot = dir * 0.3;
      this.fate.dx = dir * 25;
    }
    this.each('alarm', this.hitAt + 0.2, CAST, 0.18, () => sfx.beep());
    if (this.cue('cast', CAST)) {
      fx.flash('#ffffff', 0.9);
      fx.dust(l.x, 0, 10);
      sfx.hit(2);
      fx.text(l.x, this.headY() - 90, tr('remate.xray.escayola'), '#ffffff', 44, 1);
    }
    if (t >= CAST) {
      // escayolado entero, tieso y tambaleándose sobre las muletas
      this.mode = 'idle';
      this.fate.rot = Math.sin(t * 2.6) * 0.05;
      this.fate.dx = 0;
      this.fate.tint = '#f1eee4';
    }
  }

  onWin() {
    // posa enseñando la rodilla de acero
    this.hold('kneeWind');
    sfx.win();
  }

  // ------------------------------------------------------------ consulta
  drawBackdrop(ctx, view) {
    ctx.fillStyle = '#cfe9e0';
    ctx.fillRect(0, 0, view.w, view.h);
    this.layer(ctx, view, 0.6, () => {
      ctx.fillStyle = '#a7d6c8';
      ctx.fillRect(-1500, -130, 3000, 130);
      rect(ctx, '#e8f2ef', -1500, -142, 3000, 12, 0, 3);
      // negatoscopio con placas
      for (const x of [-560, 520]) {
        rect(ctx, '#dfe6ee', x - 120, -380, 240, 170, 8, 4);
        rect(ctx, '#f4fbff', x - 108, -368, 216, 146, 4, 2);
        for (const s of [-1, 1]) {
          rect(ctx, '#1b3a52', x + s * 54 - 46, -360, 92, 130, 4, 2);
          ctx.strokeStyle = '#bfeaff';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(x + s * 54, -350);
          ctx.lineTo(x + s * 54, -240);
          ctx.stroke();
          circle(ctx, '#bfeaff', x + s * 54, -330, 14, 0);
        }
      }
      // puerta con ventanuco y cartel
      rect(ctx, '#7fb3c9', -90, -330, 180, 330, 6, 4);
      circle(ctx, '#d8f0ff', 0, -250, 30, 4);
      rect(ctx, '#ffffff', -70, -420, 140, 40, 6, 3);
      label(ctx, tr('remate.xray.silencio'),0, -399, 24, '#d6402c');
    });
    this.layer(ctx, view, 1, () => {
      ctx.fillStyle = '#e4e9ec';
      ctx.fillRect(-1500, 0, 3000, 400);
      ctx.fillStyle = '#cfd6db';
      for (let x = -1500; x < 1500; x += 70) ctx.fillRect(x, 0, 3, 400);
      ctx.fillRect(-1500, 40, 3000, 3);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(-1500, 0, 3000, 4);
    });
  }

  /** Monitor de constantes junto al rival. */
  drawBack(ctx) {
    const t = this.t;
    const x = this.to.l + this.dir * 130;
    const crazy = t >= this.hitAt;
    ctx.save();
    ctx.translate(x, 0);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, -150);
    ctx.lineTo(0, -8);
    ctx.moveTo(-30, -6);
    ctx.lineTo(30, -6);
    ctx.stroke();
    rect(ctx, crazy && Math.floor(t * 6) % 2 ? '#d6402c' : '#4a5563', -66, -250, 132, 104, 10, 4);
    rect(ctx, '#0c1a14', -56, -240, 112, 70, 4, 2);
    ctx.strokeStyle = crazy ? '#ff6a5a' : '#50ff8c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const speed = crazy ? 5 : 1.4;
    for (let i = 0; i <= 50; i++) {
      const px = -52 + i * 2.08;
      const ph = (i / 50 + t * speed) % 0.5;
      const y = ph > 0.2 && ph < 0.26 ? (ph < 0.23 ? -28 : 22) : 0;
      ctx.lineTo(px, -205 + y * (crazy ? 1.2 : 0.8));
    }
    ctx.stroke();
    label(ctx, crazy ? '♥ 220' : '♥ 72', 0, -160, 18, '#ffffff');
    ctx.restore();
  }

  drawFront(ctx) {
    const { t, w, l, dir } = this;
    // destello en la rodilla de acero
    if ((t >= MORPH && t < LEAP) || t >= this.winAt) {
      const r = 14 + Math.abs(Math.sin(t * 9)) * 26;
      star(ctx, w.x + dir * 34, -46, r, r * 0.14, 4, '#ffffff', t * 2, 2);
    }
    if (t >= CAST) {
      // muletas y tiritas
      const hy = this.headY();
      const r = this.headR();
      ctx.lineCap = 'round';
      for (const s of [-1, 1]) {
        const x = l.x + s * 38 + Math.sin(t * 2.6) * 6;
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x - s * 6, -70);
        ctx.stroke();
        ctx.strokeStyle = '#b9c0c9';
        ctx.lineWidth = 5;
        ctx.stroke();
        rect(ctx, '#8794a3', x - s * 6 - 14, -78, 28, 9, 4, 2.5);
      }
      for (const [dx, dy, a] of [[-0.35, -0.45, 0.6], [0.3, 0.15, -0.5]]) {
        ctx.save();
        ctx.translate(l.x + dx * r, hy + dy * r);
        ctx.rotate(a);
        rect(ctx, '#f2b896', -r * 0.35, -r * 0.1, r * 0.7, r * 0.2, 4, 2);
        ctx.rotate(Math.PI / 2);
        rect(ctx, '#f2b896', -r * 0.35, -r * 0.1, r * 0.7, r * 0.2, 4, 2);
        ctx.restore();
      }
    }
  }

  /** La placa en el negatoscopio: huesos del rival y la rodilla de acero entrando. */
  drawScreen(ctx, view) {
    const from = this.hitAt + PLATE;
    const to = CAST - 0.05;
    if (this.t < from || this.t >= to) return;
    const k = backOut(prog(this.t, from, from + 0.3));
    const hit = ramp(this.t, from + 0.25, from + 0.65);
    const broken = hit >= 1;
    if (broken && this.cue('crunch', from + 0.65)) {
      sfx.glass();
      this.match.camera.shake(14);
    }
    ctx.fillStyle = `rgba(6,20,30,${0.5 * k})`;
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.5);
    const s = Math.min(1, view.h / 470) * k;
    ctx.scale(s, s);
    rect(ctx, '#dfe6ee', -225, -190, 450, 380, 18, 6);
    rect(ctx, '#06243a', -205, -170, 410, 340, 8, 3);
    const bone = '#bfeaff';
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
    const kx = lerp(-190, -30, hit * hit);
    rect(ctx, '#8794a3', kx - 150, 18, 140, 36, 16);
    circle(ctx, '#c3ced9', kx, 36, 40);
    circle(ctx, '#ffffff', kx - 12, 24, 12, 0);
    if (broken) {
      star(ctx, 6, 36, 62 + Math.sin(this.t * 30) * 6, 24, 11, '#ffd23f');
      text(ctx, tr('remate.xray.crac'),6, 38, 38, '#ff3d5a', -0.15);
    }
    label(ctx, this.l.cfg.name.toUpperCase(), -190, -150, 20, '#bfeaff', { align: 'left' });
    label(ctx, tr('remate.xray.r'), 180, -150, 22, '#bfeaff');
    ctx.restore();
  }

  /** La carpeta con la historia clínica. */
  drawIntro(ctx, view) {
    const t = this.t;
    if (t < 0.85 || t > 2.25) return;
    const inn = 1 - backOut(prog(t, 0.85, 1.2));
    const out = ramp(t, 2.0, 2.25);
    const W = Math.min(430, view.w * 0.5);
    const H = view.h * 0.76;
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.52 + inn * view.h + out * view.h);
    ctx.rotate(0.04);
    rect(ctx, '#a8763e', -W / 2, -H / 2, W, H, 16, 5);
    rect(ctx, '#ffffff', -W / 2 + 18, -H / 2 + 30, W - 36, H - 46, 4, 3);
    rect(ctx, '#b9c0c9', -60, -H / 2 - 12, 120, 40, 8, 4);
    ctx.fillStyle = '#cfe8ff';
    for (let y = -H / 2 + 100; y < H / 2 - 20; y += 26) ctx.fillRect(-W / 2 + 30, y, W - 60, 2);
    label(ctx, tr('remate.xray.historia'),0, -H / 2 + 62, 30, '#1f4d78');
    // foto del paciente
    ctx.save();
    ctx.translate(-W / 2 + 95, -H / 2 + 165);
    ctx.rotate(-0.08);
    rect(ctx, '#ffffff', -60, -62, 120, 140, 3, 3);
    rect(ctx, '#4f8fc0', -50, -52, 100, 100, 0, 0);
    face(ctx, this.w.cfg, 0, -2, 42, 'attack', t, 1);
    ctx.restore();
    const tx = W * 0.14;
    label(ctx, tr('remate.xray.paciente'),tx, -H / 2 + 120, 20, '#8794a3', { maxW: W * 0.5 });
    label(ctx, this.l.cfg.name.toUpperCase(), tx, -H / 2 + 148, 28, OUTLINE, { maxW: W * 0.5 });
    label(ctx, tr('remate.xray.tratamiento'),tx, -H / 2 + 186, 20, '#8794a3', { maxW: W * 0.5 });
    label(ctx, pj(this.w.cfg, 'finisher.name').toUpperCase(), tx, -H / 2 + 214, 24, '#1f4d78', { maxW: W * 0.5 });
    text(ctx, tr('remate.xray.ahiVa'), 0, H * 0.22, 40, '#d6402c', -0.06, W - 40);
    ctx.restore();
  }

  /** Parte médico con la cruz. */
  drawTitle(ctx, view, pop) {
    const W = Math.min(520, view.w * 0.68);
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.2);
    ctx.scale(pop, pop);
    rect(ctx, '#ffffff', -W / 2, -62, W, 124, 12, 6);
    const cx = -W / 2 + 64;
    rect(ctx, '#d6402c', cx - 14, -40, 28, 80, 4, 3);
    rect(ctx, '#d6402c', cx - 40, -14, 80, 28, 4, 3);
    ctx.fillStyle = '#d6402c';
    ctx.fillRect(cx - 12, -12, 24, 24);
    text(ctx, tr('remate.xray.clonc'),50, -10, 70, '#4f8fc0', -0.04, W - 160);
    label(ctx, tr('remate.xray.marcador', { nombre: this.l.cfg.name.toUpperCase() }),50, 40, 20, '#8794a3', { maxW: W - 160 });
    ctx.restore();
  }
}

export default scene(Xray);
