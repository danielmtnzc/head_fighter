// REMATE DE ROMY: «Servicio militar». Patio de cuartel al atardecer con molinos, toro en la loma,
// banderas, jamones y botijo. Romy toca la corneta y anuncia la mili; una maquinilla rapa al
// rival, que aparece de recluta; Romy le grita y el recluta se pone a barrer a toda prisa
// mientras Romy saluda junto a la bandera. ¡A TRABAJAR, CHARO!
import { Scene, scene, OUTLINE, lerp, prog, ramp, window01, text, label, circle, rect, poly, oval, sfx } from './scene.js';
import { drawFlag } from '../../characters/mounts.js';
import { SpeechBubble } from '../specials/bubble.js';
import { tone, noise } from '../../engine/audio.js';
import { tr } from '../../i18n/index.js';

const BUGLE = 0.9;
const SAY = 2.3; // «¡Te vas a la mili!»
const SHAVE = [3.1, 4.2];
const POOF = 4.3;
const ORDER = 5.6; // el grito (golpe definitivo)
const WORK = 6.2;
const STENCIL = "'Black Ops One', Impact, sans-serif";
const RYE = "'Rye', Georgia, serif";

/** Corneta hacia +x desde la mano. */
function bugle(ctx) {
  ctx.save();
  ctx.lineJoin = 'round';
  rect(ctx, '#e0ac2b', -4, -4, 34, 8, 3, 2.5);
  poly(ctx, '#ffd23f', [[30, -5], [50, -15], [50, 15], [30, 5]], 2.5);
  oval(ctx, '#c1121f', 12, 11, 5, 8, 0, 2);
  ctx.restore();
}

/** Escoba que cuelga de la mano. */
function broom(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineJoin = 'round';
  rect(ctx, '#b98a4e', -3, -34, 6, 78, 3, 2.5);
  poly(ctx, '#e8c15a', [[-10, 42], [10, 42], [20, 70], [-20, 70]], 2.5);
  rect(ctx, '#c1121f', -11, 40, 22, 7, 2, 2);
  ctx.restore();
}

function ham(ctx, x, y) {
  rect(ctx, '#e8e1cf', x - 1.5, y - 22, 3, 24, 0, 1);
  rect(ctx, '#f0d9a8', x - 5, y, 10, 16, 3, 2);
  oval(ctx, '#8c3b24', x, y + 40, 18, 28, 0, 3);
  poly(ctx, '#ffd23f', [[x - 8, y + 34], [x + 8, y + 34], [x, y + 50]], 2);
}

class Military extends Scene {
  static timing = { hitAt: ORDER, winAt: 7.8 };
  static outro = 2.1;
  static spread = [190, 140];

  camera(t) {
    if (t >= BUGLE && t < SHAVE[0]) return { x: this.w.x + this.dir * 50, zoom: 1.45 };
    if (t >= SHAVE[0] && t < ORDER - 0.4) return { x: this.to.l - this.dir * 30, zoom: 1.5 };
    if (t >= ORDER - 0.4 && t < WORK + 0.3) return { x: this.w.x + this.dir * 90, zoom: 1.05 };
    if (t >= WORK + 0.3) return { x: this.mid, zoom: 1.05 };
    return null;
  }

  /** El rival rapado y de uniforme. */
  recruit() {
    const base = this.l.cfg;
    const keep = (base.head.art?.extra || []).filter((e) => !['headband', 'sweatband', 'drillCap', 'earbud'].includes(e));
    return this.extra({
      base,
      mod: {
        art: { hair: 'shaved', extra: keep },
        body: { shirt: '#5c6b34', shorts: '#4a5628', shoes: '#1d1b18', detail: 'crew', detailColor: '#384220', socks: null, sleeveless: false, kneeBrace: null },
      },
      x: this.l.x, facing: -this.dir, anim: 'hurt', expr: 'hurt',
    });
  }

