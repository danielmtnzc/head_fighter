// REMATE DE MOGAILES: «Los primos al completo». Un tebeo: página de viñetas de presentación,
// fondo de trama de puntos, cartelas amarillas y marco blanco. Los primos llegan en
// estampida, se monta la nube de pelea, lo mantean con una manta... y a la tercera lo
// sueltan para posar en la foto de familia, que sale como una polaroid. El rival, de morros.
import { Scene, scene, OUTLINE, FONT, lerp, rand, prog, ramp, backOut, pick, text, label, shape, circle, rect, star, face, sfx } from './scene.js';
import { tr, pj } from '../../i18n/index.js';

const CHARGE = 2.6;
const CLOUD = 3.5;
const TOSS = 4.95;
const HOP = 0.55;
const DROP = 6.75; // cae de morros
const CREW = 8;
const CAPTIONS = [
  [2.45, 3.45, tr('remate.familyBrawl.llegan')],
  [3.5, 4.9, tr('remate.familyBrawl.seLio')],
  [4.95, 6.6, tr('remate.familyBrawl.yDeTres')],
];

class FamilyBrawl extends Scene {
  static timing = { hitAt: TOSS + HOP * 2, winAt: 7.25 };
  static bars = false;

  camera(t) {
    if (t >= CLOUD && t < TOSS) return { x: this.l.x, zoom: 1.35 };
    if (t >= TOSS && t < this.winAt) return { x: this.l.x - this.dir * 40, zoom: 1.0, y: -40 };
    if (t >= this.winAt) return { x: lerp(this.w.x, this.l.x, 0.35), zoom: 1.05 };
    return null;
  }

  act(t) {
    const { w, l, fx, dir } = this;
    const crew = w.cfg.special.params.crew;
    if (t >= 2.25 && t < CHARGE) this.hold('callWind');
    if (this.cue('whistle', 2.3)) {
      sfx.whistle();
      for (let i = 0; i < CREW; i++) {
        const side = i % 2 ? 1 : -1;
        const f = this.extra({ mod: crew[i % crew.length], x: this.mid + side * (640 + Math.floor(i / 2) * 60), facing: -side, anim: 'headRun' });
        f.side0 = side;
        f.i = i;
      }
    }
    if (t >= CHARGE && t < this.winAt) this.hold('callGo');
    for (const f of this.extras) {
      const side = f.side0;
      f.hidden = false;
      f.behind = false;
      if (t < CLOUD) {
        const goal = this.to.l + side * 30;
        const k = prog(t, CHARGE - 0.2 + f.i * 0.03, CLOUD + 0.1);
        f.x = lerp(this.mid + side * (640 + Math.floor(f.i / 2) * 60), goal, k);
        f.walkPhase += 0.45;
      } else if (t < TOSS) {
        // dentro de la nube asoman de vez en cuando
        f.hidden = f.i > 4;
        const a = t * 7 + f.i * 1.1;
        f.x = this.to.l + Math.cos(a) * 85;
        f.y = -35 + Math.sin(a * 1.4) * 45;
        f.facing = -Math.sign(Math.cos(a)) || 1;
        f.anim = Math.floor(a * 2) % 2 ? 'flurryA' : 'kickHit';
      } else if (t < this.hitAt) {
        // sujetan la manta, cuatro a cada lado
        const slot = side * (52 + Math.floor(f.i / 2) * 30);
        f.x = this.to.l + slot;
        f.y = 0;
        f.facing = -side;
        f.behind = Math.floor(f.i / 2) % 2 === 1;
        const up = (t - TOSS) % HOP < HOP * 0.3;
        f.anim = up ? 'slamUp' : 'callWind';
      } else {
        // sueltan la manta y corren a la foto
        const slot = w.x + side * (95 + Math.floor(f.i / 2) * 40);
        const k = ramp(t, this.hitAt, this.hitAt + 0.7);
        f.x = lerp(this.to.l + side * (52 + Math.floor(f.i / 2) * 30), slot, k);
        f.y = 0;
        f.facing = k < 1 ? Math.sign(slot - f.x) || 1 : -side;
        f.walkPhase += 0.4;
        f.anim = k < 1 ? 'headRun' : 'win';
        f.expr = 'win';
        f.behind = true;
        f.scale = 0.88;
      }
      f.onGround = f.y >= 0;
    }
    if (this.cue('crash', CLOUD)) {
      fx.impact(this.to.l, -70, 3, '#3d6bff');
      this.slam({ freeze: 0.15, shake: 20 });
    }
    if (t >= CLOUD && t < TOSS) this.fate.alpha = 0;
    this.each('punch', CLOUD, TOSS - 0.1, 0.13, (i) => {
      this.bonk({
        x: this.to.l + rand(-100, 100), y: rand(-160, -20), color: pick(['#ff3d5a', '#ffd23f', '#3d6bff']), freeze: 0, flash: 0,
        word: i % 2 === 0 ? pick([tr('remate.familyBrawl.pum'), tr('remate.familyBrawl.toma'), tr('remate.familyBrawl.ay'), tr('remate.familyBrawl.plaf'), tr('remate.familyBrawl.catapum')]) : '', sound: true,
      });
    });
    // manteo: dos botes y el tercero, sin manta
    if (t >= TOSS && t < DROP) {
      this.fate.alpha = 1;
      this.mode = 'air';
      const n = Math.floor((t - TOSS) / HOP);
      const k = ((t - TOSS) % HOP) / HOP;
      if (n < 2) {
        this.fate.dy = -60 - Math.sin(k * Math.PI) * (n ? 170 : 115);
      } else {
        const k3 = prog(t, this.hitAt, DROP);
        this.fate.dy = lerp(-60, 0, k3) - 900 * k3 * (1 - k3);
      }
      this.fate.rot = (t - TOSS) * 9 * dir;
    }
    this.each('hop', TOSS, TOSS + HOP * 2, HOP, (i) => {
      sfx.jump();
      fx.text(l.x, -300, [tr('remate.familyBrawl.una'), tr('remate.familyBrawl.dos'), tr('remate.familyBrawl.yTres')][i], '#ffd23f', 54, 0.6, 0);
    });
    if (this.cue('throw', this.hitAt)) {
      fx.text(this.w.x, -250, tr('remate.familyBrawl.foto'), '#ffffff', 50, 0.9);
      sfx.shoot();
    }
    if (this.cue('plaf', DROP)) {
      fx.dust(l.x, 0, 16);
      fx.text(l.x, -120, tr('remate.familyBrawl.plaf'), '#ff3d5a', 64, 1, 0);
      this.match.camera.shake(22);
      this.freeze = 0.2;
      sfx.boom();
    }
    if (t >= DROP) {
      this.mode = 'ko';
      Object.assign(this.fate, { dy: 0, rot: 0, alpha: 1 });
    }
  }

