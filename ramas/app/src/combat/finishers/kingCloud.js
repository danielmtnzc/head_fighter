// REMATE DE ZELAKING: «El rey de la nube». Salón setentero con lámparas de lava: aro de
// humo con su cara, calada eterna y soplido que lo vuelve todo psicodélico. El rival se
// hincha como un globo, sube, revienta y baja meciéndose como una hoja hasta quedarse
// sentado y blanco. Zelaking, coronado en su trono de nubes, sigue fumando.
import { Scene, scene, OUTLINE, FONT, lerp, rand, prog, ramp, backOut, pick, text, circle, oval, rect, poly, face, sfx } from './scene.js';
import { tr, pj } from '../../i18n/index.js';
import smoke from '../specials/smoke.js';

const DRAG = 2.35;
const BLOW = 3.7;
const FLOAT = 4.6;
const LAND = 6.95; // termina de caer
const SMOKE = ['#6fd65a', '#c4f59a', '#9ee06f'];

class KingCloud extends Scene {
  static timing = { hitAt: 6.0, winAt: 7.3 };
  static bars = false;

  camera(t) {
    if (t >= DRAG && t < BLOW) return { x: this.w.x + this.dir * 20, zoom: 1.85 };
    if (t >= FLOAT && t < this.winAt) return { x: lerp(this.mid, this.to.l, 0.5), zoom: 1.05, y: -50 };
    if (t >= this.winAt) return { x: lerp(this.w.x, this.l.x, 0.35), zoom: 1.25, y: -20 };
    return null;
  }

  /** Cuánto se ha vuelto psicodélico el mundo. */
  trip() {
    return ramp(this.t, BLOW, FLOAT);
  }

  act(t) {
    const { w, l, fx, dir } = this;
    const puff = (x, y, vx, vy, size, life = 1) =>
      fx.add({ type: 'puff', x, y, vx, vy, drag: 1.8, life, max: life, size, color: pick(SMOKE), alpha: 0.7 });
    if (this.cue('ring', 0.9)) sfx.exhale();
    if (t >= DRAG && t < BLOW) {
      this.hold('smokeDrag', { prop: smoke.prop });
      if (Math.random() < 0.35) puff(w.x + dir * 40, -70, rand(-15, 25), rand(-90, -50), rand(2, 5), 0.7);
    }
    this.each('drag', DRAG + 0.15, BLOW - 0.4, 0.5, () => sfx.inhale());
    if (t >= BLOW && t < FLOAT + 0.4) {
      this.hold('smokeBlow', { prop: smoke.prop });
      for (let i = 0; i < 5; i++) puff(w.x + dir * 30, -60 + rand(-8, 8), dir * rand(260, 900), rand(-130, 90), rand(9, 20), rand(0.7, 1.1));
    }
    this.each('blow', BLOW, FLOAT, 0.3, () => {
      sfx.exhale();
      this.match.camera.shake(6);
    });
    if (t >= FLOAT + 0.4 && t < this.winAt) this.hold('callGo', { prop: smoke.prop });
    // se hincha, palidece y sube
    if (t >= BLOW + 0.25) l.paleT = 1;
    if (t >= FLOAT && t < this.hitAt) {
      const k = ramp(t, FLOAT, this.hitAt);
      this.mode = 'air';
      const s = 1 + ramp(t, FLOAT, this.hitAt - 0.15) * 0.75;
      this.fate.sx = s * (1 + Math.sin(t * 17) * 0.05 * k);
      this.fate.sy = s * (1 - Math.sin(t * 17) * 0.05 * k) * 0.85;
      this.fate.dy = -120 * k + Math.sin(t * 4) * 8;
      this.fate.rot = Math.sin(t * 3) * 0.5;
      this.fate.dx = Math.sin(t * 2.2) * 30;
    }
    this.each('inflate', FLOAT + 0.2, this.hitAt - 0.2, 0.3, () => sfx.jump());
    if (this.cue('pop', this.hitAt)) {
      const y = -130 + this.headY() * 0.7;
      fx.impact(l.x, y, 3, '#6fd65a');
      for (let i = 0; i < 30; i++) puff(l.x, y, rand(-520, 520), rand(-400, 300), rand(10, 24), rand(0.8, 1.3));
      fx.text(l.x, y - 60, tr('remate.kingCloud.plop'),'#ffffff', 70, 1.2);
      this.slam({ freeze: 0.35, flash: '#c4f59a', flashA: 0.7 });
      sfx.shotgun();
    }
    // baja meciéndose como una hoja
    if (t >= this.hitAt && t < LAND) {
      const k = prog(t, this.hitAt, LAND);
      this.mode = 'air';
      Object.assign(this.fate, {
        sx: 1.1, sy: 0.75, dy: lerp(-130, 0, k), dx: Math.sin(k * Math.PI * 3) * 70,
        rot: Math.cos(k * Math.PI * 3) * 0.6,
      });
    }
    if (this.cue('land', LAND)) {
      sfx.land();
      fx.dust(l.x, 0, 8);
      fx.text(l.x, this.headY() - 80, tr('remate.kingCloud.dondeEstoy'), '#d9f5c4', 30, 1.4, 0);
    }
    if (t >= LAND) {
      this.mode = 'idle';
      Object.assign(this.fate, { sx: 1, sy: 1, dx: 0, dy: 0, rot: 0 });
    }
  }

