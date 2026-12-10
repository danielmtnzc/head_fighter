// REMATE DE LOISON: «El mal viaje». Presentación: una plancha de cartones perforados. Loison, con
// la bata de farmacia, le lanza uno a la lengua; el escenario se derrite en colores que chorrean,
// detrás asoman Loisons gigantes riéndose, pasan elefantes rosas volando y el rival se estira y se
// encoge como un chicle. De golpe todo se apaga: calle de noche, y el rival aparece abrazado a una
// farola pidiéndole perdón.
import { Scene, scene, OUTLINE, lerp, rand, prog, ramp, backOut, text, label, circle, oval, rect, star, face, sfx } from './scene.js';
import { variant } from '../../entrances/base.js';
import { tr, pj } from '../../i18n/index.js';

const COLORS = ['#ff4f8b', '#ffd23f', '#3ddc97', '#3d9bff', '#b56bff', '#ff8a3d'];
const THROW = 2.45; // lanza el cartón
const GULP = 3.0; // le cae en la lengua
const GIANTS = 3.55;
const GUM = 4.35; // se estira como un chicle
const SOBER = 5.9; // todo se apaga de golpe
const SORRY = 6.35;

class BadTrip extends Scene {
  static timing = { hitAt: SOBER, winAt: 7.2 };
  static bars = false;

  constructor(match, side) {
    super(match, side);
    this.coat = variant(this.w.cfg, { body: { shirt: '#f6f8fb', detail: 'pharmacyCoat', detailColor: this.w.cfg.body.shirt } });
    this.w.expression = () => 'win'; // sonríe todo el remate, no la cara de ataque
  }

  camera(t) {
    if (t >= GULP && t < SOBER) return { x: this.mid + this.dir * 60, zoom: t < GUM ? 1.1 : 1.2 };
    if (t >= SOBER && t < this.winAt) return { x: this.to.l - this.dir * 30, zoom: 1.45, speed: 12 };
    if (t >= this.winAt) return { x: lerp(this.w.x, this.to.l, 0.5), zoom: 1.15 };
    return null;
  }

  /** Cuánto dura el viaje: 0..1. */
  trip() {
    return this.t >= SOBER ? 0 : ramp(this.t, GULP, GULP + 0.6);
  }

  act(t) {
    const { w, l, fx, dir } = this;
    const form = this.coat;
    if (this.cue('coat', 0.2)) this.hold('idle', { form });
    if (this.cue('sheet', 0.9)) sfx.boom();
    if (this.cue('offer', 2.2)) this.hold('castWind', { form, prop: held });
    if (this.cue('throw', THROW)) {
      this.hold('castThrow', { form });
      sfx.swing();
      fx.text(w.x, this.headY(w) - 90, tr('remate.badTrip.sacaLengua'), '#ffd23f', 32, 0.7);
    }
    if (this.cue('gulp', GULP)) {
      this.bonk({ color: '#ff4f8b', word: tr('remate.badTrip.gulp'), power: 1, flash: 0.6, freeze: 0.15 });
      this.hold('idle', { form });
    }
    if (this.cue('wow', GULP + 0.35)) {
      sfx.special();
      fx.text(l.x, this.headY() - 90, tr('remate.badTrip.quePasa'), '#ffffff', 36, 0.8);
    }
    if (this.cue('giants', GIANTS)) {
      sfx.boom();
      fx.text(this.mid, -270, tr('remate.badTrip.jaja'), '#3ddc97', 44, 0.8);
      this.match.camera.shake(10);
    }
    this.each('gum', GUM, SOBER - 0.25, 0.25, (i) => {
      if (i % 2) sfx.jump();
      else sfx.swing();
      this.match.camera.shake(6);
    });
    if (t >= GULP && t < SOBER && Math.random() < 0.6) fx.glow(this.mid + rand(-360, 360), rand(-280, -20), COLORS[Math.floor(rand(0, COLORS.length))], rand(5, 12), 0.6, rand(-60, 60), -70);

    // lo que le pasa al rival
    const f = this.fate;
    this.tilt = Math.sin(t * 5) * 0.07 * this.trip();
    if (t >= GULP && t < SOBER) {
      const float = ramp(t, GULP + 0.3, GIANTS) * (1 - ramp(t, GUM - 0.2, GUM));
      f.dy = -float * (60 + Math.sin(t * 7) * 18);
      f.rot = float * Math.sin(t * 4) * 0.5;
      const g = ramp(t, GUM, GUM + 0.25);
      const s = Math.sin((t - GUM) * Math.PI * 2.6);
      f.sy = 1 + g * s * 0.95;
      f.sx = 1 - g * s * 0.5;
      this.mode = t < GIANTS ? 'dazed' : 'hurt';
    }
    if (this.cue('sober', SOBER)) {
      Object.assign(f, { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1 });
      this.mode = 'idle';
      l.facing = dir; // hacia la farola
      this.slam({ freeze: 0.35, flash: '#000000', flashA: 1, sound: false });
      sfx.glass();
    }
    if (t >= SOBER) {
      // abrazado a la farola, meciéndose
      f.dx = dir * 6;
      f.rot = dir * (0.12 + Math.sin(t * 3) * 0.03);
    }
    if (this.cue('sorry', SORRY)) {
      sfx.land();
      fx.text(l.x - dir * 20, this.headY() - 100, tr('remate.badTrip.perdoname'), '#ffffff', 44, 0.9, -dir * 0.05);
    }
    if (this.cue('sniff', SORRY + 0.5)) fx.text(l.x + dir * 20, this.headY() - 60, tr('remate.badTrip.snif'), '#7df9ff', 28, 0.7);
  }

