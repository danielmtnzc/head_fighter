// ENTRADA DE LOISON: «¡Tachán!». Se baja la luz y un remolino de cartas gira cada vez más deprisa
// en su sitio; estalla en abanico y deja a Loison con un abanico de cartones en la mano. Lanza una
// carta a la cámara, que vuela girando y se convierte en su rótulo: un naipe gigante con su nombre,
// índices en las esquinas y palo de rombos.
import { Entrance, SEG, OUTLINE, lerp, rand, prog, ramp, window01, write, badges, rect, poly, tone, noise } from './base.js';
import cards from '../combat/specials/cards.js';

const SPIN = [0, 0.62];
const BURST = 0.62;
const FLICK = 0.98;
const N = 28;
const PINK = '#ff4f8b';
const PURPLE = '#5b2a86';

class CardStorm extends Entrance {
  static fonts = ['fatface'];

  begin() {
    this.p.hidden = true;
    this.cards = Array.from({ length: N }, (_, i) => ({
      a: (i / N) * Math.PI * 2 * 3,
      h: (i / N) * 200 + 10,
      c: i % 3 === 0 ? PINK : i % 3 === 1 ? '#ffd23f' : '#ffffff',
      vx: 0, vy: 0, x: 0, y: 0, rot: rand(6),
    }));
    for (let i = 0; i < 16; i++) noise({ dur: 0.025, vol: 0.12, freq: 4500, type: 'highpass', delay: 0.6 * (1 - ((16 - i) / 16) ** 0.6) });
    tone({ type: 'sine', f: 220, f2: 660, dur: 0.6, vol: 0.06, attack: 0.4 });
  }

  act(t, dt) {
    const { p, fx, home, dir } = this;
    if (this.cue('burst', BURST)) {
      p.hidden = false;
      p.set('castWind', { prop: cards.prop, expr: 'win', t: 0.3 });
      fx.flash(PINK, 0.4);
      fx.text(home, -250, '¡TACHÁN!', '#ffd23f', 50, 0.7, -0.06);
      for (const c of this.cards) {
        const x = home + Math.cos(c.a + t * 9) * 60;
        c.x = x;
        c.y = -c.h;
        const ang = Math.atan2(c.y + 100, x - home);
        c.vx = Math.cos(ang) * rand(500, 900);
        c.vy = Math.sin(ang) * rand(400, 800) - 200;
      }
      [1047, 1319, 1568, 2093].forEach((f, i) => tone({ type: 'triangle', f, dur: 0.35, vol: 0.1, delay: i * 0.06 }));
      noise({ dur: 0.3, vol: 0.25, freq: 2500 });
    }
    // el abanico se mantiene en la mano hasta lanzar la carta
    if (t >= BURST && t < FLICK && p.action) p.action.t = 0.3;
    if (t > BURST) {
      for (const c of this.cards) {
        c.vy += 1400 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += 18 * dt;
      }
    }
    if (t > BURST && t < 1.3 && Math.random() < 0.4) fx.glow(home + rand(-70, 70), rand(-220, -30), Math.random() < 0.5 ? PINK : '#ffd23f', rand(4, 8), 0.4, 0, -40);
    if (this.cue('flick', FLICK)) {
      p.set('castThrow', { expr: 'win', rate: 50 });
      noise({ dur: 0.12, vol: 0.2, freq: 3000, type: 'highpass' });
      tone({ type: 'sine', f: 600, f2: 1400, dur: 0.18, vol: 0.06 });
    }
    if (this.cue('present', 1.2)) p.set('callGo', { expr: 'win' });
    if (this.cue('idle', 1.5)) p.set('idle', { expr: 'idle' });
  }

  dim() {
    return window01(this.t, 0, SEG - 0.04, 0.15, 0.35);
  }

  drawBackdrop(ctx, view) {
    const k = this.dim();
    if (k <= 0) return;
    ctx.fillStyle = `rgba(30,6,40,${0.6 * k})`;
    ctx.fillRect(0, 0, view.w, view.h);
    // foco de escenario sobre su sitio
    const [sx] = this.toScreen(view, this.home);
    const g = this.cached('spot', view, () => {
      const gr = ctx.createRadialGradient(0, 0, 10, 0, 0, 260);
      gr.addColorStop(0, 'rgba(255,79,139,0.35)');
      gr.addColorStop(1, 'rgba(255,79,139,0)');
      return gr;
    });
    ctx.save();
    ctx.globalAlpha = k;
    ctx.translate(sx, view.groundY - 90);
    ctx.fillStyle = g;
    ctx.fillRect(-260, -260, 520, 520);
    ctx.restore();
  }