  onWin() {
    sfx.win();
  }

  update(dt) {
    // en el trono: calada tras calada
    if (this.t >= this.winAt) {
      this.w.y = -34;
      this.w.onGround = false;
      this.hold(Math.floor(this.t * 0.9) % 2 ? 'smokeDrag' : 'callGo', { prop: smoke.prop });
    }
    return super.update(dt);
  }

  // ------------------------------------------------------------ salón setentero
  drawBackdrop(ctx, view) {
    const t = this.t;
    const k = this.trip() * (1 - ramp(t, this.winAt + 0.3, this.end));
    ctx.fillStyle = '#2a1238';
    ctx.fillRect(0, 0, view.w, view.h);
    // papel pintado de círculos
    ctx.fillStyle = '#371a4a';
    for (let y = 30; y < view.groundY; y += 70) for (let x = (y / 70) % 2 ? 35 : 0; x < view.w + 40; x += 70) {
      ctx.beginPath();
      ctx.arc(x, y, 24, 0, Math.PI * 2);
      ctx.fill();
    }
    // lámparas de lava
    this.layer(ctx, view, 0.5, () => {
      for (const x of [-420, 430]) {
        poly(ctx, '#ffb347', [[x - 30, -60], [x + 30, -60], [x + 20, -230], [x - 20, -230]], 4);
        for (let i = 0; i < 3; i++) {
          const y = -90 - ((t * 30 + i * 50) % 130);
          oval(ctx, '#ff3d7f', x + Math.sin(t + i) * 8, y, 13 - i * 2, 17 - i * 2, 0, 0);
        }
        rect(ctx, '#c8ced8', x - 36, -60, 72, 60, 8, 4);
        rect(ctx, '#c8ced8', x - 22, -250, 44, 22, 8, 4);
      }
    });
    if (k > 0) {
      // todo se vuelve psicodélico
      ctx.save();
      ctx.globalAlpha = k * 0.85;
      const R = Math.hypot(view.w, view.h) * 0.6;
      for (let i = 11; i >= 0; i--) {
        const r = ((i / 12 + t * 0.35) % 1) * R;
        ctx.fillStyle = `hsl(${(i * 47 + t * 130) % 360} 75% 48%)`;
        ctx.beginPath();
        for (let j = 0; j <= 32; j++) {
          const a = (j / 32) * Math.PI * 2;
          const rr = r * (1 + Math.sin(a * 6 + t * 4 + i) * 0.12);
          ctx.lineTo(view.w / 2 + Math.cos(a) * rr, view.h / 2 + Math.sin(a) * rr);
        }
        ctx.fill();
      }
      ctx.restore();
    }
    this.layer(ctx, view, 1, () => {
      ctx.fillStyle = '#c8641e';
      ctx.fillRect(-1500, 0, 3000, 400);
      ctx.fillStyle = '#a84f14';
      for (let i = 0; i < 120; i++) ctx.fillRect(((i * 97) % 3000) - 1500, (i * 37) % 120, 6, 6);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(-1500, 0, 3000, 4);
    });
  }

