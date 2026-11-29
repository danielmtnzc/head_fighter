// REMATE DE LOISON: «El truco final». Un tornado de cartones envuelve al rival, un cartón
// gigante lo atrapa, lo convierte en cromo, y el cromo sale volando.
import { Scene, scene, lerp, rand, prog, ramp, backOut, rect, star, text, sfx } from './scene.js';
import cards from '../specials/cards.js';
import { drawFighter } from '../../characters/fighterRenderer.js';

const COLORS = ['#ff4f8b', '#ffd23f', '#3ddc97', '#3d9bff', '#b56bff', '#ff8a3d'];
const SPIN = 2.8;
const GIANT = 4.45;

function card(ctx, x, y, size, color, rot, squeeze = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(squeeze, 1);
  const h = size / 2;
  rect(ctx, color, -h, -h, size, size, 4, 2.5);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-h + 4, -h + 4, size - 8, size - 8);
  star(ctx, 0, 0, size * 0.24, size * 0.09, 4, '#ffffff', -Math.PI / 2, 0);
  ctx.restore();
}

class MagicTrick extends Scene {
  static timing = { hitAt: 5.05, winAt: 7.3 };
  static shout = '¡CARTONES MÁGICOS!';
  static title = '¡COLOCÓN!';
  static colors = ['#8c1f5e', '#4a2ac2'];

  camera(t) {
    if (t >= GIANT - 0.4 && t < this.winAt - 0.5) return { x: this.l.x - this.dir * 40, zoom: 1.35 };
    return null;
  }

  act(t) {
    const { l, fx, dir } = this;
    if (t >= 2.3 && t < SPIN) this.hold('castWind', { prop: cards.prop });
    if (t >= SPIN && t < GIANT) this.hold(Math.floor(t * 9) % 2 ? 'punchWind' : 'castThrow');
    this.each('swish', SPIN, GIANT - 0.2, 0.22, (i) => {
      sfx.swing();
      this.bonk({ color: COLORS[i % 6], power: 1, freeze: 0, sound: false });
    });
    if (t >= SPIN + 0.5 && t < GIANT) {
      // el tornado lo levanta y lo hace girar
      const k = ramp(t, SPIN + 0.5, GIANT);
      this.mode = 'air';
      this.fate.dy = -75 * k;
      this.fate.sx = Math.cos(k * k * 26);
    }
    if (t >= GIANT - 0.1 && t < this.hitAt) this.hold('callWind');
    if (this.cue('big', GIANT)) sfx.inhale();
    if (this.cue('trap', this.hitAt)) {
      this.blast({ y: -110, color: '#ff4f8b', debris: COLORS, crack: false, freeze: 0.45 });
    }
    if (t >= this.hitAt) this.fate.alpha = 0; // ya está dentro del cromo
    if (t >= this.hitAt && t < this.winAt) this.hold(t < this.winAt - 0.85 ? 'callGo' : 'castThrow');
    if (this.cue('flick', this.winAt - 0.65)) {
      sfx.shoot();
      fx.flash('#ffd23f', 0.5);
      fx.text(l.x - dir * 40, -250, '¡ALE-HOP!', '#ffd23f', 54, 1.1);
    }
    this.each('magic', this.hitAt + 0.2, this.winAt - 0.7, 0.12, () => {
      fx.glow(this.to.l + rand(-110, 110), rand(-250, -10), COLORS[Math.floor(rand(6))], rand(7, 13), 0.5, 0, -50);
    });
    if (this.cue('twinkle', this.winAt - 0.1)) {
      this.twinkle = { x: this.to.l + dir * 150, y: -245, at: this.t };
      sfx.beep();
    }
  }

  tornado(ctx, front) {
    const { t } = this;
    if (t < SPIN || t >= this.hitAt) return;
    const n = Math.min(34, Math.floor((t - SPIN) * 30));
    const shrink = 1 - ramp(t, GIANT, this.hitAt) * 0.75;
    for (let i = 0; i < n; i++) {
      const a = t * 8 + i * 2.4;
      if (Math.sin(a) > 0 !== front) continue;
      const h = (i * 31) % 230;
      const r = (50 + h * 0.34) * shrink;
      card(ctx, this.l.x + Math.cos(a) * r, -h - 6 + Math.sin(a) * 14, 28, COLORS[i % 6], a * 1.6, 0.35 + Math.abs(Math.sin(a * 1.3)) * 0.65);
    }
  }

  drawBack(ctx) {
    this.tornado(ctx, false);
  }

  drawFront(ctx) {
    const { t, l, dir } = this;
    this.tornado(ctx, true);
    if (t < GIANT) return;
    // el cromo gigante cae, se cierra sobre él y al final sale disparado
    const fall = prog(t, GIANT, this.hitAt);
    const gone = prog(t, this.winAt - 0.65, this.winAt - 0.1);
    if (gone >= 1) return;
    const s = backOut(Math.min(1, fall * 1.4)) * (1 - gone * 0.92);
    ctx.save();
    ctx.translate(this.to.l + dir * gone * 150, lerp(lerp(-480, -128, fall * fall), -245, gone));
    ctx.rotate(gone * dir * 14 + Math.sin(t * 3) * 0.05);
    ctx.scale(s, s);
    rect(ctx, '#ffd23f', -100, -128, 200, 256, 16, 6);
    rect(ctx, '#ff4f8b', -86, -114, 172, 228, 10, 3);
    if (t >= this.hitAt) {
      rect(ctx, '#bfe4ff', -72, -90, 144, 164, 8, 3);
      ctx.save();
      ctx.beginPath();
      ctx.rect(-72, -90, 144, 164);
      ctx.clip();
      ctx.translate(0, 70);
      ctx.scale(0.95, 0.95);
      ctx.translate(-l.x, 0);
      drawFighter(ctx, l);
      ctx.restore();
      text(ctx, l.cfg.name.toUpperCase(), 0, 96, 30, '#ffffff', 0, 150);
      text(ctx, '★ RARO ★', 0, -102, 22, '#ffd23f');
    } else text(ctx, '?', 0, 6, 140, '#ffffff');
    // brillo que cruza el cromo
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#ffffff';
    const gx = ((t * 340) % 460) - 230;
    ctx.beginPath();
    ctx.moveTo(gx, -128);
    ctx.lineTo(gx + 34, -128);
    ctx.lineTo(gx - 50, 128);
    ctx.lineTo(gx - 84, 128);
    ctx.fill();
    ctx.restore();
  }
}

export default scene(MagicTrick);