  /** Dibuja el remolino: las cartas de detrás (back) o las de delante. */
  storm(ctx, back) {
    const t = this.t;
    if (t >= BURST) {
      if (!back) for (const c of this.cards) if (t < BURST + 0.7) miniCard(ctx, c.x, c.y, c.rot, 1, c.c);
      return;
    }
    const k = prog(t, SPIN[0], SPIN[1]);
    const speed = 4 + k * 14;
    const radius = lerp(120, 55, k);
    for (const c of this.cards) {
      const a = c.a + t * speed;
      const z = Math.sin(a);
      if (back !== z < 0) continue;
      const x = this.home + Math.cos(a) * radius * (0.6 + c.h / 400);
      const y = -c.h * lerp(0.3, 1, ramp(t, 0, 0.3)) - Math.sin(t * 6 + c.a) * 6;
      miniCard(ctx, x, y, a * 0.5, Math.abs(Math.cos(a)) * 0.7 + 0.3, c.c, z < 0 ? 0.6 : 1);
    }
  }

  drawBack(ctx) {
    this.storm(ctx, true);
  }

  drawFront(ctx) {
    this.storm(ctx, false);
  }

  drawCard(ctx, view) {
    const c = this.card(FLICK, 0.01);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const cw = Math.min(210, w * 0.5);
    const ch = cw * 1.38;
    const y = Math.min(view.h * 0.42, view.h - ch / 2 - 20);
    // vuela desde la mano girando y crece
    const k = prog(this.t, FLICK, FLICK + 0.3);
    const e = 1 - (1 - k) ** 3;
    const [hx, hy] = this.toScreen(view, this.home + this.dir * 40, -110);
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(lerp(hx, x, e), lerp(hy, y, e));
    ctx.rotate(lerp(this.dir * 1.2, this.dir * 0.06, e));
    const flip = Math.cos((1 - e) * Math.PI * 3);
    ctx.scale(lerp(0.15, 1, e) * Math.abs(flip), lerp(0.15, 1, e));
    rect(ctx, '#fdfbf7', -cw / 2, -ch / 2, cw, ch, 14, 4);
    if (flip < 0) {
      // dorso
      rect(ctx, PURPLE, -cw / 2 + 10, -ch / 2 + 10, cw - 20, ch - 20, 8, 0);
      ctx.strokeStyle = PINK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = -6; i <= 6; i++) {
        ctx.moveTo(-cw / 2 + 10, i * 24);
        ctx.lineTo(cw / 2 - 10, i * 24 + cw - 20);
        ctx.moveTo(-cw / 2 + 10, i * 24);
        ctx.lineTo(cw / 2 - 10, i * 24 - cw + 20);
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(-cw / 2 + 10, -ch / 2 + 10, cw - 20, ch - 20);
      ctx.clip();
      ctx.stroke();
      ctx.restore();
    } else {
      const initial = this.cfg.name[0].toUpperCase();
      for (const s of [1, -1]) {
        ctx.save();
        ctx.scale(s, s);
        write(ctx, initial, -cw / 2 + 20, -ch / 2 + 26, { font: 'fatface', size: 30, color: PINK });
        diamond(ctx, -cw / 2 + 20, -ch / 2 + 54, 9);
        ctx.restore();
      }
      ctx.strokeStyle = 'rgba(91,42,134,0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(-cw / 2 + 38, -ch / 2 + 38, cw - 76, ch - 76);
      diamond(ctx, 0, -ch * 0.2, 22);
      write(ctx, this.cfg.name, 0, ch * 0.03, { font: 'fatface', size: 44, color: PURPLE, maxW: cw - 60 });
      write(ctx, this.cfg.tagline || '', 0, ch * 0.16, { font: 'fatface', size: 16, color: PINK, maxW: cw - 70 });
    }
    ctx.restore();
    if (k >= 1) {
      ctx.save();
      ctx.globalAlpha = c.alpha * prog(this.t, FLICK + 0.3, FLICK + 0.4);
      badges(ctx, this.cfg, x, y + ch / 2 + 20, {
        font: 'fatface', size: 18, align: 'center', short: true, padX: 10, h: 29, color: () => '#fff',
        chip: (cx, g, bx, by, bw, bh) => {
          rect(cx, PURPLE, bx, by, bw, bh, 4, 2.5);
          cx.fillStyle = g.color;
          cx.fillRect(bx + 4, by + bh - 6, bw - 8, 3);
        },
      });
      ctx.restore();
    }
  }
}

function diamond(ctx, x, y, r) {
  poly(ctx, PINK, [[x, y - r], [x + r * 0.75, y], [x, y + r], [x - r * 0.75, y]], 2);
}

/** Naipe pequeño del remolino. sx = anchura aparente (giro). */
function miniCard(ctx, x, y, rot, sx, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(sx, 1);
  ctx.fillStyle = '#fdfbf7';
  ctx.fillRect(-9, -13, 18, 26);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-9, -13, 18, 26);
  ctx.fillStyle = color === '#ffffff' ? PURPLE : color;
  ctx.fillRect(-5, -9, 10, 18);
  ctx.restore();
}

export default CardStorm;