  drawBack(ctx) {
    // trono de nubes
    const k = ramp(this.t, this.winAt - 0.5, this.winAt);
    if (k <= 0) return;
    const { w, t } = this;
    ctx.save();
    ctx.globalAlpha = k;
    for (let i = -3; i <= 3; i++) circle(ctx, i % 2 ? '#c4f59a' : '#9ee06f', w.x - this.dir * 18 + i * 20, -150 + Math.abs(i) * 18 + Math.sin(t * 3 + i) * 3, 30, 3);
    for (let i = -4; i <= 4; i++) circle(ctx, i % 2 ? '#c4f59a' : '#9ee06f', w.x + i * 30, -14 + Math.sin(t * 4 + i) * 5, 34 - Math.abs(i) * 3, 3);
    ctx.restore();
  }

  drawFront(ctx) {
    const { t, w } = this;
    const from = this.hitAt + 0.35;
    if (t < from) return;
    // la corona baja sobre su cabeza
    const k = prog(t, from, this.winAt);
    const top = w.y + this.headY(w) - this.headR(w) * 1.05;
    ctx.save();
    ctx.translate(w.x + this.dir * 3, lerp(-460, top, backOut(k)));
    ctx.rotate(Math.sin(t * 5) * 0.07);
    poly(ctx, '#ffd23f', [[-34, 0], [-40, -38], [-18, -18], [0, -46], [18, -18], [40, -38], [34, 0]], 4);
    for (const [x, y, c] of [[-40, -38, '#ff3d5a'], [0, -46, '#7df9ff'], [40, -38, '#ff3d5a'], [0, -10, '#2fbf71']]) circle(ctx, c, x, y, 6, 2.5);
    ctx.restore();
  }

  /** Aro de humo con la cara de Zelaking y letras ondulantes. */
  drawIntro(ctx, view) {
    const t = this.t;
    if (t < 0.85 || t > 2.3) return;
    const out = ramp(t, 2.05, 2.3);
    const k = ramp(t, 0.85, 1.4);
    ctx.save();
    ctx.globalAlpha = 1 - out;
    ctx.fillStyle = 'rgba(30,10,40,0.75)';
    ctx.fillRect(0, 0, view.w, view.h);
    const cx = view.w * 0.3;
    const cy = view.h * 0.5;
    const R = lerp(30, 120, k) + Math.sin(t * 5) * 4;
    for (const [lw, c] of [[46, 'rgba(158,224,111,0.35)'], [28, 'rgba(196,245,154,0.6)'], [10, 'rgba(255,255,255,0.4)']]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(cx, cy, R * 1.1, R, Math.sin(t) * 0.1, 0, Math.PI * 2);
      ctx.stroke();
    }
    face(ctx, this.w.cfg, cx, cy + 4, 72 * k, 'attack', t, 1);
    // letras que ondulan como el humo
    const str = tr('remate.kingCloud.espera');
    const size = Math.min(46, view.w * 0.045);
    ctx.font = `${size}px ${FONT}`;
    const total = ctx.measureText(str)?.width || size * str.length * 0.5;
    let x = view.w * 0.68 - total / 2;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      const wd = ctx.measureText(ch)?.width || size * 0.5;
      text(ctx, ch, x + wd / 2, cy - 30 + Math.sin(t * 5 + i * 0.6) * 10, size, `hsl(${(i * 25 + t * 160) % 360} 80% 70%)`);
      x += wd;
    }
    text(ctx, pj(this.w.cfg, 'finisher.name').toUpperCase(), view.w * 0.68, cy + 50, 34, '#c4f59a', -0.04, view.w * 0.45);
    ctx.restore();
  }

  /** Pergamino real. */
  drawTitle(ctx, view, pop) {
    const W = Math.min(500, view.w * 0.64);
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.2);
    ctx.scale(pop, pop);
    for (const s of [-1, 1]) {
      poly(ctx, '#c9a36a', [[s * (W / 2 - 30), -30], [s * (W / 2 + 50), -30], [s * (W / 2 + 30), 10], [s * (W / 2 + 50), 50], [s * (W / 2 - 30), 50]], 4);
    }
    rect(ctx, '#f3e2b8', -W / 2, -52, W, 104, 6, 5);
    rect(ctx, '#e3cc98', -W / 2, -52, W, 12, 0, 0);
    text(ctx, tr('remate.kingCloud.vivaElRey'), 0, 2, 66, '#7a2a9c', 0, W - 50);
    ctx.restore();
  }
}

export default scene(KingCloud);
