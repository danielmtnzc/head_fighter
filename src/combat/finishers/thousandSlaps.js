// REMATE DE CHISPA: «Las cien tortas». Como un arcade de los noventa: pantalla de selección,
// «READY? FIGHT!», barras de vida, combo que sube a cien con píxeles de colores y estelas,
// una última torta que deja al rival girando como una peonza, y «CONTINUE?» hasta GAME OVER.
import { Scene, scene, rand, prog, ramp, backOut, pick, text, face, drawFighter, sfx } from './scene.js';
import { tr, pj } from '../../i18n/index.js';

const PIXEL = 'bold {s}px "Courier New", monospace';
const COLORS = ['#ff3d5a', '#ffd23f', '#7df9ff', '#35e06a', '#ff5d8f', '#ffffff'];
const FROM = 2.7;
const TO = 5.2;
const SPIN = 0.8; // gira como una peonza
const CONT = 6.55; // CONTINUE?

/** Texto de recreativa: monoespaciado con sombra dura. */
function pix(ctx, str, x, y, size, color, align = 'center', maxW = 0) {
  ctx.save();
  ctx.font = PIXEL.replace('{s}', size);
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  const d = Math.max(2, size * 0.09);
  ctx.fillStyle = '#000000';
  if (maxW) {
    ctx.fillText(str, x + d, y + d, maxW);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y, maxW);
  } else {
    ctx.fillText(str, x + d, y + d);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }
  ctx.restore();
}

class ThousandSlaps extends Scene {
  static timing = { hitAt: 5.7, winAt: 7.3 };
  static bars = false;

  constructor(match, side) {
    super(match, side);
    this.trail = [];
  }

  hits() {
    return Math.min(100, Math.max(0, Math.round(100 * prog(this.t, FROM, TO) ** 1.4)));
  }

  camera(t) {
    if (t >= FROM && t < this.hitAt + SPIN) return { x: this.l.x - this.dir * 10, zoom: 1.45 };
    if (t >= this.hitAt + SPIN && t < this.winAt) return { x: this.mid, zoom: 1.2 };
    return null;
  }

  act(t) {
    const { w, l, fx, dir } = this;
    if (this.cue('select', 0.9)) sfx.select();
    if (this.cue('ready', 1.65)) sfx.beep();
    if (this.cue('fight', 2.0)) sfx.go();
    if (t >= 2.3 && t < FROM) this.hold('dashCharge');
    if (t >= FROM && t < TO) {
      const fast = ramp(t, FROM, TO);
      // salta de un lado a otro del rival dejando estelas
      const side = Math.floor(t * (5 + fast * 9)) % 2 ? 1 : -1;
      const x = l.x + side * 82 * dir;
      if (Math.abs(x - w.x) > 1) {
        this.trail.push({ x: w.x, facing: w.facing, at: t });
        if (this.trail.length > 3) this.trail.shift();
      }
      w.x = x;
      w.facing = -side * dir;
      w.y = Math.floor(t * 9) % 3 === 0 ? -30 : 0;
      this.hold(Math.floor(t * 22) % 2 ? 'flurryA' : 'flurryB');
      this.mode = 'hurt';
      this.fate.dx = rand(-9, 9);
      this.fate.rot = rand(-0.12, 0.12);
    }
    this.each('slap', FROM, TO, 0.1, (i) => {
      const x = l.x + rand(-45, 45);
      const y = this.headY() + rand(-30, 60);
      this.bonk({ x, y, power: 0, word: i % 5 === 0 ? pick([tr('remate.thousandSlaps.toma'), tr('remate.thousandSlaps.paf'), tr('remate.thousandSlaps.zas'), tr('remate.thousandSlaps.pim')]) : '', freeze: 0, sound: i % 2 === 0, flash: 0 });
      if (i % 4) this.l.flashT = 0;
      for (let j = 0; j < 6; j++) {
        fx.add({ type: 'chunk', x, y, vx: rand(-420, 420), vy: rand(-420, 120), rot: 0, vr: 0, life: rand(0.25, 0.5), max: 0.5, size: rand(6, 11), color: pick(COLORS), grav: 900 });
      }
      if (i % 2) sfx.select();
    });
    // toma carrerilla
    if (t >= TO && t < this.hitAt) {
      w.x = l.x - dir * 80;
      w.y = 0;
      w.facing = dir;
      this.mode = 'dazed';
      this.fate.dx = this.fate.rot = 0;
      this.trail.length = 0;
      this.hold('punchWind');
      if (Math.random() < 0.7) fx.glow(w.x - dir * 30 + rand(-30, 30), -60 + rand(-30, 30), '#ffd23f', rand(8, 16), 0.25);
    }
    if (this.cue('inhale', TO)) sfx.inhale();
    if (this.cue('last', this.hitAt)) {
      for (let j = 0; j < 40; j++) {
        fx.add({ type: 'chunk', x: l.x, y: this.headY(), vx: rand(-700, 700), vy: rand(-700, 200), rot: 0, vr: 0, life: rand(0.4, 0.8), max: 0.8, size: rand(8, 15), color: pick(COLORS), grav: 900 });
      }
      this.slam({ freeze: 0.45, flash: '#ffffff' });
      sfx.shotgun();
    }
    if (t >= this.hitAt && t < this.winAt) this.hold('flurryA');
    // peonza: gira cada vez más rápido y luego se frena
    if (t >= this.hitAt && t < this.hitAt + SPIN) {
      const k = prog(t, this.hitAt, this.hitAt + SPIN);
      this.mode = 'hurt';
      this.fate.sx = Math.cos(k * (1.2 - k * 0.5) * 60);
      this.fate.rot = Math.sin(t * 20) * 0.08;
      if (Math.random() < 0.5) fx.dust(l.x, 0, 2);
      this.each('whirr', this.hitAt, this.hitAt + SPIN, 0.1, () => sfx.swing());
    }
    if (this.cue('drop', this.hitAt + SPIN)) {
      this.mode = 'ko';
      this.fate.sx = 1;
      this.fate.rot = 0;
      sfx.ko();
      fx.dust(l.x, 0, 10);
    }
    this.each('tick', CONT, this.winAt - 0.1, 0.1, () => sfx.beep());
  }