  onWin() {
    this.release();
    this.w.state = 'win';
    this.fx.flash('#ffffff', 1);
    sfx.glass();
    sfx.win();
  }

  // ------------------------------------------------------------ tebeo
  drawBackdrop(ctx, view) {
    ctx.fillStyle = '#7fd3ff';
    ctx.fillRect(0, 0, view.w, view.h);
    // trama de puntos (se pinta una vez y se reutiliza)
    const dots = this.cached('dots', view, () => {
      const c = document.createElement('canvas');
      c.width = view.w;
      c.height = view.h;
      const g = c.getContext('2d');
      g.fillStyle = 'rgba(255,255,255,0.55)';
      for (let y = 0; y < view.h; y += 14) {
        for (let x = (y / 14) % 2 ? 7 : 0; x < view.w; x += 14) {
          g.beginPath();
          g.arc(x, y, 3.2 * (1 - y / view.h) + 0.6, 0, Math.PI * 2);
          g.fill();
        }
      }
      return c;
    });
    ctx.drawImage(dots, 0, 0);
    // calle de barrio con contornos gruesos
    this.layer(ctx, view, 0.55, () => {
      const colors = ['#ffcf6e', '#ff8a7a', '#9be08f', '#f4f0e6', '#c9a7ff'];
      for (let i = -9; i < 9; i++) {
        const x = i * 150;
        const h = 170 + ((i * 7919) % 4 + 4) % 4 * 40;
        rect(ctx, colors[(i + 20) % 5], x, -h, 140, h, 0, 5);
        for (let y = -h + 24; y < -50; y += 54) for (const wx of [20, 82]) rect(ctx, '#3d6bff', x + wx, y, 38, 34, 3, 3);
        rect(ctx, '#7a4b2e', x + 52, -60, 36, 60, 2, 3);
      }
    });
    this.layer(ctx, view, 1, () => {
      ctx.fillStyle = '#c8c3ba';
      ctx.fillRect(-1500, 0, 3000, 400);
      ctx.fillStyle = '#a9a49b';
      for (let x = -1500; x < 1500; x += 100) ctx.fillRect(x, 0, 5, 40);
      ctx.fillRect(-1500, 40, 3000, 5);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(-1500, 0, 3000, 5);
    });
  }

