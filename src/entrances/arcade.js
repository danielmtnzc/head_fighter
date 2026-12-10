// ENTRADA DE CHISPA: «Insert coin». La pantalla se vuelve una recreativa (líneas de tubo y viñeta),
// suena la moneda y Chispa se monta a bloques que caen del cielo: aparece pixelada y se va
// definiendo a saltos de resolución. Suelta una ráfaga de tortas con «+100» de puntuación y celebra.
// Rótulo de videojuego de 8 bits: PLAYER, vidas en corazones, nombre con sombra escalonada y READY!
import { Entrance, SEG, OUTLINE, lerp, rand, prog, window01, write, badges, paintPuppet, scratch, drawFighter, sfx, tone } from './base.js';
import { tr, pj } from '../i18n/index.js';

const BLOCKS = [0, 0.3];
const SHARP = [0.3, 0.72]; // de pixelado a nítido
const PUNCH = [0.78, 1.22];
const BOX = { w: 240, h: 300, top: 270 };
const HEART = ['01100110', '11111111', '11111111', '01111110', '00111100', '00011000'];

class Arcade extends Entrance {
  static fonts = ['pixel'];

  begin() {
    this.p.hidden = true;
    this.pops = [];
    this.blocks = Array.from({ length: 34 }, (_, i) => ({
      x: this.home + (Math.floor(rand(-5, 5)) + 0.5) * 16,
      y: -Math.floor(rand(0, 9)) * 16 - 8,
      at: rand(0, 0.22),
      c: ['#c77dff', '#ff5d8f', '#ffd23f', '#7df9ff'][i % 4],
    }));
    sfx.coin();
  }

  camera() {
    return this.focus(1.6, -10, 80);
  }