  onWin() {
    this.hold('callGo', { form: this.coat });
    sfx.win();
    this.fx.text(this.w.x, this.headY(this.w) - 90, tr('remate.badTrip.siguiente'), '#3ddc97', 34, 1.2);
  }

  // ------------------------------------------------------------ fondo
  drawBackdrop(ctx, view) {
    const t = this.t;
    if (t >= SOBER) {
      this.drawStreet(ctx, view);
      return;
    }
    this.drawStage(ctx, view);
    const k = this.trip();
    if (k <= 0) return;
    ctx.save();
    ctx.globalAlpha = 0.88 * k;
    // columnas de colores que chorrean
    const n = 16;
    const cw = view.w / n;
    for (let i = -1; i <= n; i++) {
      ctx.fillStyle = COLORS[(i + 12 + Math.floor(t * 2)) % COLORS.length];
      ctx.beginPath();
      ctx.moveTo(i * cw, 0);
      for (let y = 0; y <= view.h + 40; y += 40) ctx.lineTo(i * cw + Math.sin(y * 0.018 + t * 5 + i) * 26 * k, y);
      for (let y = view.h + 40; y >= 0; y -= 40) ctx.lineTo((i + 1) * cw + 2 + Math.sin(y * 0.018 + t * 5 + i + 1) * 26 * k, y);
      ctx.closePath();
      ctx.fill();
    }
    // goterones que caen desde arriba
    ctx.fillStyle = '#2a0f45';
    for (let i = 0; i < 11; i++) {
      const x = ((i * 0.618) % 1) * view.w;
      const len = ((t - GULP) * (50 + ((i * 41) % 90))) % (view.h * 0.6);
      const r = 10 + (i % 4) * 4;
      ctx.beginPath();
      ctx.roundRect(x - r * 0.5, -20, r, len + 20, r / 2);
      ctx.arc(x, len, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** La calle de noche en la que despierta. */
  drawStreet(ctx, view) {
    ctx.fillStyle = '#0d1230';
    ctx.fillRect(0, 0, view.w, view.h);
    circle(ctx, '#f2f0d8', view.w * 0.18, view.h * 0.18, 30, 0);
    circle(ctx, '#0d1230', view.w * 0.18 + 14, view.h * 0.18 - 6, 26, 0);
    this.layer(ctx, view, 0.4, () => {
      for (let i = -9; i <= 9; i++) {
        const h = 130 + ((i * i * 37 + 53) % 120);
        ctx.fillStyle = i % 2 ? '#171c44' : '#1d2352';
        ctx.fillRect(i * 110 - 52, -h, 100, h);
        ctx.fillStyle = '#6d6a45';
        for (let y = -h + 20; y < -40; y += 42) {
          if ((i + y) % 3 === 0) ctx.fillRect(i * 110 - 30, y, 16, 20);
        }
      }
    });
    this.layer(ctx, view, 1, () => {
      ctx.fillStyle = '#2b2f45';
      ctx.fillRect(-1500, 0, 3000, 400);
      ctx.fillStyle = '#3a3f5c';
      ctx.fillRect(-1500, 0, 3000, 14);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(-1500, 0, 3000, 4);
    });
    // farmacia de guardia al fondo, detrás de Loison
    this.layer(ctx, view, 1, () => {
      const x = this.to.w - this.dir * 60;
      const cx = x - this.dir * 62; // la cruz, apartada de los textos
      rect(ctx, '#e9edf2', x - 95, -190, 190, 190, 4, 4);
      rect(ctx, '#14402a', x - 85, -180, 170, 34, 3, 2);
      label(ctx, tr('remate.badTrip.farmacia'), x, -162, 24, '#7dffb0');
      rect(ctx, '#8fd6c0', x - 65, -128, 130, 128, 3, 3);
      const blink = Math.sin(this.t * 8) > -0.4 ? '#2fe07a' : '#12663a';
      rect(ctx, blink, cx - 9, -246, 18, 48, 2, 2.5);
      rect(ctx, blink, cx - 24, -231, 48, 18, 2, 2.5);
      rect(ctx, blink, cx - 8, -229, 16, 14, 0, 0);
    });
  }

  // ------------------------------------------------------------ en el mundo
  drawBack(ctx) {
    const { t, dir } = this;
    // Loisons gigantes asomando
    if (t >= GIANTS && t < SOBER) {
      const k = backOut(prog(t, GIANTS, GIANTS + 0.4));
      [[-270, 62, 0], [10, 78, 1.7], [290, 66, 3.1]].forEach(([dx, r, ph]) => {
        const y = lerp(110, -225, k) + Math.sin(t * 4 + ph) * 16;
        ctx.save();
        ctx.translate(this.mid + dir * dx, y);
        ctx.rotate(Math.sin(t * 3 + ph) * 0.2);
        face(ctx, this.w.cfg, 0, 0, r, 'win', t + ph, dir);
        ctx.restore();
      });
    }
    // la farola
    if (t >= SOBER) {
      const x = this.to.l + dir * 34;
      ctx.save();
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.moveTo(x - dir * 40, -250);
      ctx.lineTo(x - dir * 190, 4);
      ctx.lineTo(x + dir * 90, 4);
      ctx.fill();
      ctx.restore();
      rect(ctx, '#4a5068', x - 22, -14, 44, 14, 4, 3);
      rect(ctx, '#4a5068', x - 9, -262, 18, 250, 3, 3);
      rect(ctx, '#4a5068', Math.min(x, x - dir * 50), -266, 50, 12, 5, 3);
      oval(ctx, '#ffe9a8', x - dir * 48, -248, 20, 13, 0, 3);
    }
  }

  drawFront(ctx) {
    const { t, w, l, dir } = this;
    // el cartón volando hasta la boca
    if (t >= THROW && t < GULP) {
      const k = prog(t, THROW, GULP);
      const x = lerp(w.x + dir * 50, l.x - dir * 15, k);
      const y = lerp(-80, this.headY() + 14, k) - Math.sin(k * Math.PI) * 110;
      blotter(ctx, x, y, 30, t * 16 * dir, '#ff4f8b');
    }
    // elefantes rosas
    if (t >= GIANTS && t < SOBER) {
      const k = prog(t, GIANTS, SOBER);
      for (let i = 0; i < 3; i++) {
        const way = i % 2 ? -1 : 1;
        const x = this.mid + way * lerp(-520 - i * 90, 520 - i * 40, k);
        const y = [-235, -55, -175][i] + Math.sin(t * 6 + i * 2) * 22;
        elephant(ctx, x, y, way, t + i);
      }
    }
    // los brazos del rival rodeando la farola, y los lagrimones
    if (t >= SOBER) {
      const x = this.to.l + dir * 34;
      const y = this.headY() * 0.42;
      ctx.lineCap = 'round';
      for (const [dy, bend] of [[-4, 12], [16, -10]]) {
        for (const [width, color] of [[15, OUTLINE], [9, l.cfg.body.skin]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.beginPath();
          ctx.moveTo(l.x + dir * 4, y + dy);
          ctx.quadraticCurveTo(x + dir * 30, y + dy + bend, x - dir * 4, y + dy + 8);
          ctx.stroke();
        }
        circle(ctx, l.cfg.body.gloves || l.cfg.body.skin, x - dir * 6, y + dy + 8, 9, 2.5);
      }
      for (let i = 0; i < 4; i++) {
        const k = (t * 1.6 + i / 4) % 1;
        const side = i % 2 ? 1 : -1;
        oval(ctx, '#7df9ff', l.x + dir * 10 + side * (26 + k * 34), this.headY() + k * 70 - Math.sin(k * Math.PI) * 24, 4.5, 7, side * -0.5, 2);
      }
    }
  }

  // ------------------------------------------------------------ rótulos
  /** Presentación: la plancha de cartones perforados. */
  drawIntro(ctx, view) {
    const t = this.t;
    if (t < 0.85 || t > 2.25) return;
    const k = backOut(prog(t, 0.85, 1.2)) * (1 - ramp(t, 2.0, 2.25));
    const cols = 6;
    const rows = 5;
    const s = Math.min((view.h * 0.84) / rows, (view.w * 0.7) / cols);
    const W = s * cols;
    const H = s * rows;
    ctx.save();
    ctx.translate(view.w / 2, view.h / 2);
    ctx.scale(Math.max(0.01, k), Math.max(0.01, k));
    ctx.rotate(-0.04);
    rect(ctx, '#fdfbf7', -W / 2 - 10, -H / 2 - 10, W + 20, H + 20, 6, 5);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = -W / 2 + c * s;
        const y = -H / 2 + r * s;
        ctx.fillStyle = COLORS[(r + c + Math.floor(t * 8)) % COLORS.length];
        ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
        star(ctx, x + s / 2, y + s / 2, s * 0.24, s * 0.1, 5, 'rgba(255,255,255,0.75)', t * 2 + r + c, 0);
      }
    }
    // perforaciones
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    for (let c = 1; c < cols; c++) {
      ctx.moveTo(-W / 2 + c * s, -H / 2);
      ctx.lineTo(-W / 2 + c * s, H / 2);
    }
    for (let r = 1; r < rows; r++) {
      ctx.moveTo(-W / 2, -H / 2 + r * s);
      ctx.lineTo(W / 2, -H / 2 + r * s);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    face(ctx, this.w.cfg, 0, -s * 0.3, Math.min(70, s * 0.9), 'win', t, this.dir);
    text(ctx, pj(this.w.cfg, 'finisher.name').toUpperCase(), 0, H * 0.28, Math.min(58, s * 0.75), '#ffffff', -0.03, W - 30);
    ctx.restore();
  }

  /** Letras de colores que bailan. */
  drawTitle(ctx, view, pop) {
    const str = tr('remate.badTrip.menudoViaje');
    const size = Math.min(72, view.w * 0.085);
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.2);
    ctx.scale(pop, pop);
    const step = size * 0.52;
    [...str].forEach((ch, i) => {
      if (ch === ' ') return;
      const x = (i - (str.length - 1) / 2) * step;
      const wave = Math.sin(this.t * 7 + i * 0.7);
      text(ctx, ch, x, wave * 10, size, COLORS[i % COLORS.length], wave * 0.14);
    });
    ctx.restore();
  }
}

/** Cartón en la mano de Loison. */
function held(ctx) {
  blotter(ctx, 0, -12, 26, -0.2, '#ff4f8b');
}

/** Cartón: cuadradito de papel con una estrella. */
function blotter(ctx, x, y, size, rot, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  rect(ctx, color, -size / 2, -size / 2, size, size, 3, 2.5);
  circle(ctx, '#ffffff', 0, 0, size * 0.3, 0);
  star(ctx, 0, 0, size * 0.24, size * 0.1, 5, '#ffd23f', 0, 1);
  ctx.restore();
}

/** Elefante rosa de dibujos, flotando. `way` = hacia dónde mira. */
function elephant(ctx, x, y, way, t) {
  const pink = '#ff8fc8';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(way, 1);
  ctx.rotate(Math.sin(t * 4) * 0.12);
  for (const lx of [-30, -10, 14, 32]) rect(ctx, pink, lx - 7, 10, 14, 24 + Math.sin(t * 10 + lx) * 4, 6, 3);
  oval(ctx, pink, 0, 0, 46, 30, 0, 3);
  // trompa
  ctx.lineCap = 'round';
  for (const [width, color] of [[17, OUTLINE], [11, pink]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(56, -8);
    ctx.quadraticCurveTo(84, 4, 78 + Math.sin(t * 7) * 8, 28);
    ctx.stroke();
  }
  circle(ctx, pink, 44, -14, 24, 3);
  oval(ctx, '#ff6fb5', 30, -12, 15, 21, -0.25 + Math.sin(t * 9) * 0.25, 3);
  circle(ctx, '#ffffff', 53, -21, 6, 2);
  circle(ctx, OUTLINE, 55, -20, 2.5, 0);
  ctx.restore();
}

export default scene(BadTrip);