  act(t, dt) {
    const { w, l, fx, dir } = this;
    if (t >= BUGLE && t < SAY) this.hold('itemWind', { prop: bugle });
    if (this.cue('bugle', BUGLE + 0.2)) [392, 523, 659, 523, 659, 784].forEach((f, i) => tone({ type: 'sawtooth', f, dur: 0.13, vol: 0.07, delay: i * 0.12 }));
    if (t >= SAY && t < SHAVE[1]) this.hold('callGo');
    if (this.cue('say', SAY)) this.bubble = new SpeechBubble(w, tr('remate.military.teVas'), 1.3);
    if (t >= SHAVE[0] && t < POOF) {
      this.mode = 'hurt';
      this.fate.dx = Math.sin(t * 40) * 2;
    }
    this.each('buzz', SHAVE[0], SHAVE[1], 0.1, () => {
      tone({ type: 'sawtooth', f: 110, f2: 130, dur: 0.1, vol: 0.09 });
      fx.debris(l.x, this.headY() - 20, 4, l.cfg.head.art?.hairColor || '#3a2a1a', 200);
    });
    if (this.cue('zas', SHAVE[0] + 0.2)) fx.text(l.x, this.headY() - 95, tr('remate.military.rapado'), '#ffffff', 40, 0.7, -0.08);
    if (this.cue('poof', POOF)) {
      this.hideLoser = true;
      this.rookie = this.recruit();
      fx.flash('#fff', 0.8);
      fx.impact(l.x, -70, 3, '#5c6b34');
      fx.dust(l.x, 0, 14);
      fx.text(l.x, this.headY() - 80, tr('remate.military.alistado'), '#ffd23f', 42, 0.8);
      sfx.boom();
    }
    if (t >= POOF && t < ORDER) this.release();
    if (this.cue('salute', POOF + 0.3)) {
      this.rookie.anim = 'salute';
      this.rookie.expr = 'idle';
    }
    if (t >= ORDER - 0.35 && t < WORK) this.hold(t < ORDER ? 'callWind' : 'callGo');
    if (this.cue('order', this.hitAt)) {
      this.bubble = new SpeechBubble(w, tr('remate.military.aTrabajar'), 1.9);
      this.rookie.anim = 'hurt';
      this.rookie.expr = 'hurt';
      this.slam({ freeze: 0.3, shake: 26, flashA: 0.6 });
      sfx.whistle();
    }
    const r = this.rookie;
    if (r && t >= WORK) {
      // barre de un lado a otro sin parar
      r.anim = Math.floor(t * 7) % 2 ? 'flurryA' : 'flurryB';
      r.expr = 'hurt';
      r.x = l.x + Math.sin((t - WORK) * 3.2) * 70;
      r.facing = Math.cos((t - WORK) * 3.2) >= 0 ? 1 : -1;
    }
    this.each('sweep', WORK, this.end - 0.2, 0.28, () => {
      noise({ dur: 0.12, vol: 0.18, freq: 1400 });
      fx.dust(this.rookie.x + this.rookie.facing * 55, 0, 4, this.rookie.facing);
    });
    if (t >= WORK && t < this.winAt) {
      w.x = lerp(this.to.w, this.to.w - dir * 20, ramp(t, WORK, this.winAt));
      this.hold('salute');
    }
    if (this.bubble && !this.bubble.dead) this.bubble.update(dt);
    if (t >= this.winAt) this.confetti(w.x, ['#c60b1e', '#ffc400', '#ffffff'], 0.6);
  }

  onWin() {
    this.hold('salute');
    sfx.win();
  }