  act(t) {
    const { p, fx, home, dir } = this;
    if (this.cue('appear', SHARP[0])) {
      p.hidden = false;
      p.set('idle', { expr: 'idle' });
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ type: 'square', f, dur: 0.07, vol: 0.09, delay: i * 0.055 }));
    }
    if (t >= PUNCH[0] && t < PUNCH[1]) {
      const n = Math.floor((t - PUNCH[0]) / 0.075);
      const pose = n % 2 ? 'flurryA' : 'flurryB';
      if (p.anim !== pose) {
        p.set(pose, { expr: 'attack', rate: 70 });
        tone({ type: 'square', f: 220 + (n % 3) * 110, f2: 110, dur: 0.05, vol: 0.08 });
        fx.impact(home + dir * 62, -70 + rand(-10, 10), 1, n % 2 ? '#ff5d8f' : '#ffd23f');
        if (n % 2 === 0) this.pops.push({ x: home + dir * rand(50, 110), y: rand(-200, -150), at: t, n: n % 4 === 0 ? 100 : 50 });
      }
    }
    if (this.cue('win', PUNCH[1])) {
      p.set('win', { expr: 'win' });
      tone({ type: 'square', f: 400, f2: 1600, dur: 0.3, vol: 0.08 });
      tone({ type: 'square', f: 800, f2: 3200, dur: 0.3, vol: 0.04, delay: 0.05 });
    }
    if (this.cue('idle', 1.5)) p.set('idle', { expr: 'idle' });
  }

  crt() {
    return window01(this.t, 0, SEG - 0.04, 0.12, 0.25);
  }

  drawOverlay(ctx, view) {
    const k = this.crt();
    if (k <= 0) return;
    const lines = this.cached('scan', view, () => {
      const cv = scratch(4, 4);
      const g = cv.getContext('2d');
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.fillRect(0, 0, 4, 2);
      return ctx.createPattern(cv, 'repeat');
    });
    const vig = this.cached('vig', view, () => {
      const g = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.35, view.w / 2, view.h / 2, view.w * 0.65);
      g.addColorStop(0, 'rgba(40,0,60,0)');
      g.addColorStop(1, 'rgba(20,0,40,0.75)');
      return g;
    });
    ctx.save();
    ctx.globalAlpha = k;
    ctx.fillStyle = lines;
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, view.w, view.h);
    // INSERT COIN parpadeando arriba
    if (this.t < SHARP[1] && Math.floor(this.t * 6) % 2 === 0) {
      write(ctx, tr('entrada.arcade.insertCoin'),view.w / 2, 30, { font: 'pixel', size: 16, color: '#ffd23f' });
    }
    ctx.restore();
  }

  drawFront(ctx) {
    const t = this.t;
    // bloques que caen y se encajan, y se apagan al montarse el personaje
    if (t < SHARP[0] + 0.12) {
      const fade = 1 - prog(t, SHARP[0], SHARP[0] + 0.12);
      ctx.save();
      ctx.globalAlpha = fade;
      for (const b of this.blocks) {
        const k = prog(t, b.at, b.at + 0.12);
        if (k <= 0) continue;
        const y = lerp(-520, b.y - 60, k);
        ctx.fillStyle = b.c;
        ctx.fillRect(b.x - 8, y - 8, 16, 16);
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x - 8, y - 8, 16, 16);
      }
      ctx.restore();
    }
    // puntuaciones
    for (const pp of this.pops) {
      const age = t - pp.at;
      if (age > 0.5) continue;
      const y = pp.y - age * 70;
      ctx.globalAlpha = 1 - age / 0.5;
      write(ctx, tr('entrada.arcade.puntos', { n: pp.n }), pp.x + 2, y + 2,{ font: 'pixel', size: 14, color: OUTLINE });
      write(ctx, tr('entrada.arcade.puntos', { n: pp.n }), pp.x, y,{ font: 'pixel', size: 14, color: '#fff' });
      ctx.globalAlpha = 1;
    }
  }

  drawPuppet(ctx) {
    const p = this.p;
    if (p.hidden) return;
    // resolución a saltos: 16, 10, 6, 3 y nítido
    const steps = [16, 10, 6, 3, 1];
    const px = steps[Math.min(steps.length - 1, Math.floor(prog(this.t, SHARP[0], SHARP[1]) * steps.length))];
    if (px <= 1) return paintPuppet(ctx, p);
    const w = Math.ceil(BOX.w / px);
    const h = Math.ceil(BOX.h / px);
    if (!this.off || this.off.width !== w) this.off = scratch(w, h);
    const g = this.off.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    g.setTransform(1 / px, 0, 0, 1 / px, 0, 0);
    g.translate(BOX.w / 2 - p.x, BOX.top);
    drawFighter(g, p);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.off, p.x - BOX.w / 2, -BOX.top, w * px, h * px);
    ctx.restore();
  }

  drawCard(ctx, view) {
    const c = this.card(0.42, 0.01);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const y = view.h * 0.2;
    // aparece a saltos, como en una consola
    const step = Math.min(1, Math.floor(c.k * 4 + 1) / 4);
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(Math.round(x), Math.round(y));
    const player = tr('entrada.arcade.player', { n: this.side + 1 });
    write(ctx, player, 0, -46, { font: 'pixel', size: 16, color: this.side === 0 ? '#ff5d8f' : '#7df9ff' });
    // vidas
    for (let i = 0; i < 3; i++) {
      const hx = -36 + i * 26;
      for (let r = 0; r < HEART.length; r++) {
        for (let q = 0; q < 8; q++) {
          if (HEART[r][q] === '1') {
            ctx.fillStyle = r < 2 && q > 4 && q < 7 ? '#ffb3c8' : '#ff3d5a';
            ctx.fillRect(hx + q * 2.5 - 10, -24 + r * 2.5, 2.5, 2.5);
          }
        }
      }
    }
    // nombre con sombra escalonada
    ctx.save();
    ctx.scale(1, step);
    const name = this.cfg.name.toUpperCase();
    const opts = { font: 'pixel', size: 40, maxW: w * 0.95 };
    for (let i = 4; i >= 1; i--) write(ctx, name, i * 3, 26 + i * 3, { ...opts, color: i > 2 ? '#3c096c' : '#7b2cbf' });
    write(ctx, name, 0, 26, { ...opts, color: '#ffd23f' });
    ctx.restore();
    write(ctx, (pj(this.cfg, 'tagline') || '').toUpperCase(), 0, 78, { font: 'pixel', size: 11, color: '#fff', maxW: w });
    badges(ctx, this.cfg, 0, 106, {
      font: 'pixel', size: 11, align: 'center', short: true, h: 24, padX: 8, color: (g) => g.color,
      chip: (cx, g, bx, by, bw, bh) => {
        cx.fillStyle = '#1a1026';
        cx.fillRect(bx, by, bw, bh);
        cx.fillStyle = g.color;
        cx.fillRect(bx, by, bw, 3);
        cx.fillRect(bx, by + bh - 3, bw, 3);
        cx.fillRect(bx, by, 3, bh);
        cx.fillRect(bx + bw - 3, by, 3, bh);
      },
    });
    if (this.t > 0.9 && Math.floor(this.t * 5) % 2 === 0) write(ctx, tr('entrada.arcade.ready'),0, 138, { font: 'pixel', size: 15, color: '#7df9ff' });
    ctx.restore();
  }
}

export default Arcade;