  drawFront(ctx) {
    const { t } = this;
    // manta
    if (t >= TOSS - 0.05 && t < this.hitAt + 0.15) {
      const k = ((t - TOSS) % HOP) / HOP;
      const sag = t < this.hitAt ? (k < 0.12 || k > 0.9 ? 22 : 6) : 30;
      const x = this.to.l;
      const half = 52 + 3 * 30 + 10;
      shape(ctx, '#d63c3c', () => {
        ctx.moveTo(x - half, -62);
        ctx.quadraticCurveTo(x, -62 + sag * 2, x + half, -62);
        ctx.lineTo(x + half, -48);
        ctx.quadraticCurveTo(x, -48 + sag * 2, x - half, -48);
        ctx.closePath();
      });
      ctx.fillStyle = '#ffffff';
      for (let i = -3; i <= 3; i++) ctx.fillRect(x + i * 30 - 3, -58 + sag * (1 - (i / 4) ** 2), 6, 6);
    }
    if (t < CLOUD || t >= TOSS) return;
    const grow = Math.min(1, (t - CLOUD) * 6);
    ctx.save();
    ctx.translate(this.to.l, -75);
    ctx.scale(grow, grow);
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * Math.PI * 2 + t * 4;
      circle(ctx, '#f4eee2', Math.cos(a) * 82, Math.sin(a) * 52, 40 + Math.sin(t * 17 + i * 3) * 9, 4);
    }
    circle(ctx, '#f4eee2', 0, 0, 92, 0);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + Math.floor(t * 9) * 0.8;
      const r = 90 + (i % 2) * 32;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r * 0.65;
      if (i % 3 === 0) star(ctx, x, y, 22, 9, 5, '#ffd23f', t * 5);
      else circle(ctx, i % 3 === 1 ? '#f2c3a2' : '#e9edf2', x, y, 14);
    }
    text(ctx, '¡#@*!',Math.sin(t * 23) * 12, Math.cos(t * 19) * 8, 40, '#ff3d5a', Math.sin(t * 9) * 0.2);
    ctx.restore();
  }

  /** Cartelas amarillas de narrador. */
  drawScreen(ctx, view) {
    const t = this.t;
    for (const [a, b, str] of CAPTIONS) {
      if (t < a || t >= b) continue;
      const k = backOut(prog(t, a, a + 0.2));
      ctx.save();
      ctx.translate(30, 34);
      ctx.scale(k, k);
      ctx.font = `30px ${FONT}`;
      const wd = (ctx.measureText(str)?.width || 300) + 36;
      rect(ctx, '#ffe45c', 0, 0, wd, 50, 0, 4);
      label(ctx, str, 18, 26, 30, OUTLINE, { align: 'left' });
      ctx.restore();
    }
  }

  /** Marco de página de tebeo. */
  drawFrame(ctx, view) {
    const m = 12;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, view.w, m);
    ctx.fillRect(0, view.h - m, view.w, m);
    ctx.fillRect(0, 0, m, view.h);
    ctx.fillRect(view.w - m, 0, m, view.h);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 5;
    ctx.strokeRect(m, m, view.w - m * 2, view.h - m * 2);
  }

  /** Página de presentación con tres viñetas. */
  drawIntro(ctx, view) {
    const t = this.t;
    if (t < 0.85 || t > 2.3) return;
    const out = ramp(t, 2.05, 2.3);
    ctx.save();
    ctx.globalAlpha = 1 - out;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, view.w, view.h);
    const g = 14;
    const W = view.w - g * 2;
    const H = view.h - g * 2;
    const A = { x: g, y: g, w: W * 0.46, h: H };
    const B = { x: g * 2 + W * 0.46, y: g, w: W * 0.54 - g, h: H * 0.5 - g / 2 };
    const C = { x: B.x, y: g + H * 0.5 + g / 2, w: B.w, h: H * 0.5 - g / 2 };
    const panel = (p, at, color, fn) => {
      const k = backOut(prog(t, at, at + 0.25));
      if (k <= 0) return;
      ctx.save();
      ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
      ctx.scale(k, k);
      ctx.beginPath();
      ctx.rect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.save();
      ctx.clip();
      fn(p.w, p.h);
      ctx.restore();
      ctx.lineWidth = 6;
      ctx.strokeStyle = OUTLINE;
      ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    };
    panel(A, 0.85, '#3d6bff', (pw, ph) => {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(0, ph * 0.12);
        ctx.lineTo(Math.cos(a) * pw, ph * 0.12 + Math.sin(a) * pw);
        ctx.stroke();
      }
      face(ctx, this.w.cfg, 0, ph * 0.14, Math.min(110, pw * 0.3), 'attack', t, 1);
      // bocadillo
      const by = -ph * 0.3;
      shape(ctx, '#ffffff', () => {
        ctx.ellipse(0, by, pw * 0.42, 52, 0, 0, Math.PI * 2);
        ctx.moveTo(-10, by + 46);
        ctx.lineTo(10, by + 90);
        ctx.lineTo(24, by + 44);
      }, 4);
      text(ctx, tr('remate.familyBrawl.primosVenid'), 0, by, 40, '#ff3d5a', -0.04, pw * 0.74);
    });
    panel(B, 1.15, '#ffcf6e', (pw, ph) => {
      const crew = this.w.cfg.special.params.crew;
      for (let i = 0; i < 4; i++) {
        const base = this.w.cfg;
        const mod = crew[i];
        const cfg = { ...base, head: { ...base.head, art: { ...base.head.art, ...mod.art } } };
        const x = -pw * 0.36 + i * pw * 0.24 + Math.sin(t * 14 + i) * 3;
        ctx.strokeStyle = 'rgba(26,16,38,0.4)';
        ctx.lineWidth = 4;
        for (let j = 0; j < 3; j++) {
          ctx.beginPath();
          ctx.moveTo(x - 50 - j * 8, -10 + j * 16);
          ctx.lineTo(x - 90 - j * 8, -10 + j * 16);
          ctx.stroke();
        }
        face(ctx, cfg, x, 10, Math.min(44, pw * 0.1), 'attack', t + i, 1);
      }
      label(ctx, tr('remate.familyBrawl.mientras'), -pw / 2 + 12, -ph / 2 + 22, 22, OUTLINE, { align: 'left', maxW: pw - 24 });
    });
    panel(C, 1.45, '#ff3d5a', (pw, ph) => {
      star(ctx, 0, 0, Math.min(pw, ph * 1.6) * 0.42, Math.min(pw, ph * 1.6) * 0.26, 14, '#ffe45c', t);
      text(ctx, tr('remate.familyBrawl.vamos'), 0, -6, Math.min(70, pw * 0.16), '#ff3d5a', -0.08);
      label(ctx, pj(this.w.cfg, 'finisher.name').toUpperCase(), 0, ph * 0.33, 22, '#ffffff', { maxW: pw * 0.8 });
    });
    ctx.restore();
  }

  /** La foto de familia: una polaroid. */
  drawTitle(ctx, view, pop, alpha) {
    const m = Math.min(70, view.w * 0.07);
    const bottom = 120;
    ctx.save();
    ctx.translate(view.w / 2, view.h / 2);
    ctx.rotate(-0.025);
    const s = lerp(1.15, 1, pop > 1 ? 1 : pop);
    ctx.scale(s, s);
    const W = view.w - m * 1.4;
    const H = view.h - m * 0.6;
    ctx.beginPath();
    ctx.rect(-W / 2, -H / 2, W, H);
    ctx.rect(W / 2 - m * 0.6, -H / 2 + m * 0.6, -(W - m * 1.2), H - m * 0.6 - bottom);
    ctx.fillStyle = '#fbfaf5';
    ctx.fill('evenodd');
    ctx.lineWidth = 4;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    text(ctx, tr('remate.familyBrawl.familia'), 0, H / 2 - bottom / 2, 64, '#3d6bff', -0.04, W * 0.6);
    ctx.restore();
  }
}

export default scene(FamilyBrawl);