  onWin() {
    sfx.win();
  }

  update(dt) {
    // celebra con el puño arriba, a golpe de música
    if (this.t >= this.winAt) this.hold(Math.floor(this.t * 3.5) % 2 ? 'uppercut' : 'punchWind');
    return super.update(dt);
  }

  // ------------------------------------------------------------ recreativa
  drawBackdrop(ctx, view) {
    const t = this.t;
    ctx.fillStyle = '#0d0630';
    ctx.fillRect(0, 0, view.w, view.h);
    for (let i = 0; i < 40; i++) {
      if ((i + Math.floor(t * 3)) % 7 === 0) continue;
      ctx.fillStyle = i % 3 ? '#7df9ff' : '#ff5d8f';
      const s = i % 5 ? 4 : 8;
      ctx.fillRect(Math.floor(((i * 173) % view.w) / 4) * 4, Math.floor(((i * 89) % (view.groundY * 0.6)) / 4) * 4, s, s);
    }
    // montañas y ciudad a escalones
    this.layer(ctx, view, 0.2, () => {
      ctx.fillStyle = '#2a1a6b';
      for (let x = -1400; x < 1400; x += 40) {
        const h = 80 + Math.floor(Math.abs(Math.sin(x * 0.004)) * 6) * 30;
        ctx.fillRect(x, -h, 40, h);
      }
    });
    this.layer(ctx, view, 0.45, () => {
      for (let x = -1400; x < 1400; x += 60) {
        const h = 50 + ((x * 7919) % 5 + 5) % 5 * 24;
        ctx.fillStyle = '#3b2a8f';
        ctx.fillRect(x, -h, 52, h);
        ctx.fillStyle = '#ffd23f';
        for (let y = -h + 12; y < -8; y += 16) if ((x + y) % 3) ctx.fillRect(x + 12, y, 8, 6);
      }
    });
    // suelo de rejilla
    this.layer(ctx, view, 1, () => {
      ctx.fillStyle = '#2b0f4a';
      ctx.fillRect(-1500, 0, 3000, 400);
      ctx.fillStyle = '#ff3dc8';
      ctx.fillRect(-1500, 0, 3000, 5);
      for (const y of [18, 42, 76, 120]) ctx.fillRect(-1500, y, 3000, 3);
      for (let x = -1500; x < 1500; x += 80) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 3, 0);
        ctx.lineTo(x * 1.8 + 3, 400);
        ctx.lineTo(x * 1.8, 400);
        ctx.fill();
      }
    });
  }

  drawBack(ctx) {
    // estelas de Chispa
    const { w } = this;
    const x0 = w.x;
    const f0 = w.facing;
    this.trail.forEach((g, i) => {
      ctx.save();
      ctx.globalAlpha = 0.18 + i * 0.1;
      w.x = g.x;
      w.facing = g.facing;
      drawFighter(ctx, w);
      ctx.restore();
    });
    w.x = x0;
    w.facing = f0;
  }

  drawScreen(ctx, view) {
    const t = this.t;
    // barras de vida
    if (t >= ACT0 && t < this.winAt) {
      const W = Math.min(360, view.w * 0.36);
      const life = 1 - prog(t, FROM, TO) * 0.92 - (t >= this.hitAt ? 0.08 : 0);
      const left = this.dir > 0;
      for (const [who, k, isW] of [[this.w, 1, true], [this.l, life, false]]) {
        const onLeft = isW === left;
        const x = onLeft ? 20 : view.w - 20 - W;
        ctx.fillStyle = '#000000';
        ctx.fillRect(x - 4, 22, W + 8, 30);
        ctx.fillStyle = '#ff3d5a';
        ctx.fillRect(x, 26, W, 22);
        ctx.fillStyle = '#ffd23f';
        const bw = W * Math.max(0, k);
        ctx.fillRect(onLeft ? x : x + W - bw, 26, bw, 22);
        pix(ctx, who.cfg.name.toUpperCase(), onLeft ? x : x + W, 70, 20, '#ffffff', onLeft ? 'left' : 'right');
      }
      pix(ctx, '99', view.w / 2, 40, 34, '#ffffff');
    }
    // contador de combo
    if (t >= FROM && t < this.hitAt + 0.2) {
      const n = this.hits();
      const s = n >= 100 ? 1 + 0.3 * backOut(prog(t, TO, TO + 0.3)) : 1 + (Math.floor(t * 10) % 2) * 0.06;
      ctx.save();
      ctx.translate(view.w * (0.5 - this.dir * 0.3), view.h * 0.36);
      ctx.scale(s, s);
      pix(ctx, `${n}`, 0, 0, 72, n >= 100 ? '#ff3d5a' : '#ffd23f');
      pix(ctx, tr('remate.thousandSlaps.hits'), 0, 46, 28, '#7df9ff');
      if (n >= 100) pix(ctx, tr('remate.thousandSlaps.combo'), 0, -52, 30, '#ffffff');
      ctx.restore();
    }
    if (t >= this.hitAt && t < this.hitAt + SPIN) pix(ctx, tr('remate.thousandSlaps.ko'),view.w / 2, view.h * 0.3, 80, Math.floor(t * 10) % 2 ? '#ff3d5a' : '#ffffff');
    // CONTINUE?
    if (t >= CONT && t < this.winAt) {
      const n = Math.max(0, 9 - Math.floor((t - CONT) * 14));
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, view.h * 0.22, view.w, view.h * 0.3);
      pix(ctx, n > 0 ? tr('remate.thousandSlaps.continue') : tr('remate.thousandSlaps.gameOver'),view.w / 2, view.h * 0.31, 50, '#ffffff');
      if (n > 0) pix(ctx, String(n), view.w / 2, view.h * 0.43, 56, '#ffd23f');
    }
    // líneas de barrido
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let y = 0; y < view.h; y += 4) ctx.fillRect(0, y, view.w, 2);
  }

  /** Selección de jugador, READY? y FIGHT! */
  drawIntro(ctx, view) {
    const t = this.t;
    if (t < 0.85 || t > 2.3) return;
    const out = ramp(t, 2.1, 2.3);
    ctx.save();
    ctx.globalAlpha = 1 - out;
    ctx.fillStyle = '#0d0630';
    ctx.fillRect(0, 0, view.w, view.h);
    pix(ctx, tr('remate.thousandSlaps.playerSelect'),view.w / 2, 48, 34, '#7df9ff');
    const k = backOut(prog(t, 0.85, 1.1));
    const S = 180;
    const cx = view.w / 2 - Math.min(170, view.w * 0.19);
    const cy = view.h * 0.5;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(k, k);
    ctx.fillStyle = Math.floor(t * 8) % 2 ? '#ffd23f' : '#ff3d5a';
    ctx.fillRect(-S / 2 - 8, -S / 2 - 8, S + 16, S + 16);
    ctx.fillStyle = '#3b2a8f';
    ctx.fillRect(-S / 2, -S / 2, S, S);
    face(ctx, this.w.cfg, 0, 6, 70, 'attack', t, 1);
    ctx.restore();
    const tx = view.w / 2 + Math.min(150, view.w * 0.17);
    pix(ctx, this.w.cfg.name.toUpperCase(), tx, cy - 60, 46, '#ffffff', 'center', view.w * 0.4);
    text(ctx, tr('remate.thousandSlaps.tomaTomaYToma'),tx, cy, 40, '#ff5d8f', -0.05, view.w * 0.42);
    pix(ctx, pj(this.w.cfg, 'finisher.name').toUpperCase(), tx, cy + 50, 24, '#ffd23f', 'center', view.w * 0.42);
    if (t >= 1.65 && t < 2.0 && Math.floor(t * 8) % 2) pix(ctx, tr('remate.thousandSlaps.ready'), view.w / 2, view.h * 0.84, 48, '#ffffff');
    if (t >= 2.0) pix(ctx, tr('remate.thousandSlaps.fight'), view.w / 2, view.h * 0.84, 64 * backOut(prog(t, 2.0, 2.15)), '#ff3d5a');
    ctx.restore();
  }

  /** Marcador de récord a bloques. */
  drawTitle(ctx, view, pop) {
    const W = Math.min(560, view.w * 0.74);
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.2);
    ctx.scale(pop, pop);
    ctx.fillStyle = '#000000';
    ctx.fillRect(-W / 2 - 8, -62, W + 16, 124);
    ctx.fillStyle = Math.floor(this.t * 6) % 2 ? '#ff3d5a' : '#7df9ff';
    ctx.fillRect(-W / 2 - 4, -58, W + 8, 116);
    ctx.fillStyle = '#0d0630';
    ctx.fillRect(-W / 2 + 4, -50, W - 8, 100);
    pix(ctx, tr('remate.thousandSlaps.cienTortas'), 0, -8, 56, '#ffd23f', 'center', W - 30);
    if (Math.floor(this.t * 4) % 2) pix(ctx, tr('remate.thousandSlaps.newRecord'), 0, 32, 24, '#ffffff');
    ctx.restore();
  }
}

const ACT0 = 2.3;

export default scene(ThousandSlaps);