  // ------------------------------------------------------------ patio del cuartel
  drawBackdrop(ctx, view) {
    const sky = this.cached('sky', view, () => {
      const g = ctx.createLinearGradient(0, 0, 0, view.h);
      g.addColorStop(0, '#4a2a6a');
      g.addColorStop(0.45, '#e8663c');
      g.addColorStop(0.8, '#ffcc66');
      return g;
    });
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, view.w, view.h);
    this.layer(ctx, view, 0.25, () => {
      circle(ctx, '#ffe9a0', 110, -230, 52, 0);
      // lomas de La Mancha
      ctx.fillStyle = '#a4572f';
      ctx.beginPath();
      ctx.moveTo(-900, 0);
      for (let x = -900; x <= 900; x += 150) ctx.quadraticCurveTo(x + 75, x % 300 ? -180 : -105, x + 150, -110);
      ctx.lineTo(1050, 0);
      ctx.fill();
      // molinos
      for (const [x, y, s] of [[-330, -140, 1], [-215, -128, 0.75], [390, -138, 0.9]]) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(s, s);
        poly(ctx, '#f6efe0', [[-22, 30], [-15, -45], [15, -45], [22, 30]], 3);
        poly(ctx, '#6b3a24', [[-19, -43], [0, -66], [19, -43]], 3);
        ctx.translate(0, -46);
        ctx.rotate(this.t * 0.8 + x);
        for (let i = 0; i < 4; i++) {
          ctx.rotate(Math.PI / 2);
          rect(ctx, '#3a2418', -2, 0, 4, 54, 1, 0);
          rect(ctx, '#e9dcc0', 2, 12, 13, 40, 1, 2);
        }
        ctx.restore();
      }
      // toro negro recortado en la loma
      ctx.save();
      ctx.translate(235, -150);
      poly(ctx, '#17121c', [
        [-62, -18], [-48, -48], [-12, -52], [12, -66], [30, -62], [40, -78], [44, -62], [62, -74], [54, -52], [66, -34],
        [46, -26], [34, -34], [32, 0], [22, 0], [18, -22], [-24, -20], [-28, 0], [-38, 0], [-40, -22], [-50, -18], [-58, 14], [-66, 12],
      ], 0);
      ctx.restore();
    });
    this.layer(ctx, view, 0.55, () => {
      // muro encalado con teja y rótulo
      rect(ctx, '#f2e8d5', -900, -140, 1800, 145, 0, 4);
      for (let x = -900; x < 900; x += 34) oval(ctx, '#b4532f', x + 17, -142, 18, 10, 0, 2);
      rect(ctx, '#e5b63a', -900, -26, 1800, 30, 0, 0);
      rect(ctx, '#c1121f', -150, -126, 300, 40, 4, 3);
      label(ctx, tr('remate.military.cuartel'),0, -105, 23, '#ffd23f', { font: STENCIL, maxW: 280 });
      label(ctx, tr('remate.military.todoPorLaPatria'),0, -66, 18, '#2a1710', { font: STENCIL, maxW: 270 });
      // banderines
      for (let i = 0; i < 44; i++) {
        const x = -880 + i * 40;
        const y = -196 + Math.sin((i % 8) / 7 * Math.PI) * 20;
        poly(ctx, i % 2 ? '#ffc400' : '#c60b1e', [[x, y], [x + 30, y + 2], [x + 15, y + 28]], 2);
      }
      // jamones colgados
      rect(ctx, '#6b4224', -420, -168, 190, 9, 2, 3);
      for (const x of [-390, -325, -260]) ham(ctx, x, -140);
      // botijo, guitarra y tortilla sobre una mesa
      rect(ctx, '#8a5a30', 215, -50, 190, 12, 3, 3);
      for (const x of [230, 388]) rect(ctx, '#6b4224', x, -40, 10, 42, 1, 2);
      oval(ctx, '#c8754a', 250, -72, 24, 23, 0, 3);
      rect(ctx, '#c8754a', 243, -104, 14, 14, 3, 3);
      poly(ctx, '#c8754a', [[268, -82], [290, -100], [294, -94], [274, -70]], 2.5);
      oval(ctx, '#ffffff', 325, -55, 34, 7, 0, 2.5);
      oval(ctx, '#f2b632', 325, -61, 27, 9, 0, 2.5);
      ctx.save();
      ctx.translate(385, -80);
      ctx.rotate(0.35);
      rect(ctx, '#5c3418', -4, -78, 8, 56, 2, 2.5);
      oval(ctx, '#d8943f', 0, -8, 19, 19, 0, 3);
      oval(ctx, '#d8943f', 0, 18, 26, 22, 0, 3);
      circle(ctx, '#2a1710', 0, 4, 8, 0);
      ctx.restore();
      // mástiles con bandera
      for (const x of [-200, 190]) {
        rect(ctx, '#d6d9e0', x - 3, -300, 6, 160, 2, 2);
        ctx.save();
        ctx.translate(x, 0);
        ctx.scale(-1, 1);
        drawFlag(ctx, 0, -298, 92, 56, this.t);
        ctx.restore();
      }
    });
    this.layer(ctx, view, 1, () => {
      // albero y adoquines
      ctx.fillStyle = '#d9a45a';
      ctx.fillRect(-1500, -4, 3000, 400);
      ctx.fillStyle = '#c48c46';
      for (let row = 0; row < 5; row++) {
        for (let i = 0; i < 46; i++) ctx.fillRect(-1500 + i * 68 + (row % 2) * 34, 8 + row * 24, 40, 7);
      }
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(-1500, -6, 3000, 4);
    });
  }

  drawFront(ctx) {
    const { t, l } = this;
    if (t >= SHAVE[0] && t < POOF) {
      // maquinilla que pasa por la cabeza
      const k = prog(t, SHAVE[0], SHAVE[1]);
      const r = this.headR();
      const x = l.x + Math.sin(k * Math.PI * 5) * r * 0.85;
      const y = this.headY() - r + k * r * 0.9;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(t * 50) * 0.12);
      rect(ctx, '#c9d2de', -17, -9, 34, 10, 2, 2.5);
      for (let i = -14; i <= 12; i += 6) rect(ctx, '#8794a3', i, 0, 3, 7, 0, 1);
      rect(ctx, '#2b2f3a', -12, -42, 24, 35, 8, 3);
      circle(ctx, '#ff3d5a', 0, -28, 4, 1.5);
      ctx.restore();
    }
    const r = this.rookie;
    if (r && t >= WORK) broom(ctx, r.x + r.facing * 44, -58, r.facing * (-0.35 + Math.sin(t * 22) * 0.3));
    if (this.bubble && !this.bubble.dead) this.bubble.draw(ctx);
  }

  /** Cartilla de alistamiento. */
  drawIntro(ctx, view) {
    const a = window01(this.t, 0.6, SAY + 0.1, 0.3, 0.25);
    if (a <= 0) return;
    const W = Math.min(480, view.w * 0.68);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(view.w / 2, view.h * 0.76 + (1 - a) * 40);
    rect(ctx, '#f2e3b6', -W / 2, -56, W, 112, 8, 5);
    text(ctx, tr('remate.military.servicio'),0, -16, 44, '#c60b1e', -0.02, W - 40, STENCIL);
    label(ctx, tr('remate.military.recluta', { nombre: this.l.cfg.name.toUpperCase() }),0, 30, 20, '#1b2a1c', { font: STENCIL, maxW: W - 40 });
    ctx.restore();
  }

  drawTitle(ctx, view, pop) {
    const W = Math.min(640, view.w * 0.84);
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.21);
    ctx.scale(pop, pop);
    ctx.rotate(-0.035);
    rect(ctx, '#c60b1e', -W / 2, -56, W, 112, 6, 5);
    rect(ctx, '#ffc400', -W / 2 + 4, -32, W - 8, 64, 0, 0);
    text(ctx, tr('remate.military.aTrabajarTitulo'),0, 3, 54, '#ffffff', 0, W - 36, RYE);
    ctx.restore();
  }
}

export default scene(Military);
