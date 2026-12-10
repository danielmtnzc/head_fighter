// REMATE DE CHEMI: «Lo he buscado». Toda la pantalla es un móvil: notificación de entrada,
// buscador que se teclea solo, tarjetas de pruebas que le llueven al rival... y un móvil
// gigante sale del suelo, le hace una foto y se lo traga. Acaba dentro de la pantalla como
// vídeo viral: corazones que no paran de subir y comentarios dándole la razón a Chemi.
import { Scene, scene, OUTLINE, FONT, lerp, rand, prog, ramp, backOut, pick, text, label, circle, rect, poly, face, drawFighter, sfx } from './scene.js';
import { tr, pj } from '../../i18n/index.js';

const TYPE = 2.35;
const PROOF = 3.7;
const RISE = 4.85; // sale el móvil gigante
const QUERY = tr('remate.searchIt.query');
const PROOFS = [
  tr('remate.searchIt.estudio'), tr('remate.searchIt.fuente'), tr('remate.searchIt.foto'), tr('remate.searchIt.grafica'),
  tr('remate.searchIt.wiki'), tr('remate.searchIt.dato'), tr('remate.searchIt.audio'), tr('remate.searchIt.pdf'),
];
const BLUE = '#22b8e8';
const COMMENTS = [
  tr('remate.searchIt.jajaja'), tr('remate.searchIt.chemiRazon'), tr('remate.searchIt.favoritos'), tr('remate.searchIt.historia'), tr('remate.searchIt.busca'),
];
const PH = { w: 210, h: 380 }; // móvil gigante

class SearchIt extends Scene {
  static timing = { hitAt: 5.5, winAt: 7.4 };
  static bars = false;

  constructor(match, side) {
    super(match, side);
    this.cardsIn = [];
  }

  camera(t) {
    if (t >= RISE && t < this.winAt) return { x: this.to.l - this.dir * 60, zoom: 1.05, y: -40 };
    if (t >= this.winAt) return { x: lerp(this.w.x, this.to.l, 0.5), zoom: 1.05, y: -40 };
    return null;
  }

  act(t) {
    const { w, l, fx } = this;
    if (this.cue('ding', 0.9)) sfx.select();
    if (t >= TYPE && t < PROOF) this.hold(Math.floor(t * 12) % 2 ? 'callGo' : 'callWind');
    this.each('key', TYPE + 0.15, PROOF - 0.35, 0.09, () => sfx.select());
    if (this.cue('enter', PROOF - 0.15)) {
      sfx.go();
      fx.flash('#7df9ff', 0.4);
    }
    this.each('proof', PROOF, PROOF + 1.0, 0.15, (i) => {
      this.cardsIn.push({ at: this.t, label: PROOFS[i % PROOFS.length], y: this.headY() + rand(-25, 60), hit: false, tilt: rand(-0.35, 0.35) });
      sfx.swing();
    });
    if (t >= PROOF && t < RISE) this.hold('castThrow');
    for (const c of this.cardsIn) {
      if (c.hit || t < c.at + 0.28) continue;
      c.hit = true;
      this.bonk({ y: c.y, color: pick([BLUE, '#fff3a8', '#35c46a']), word: pick([tr('remate.searchIt.lee'), tr('remate.searchIt.mira'), '', tr('remate.searchIt.zas')]), freeze: 0.03, power: 1, flash: 0 });
    }
    if (t >= RISE && t < this.winAt) this.hold('callGo');
    if (this.cue('rise', RISE)) {
      sfx.boom();
      this.match.camera.shake(14);
      fx.dust(this.to.l, 0, 14);
    }
    // absorbido por la pantalla
    const k = ramp(t, RISE + 0.35, this.hitAt);
    if (t >= RISE + 0.35 && t < this.hitAt) {
      this.mode = 'air';
      const s = lerp(1, 0.45, k);
      Object.assign(this.fate, { sx: s, sy: s, dy: -PH.h * 0.42 * k, rot: k * Math.PI * 4, dx: Math.sin(t * 20) * 4 * (1 - k) });
    }
    if (this.cue('suck', RISE + 0.35)) sfx.inhale();
    if (this.cue('snap', this.hitAt)) {
      this.slam({ freeze: 0.3, shake: 12, flash: '#ffffff' });
      sfx.glass();
      fx.text(this.to.l, -PH.h - 50, tr('remate.searchIt.clic'),'#ffffff', 48, 0.8);
    }
    if (t >= this.hitAt) this.fate.alpha = 0;
    this.each('like', this.hitAt + 0.4, this.end, 0.22, () => sfx.select());
  }

  onWin() {
    // mirando el móvil, satisfecho
    this.hold('itemWind', { prop: pocketPhone });
    sfx.win();
  }

  /** Cuántos corazones lleva el vídeo. */
  likes() {
    const k = prog(this.t, this.hitAt + 0.3, this.end);
    const n = Math.floor(k ** 2 * 2400000 + k * 12000);
    return n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.', ',')} M` : n >= 1e3 ? `${Math.floor(n / 1e3)} K` : String(n);
  }

  // ------------------------------------------------------------ pantalla del móvil
  drawBackdrop(ctx, view) {
    ctx.fillStyle = '#e9f1f7';
    ctx.fillRect(0, 0, view.w, view.h);
    // un muro de publicaciones al fondo
    this.layer(ctx, view, 0.45, () => {
      for (let i = -6; i <= 6; i++) {
        const x = i * 220;
        for (let j = 0; j < 3; j++) {
          const y = -470 + j * 150;
          rect(ctx, '#ffffff', x - 95, y, 190, 130, 14, 0);
          circle(ctx, '#cfe0ec', x - 70, y + 24, 12, 0);
          ctx.fillStyle = '#dbe7f0';
          ctx.fillRect(x - 50, y + 18, 110, 10);
          ctx.fillRect(x - 80, y + 50, 160, 8);
          ctx.fillRect(x - 80, y + 68, 130, 8);
          ctx.fillStyle = (i + j) % 3 ? '#cfe0ec' : '#ffd1dc';
          ctx.fillRect(x - 80, y + 88, 160, 28);
        }
      }
    });
    this.layer(ctx, view, 1, () => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1500, 0, 3000, 400);
      ctx.fillStyle = '#cfe0ec';
      ctx.fillRect(-1500, 0, 3000, 4);
      ctx.fillRect(-1500, 40, 3000, 2);
    });
  }

  drawBack(ctx) {
    const { t, l } = this;
    if (t < RISE) return;
    // el móvil gigante sale del suelo detrás del rival
    const up = backOut(prog(t, RISE, RISE + 0.35));
    const x = this.to.l;
    ctx.save();
    ctx.translate(x, (1 - up) * (PH.h + 60));
    rect(ctx, '#1a1d26', -PH.w / 2, -PH.h, PH.w, PH.h, 30, 5);
    const sx = -PH.w / 2 + 12;
    const sy = -PH.h + 34;
    const sw = PH.w - 24;
    const sh = PH.h - 64;
    rect(ctx, t < this.hitAt ? '#2a3042' : '#0d0f16', sx, sy, sw, sh, 8, 0);
    rect(ctx, '#3a3f4e', -26, -PH.h + 12, 52, 10, 5, 0);
    circle(ctx, '#3a3f4e', 0, -24, 10, 2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(sx, sy, sw, sh);
    ctx.clip();
    if (t < this.hitAt) {
      // visor de la cámara
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      for (const [cx, cy, a, b] of [[sx + 16, sy + 16, 1, 1], [sx + sw - 16, sy + 16, -1, 1], [sx + 16, sy + sh - 16, 1, -1], [sx + sw - 16, sy + sh - 16, -1, -1]]) {
        ctx.beginPath();
        ctx.moveTo(cx, cy + 26 * b);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + 26 * a, cy);
        ctx.stroke();
      }
      if (Math.floor(t * 4) % 2) circle(ctx, '#ff3d5a', sx + sw - 24, sy + 40, 7, 0);
    } else {
      // el vídeo viral con el rival dentro
      ctx.fillStyle = '#7fc3ea';
      ctx.fillRect(sx, sy, sw, sh * 0.7);
      ctx.fillStyle = '#9be08f';
      ctx.fillRect(sx, sy + sh * 0.7, sw, sh * 0.3);
      ctx.save();
      ctx.translate(0, sy + sh * 0.86);
      const fs = Math.min(1.25, (sh * 0.72) / (-this.headY() + this.headR() * 1.3));
      ctx.scale(fs, fs);
      ctx.translate(-l.x, -l.y);
      const st = l.state;
      l.state = 'dazed';
      l.dizzyT = 1;
      drawFighter(ctx, l);
      l.dizzyT = 0;
      l.state = st;
      ctx.restore();
      // interfaz del vídeo
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(sx, sy + sh - 30, sw, 30);
      ctx.fillStyle = '#ff3d5a';
      ctx.fillRect(sx + 8, sy + sh - 18, (sw - 16) * prog(t, this.hitAt, this.end + 1), 5);
      label(ctx, `♥ ${this.likes()}`, sx + sw - 10, sy + 18, 20, '#ffffff', { align: 'right' });
      rect(ctx, '#ff3d5a', sx + 8, sy + 8, 64, 22, 6, 0);
      label(ctx, 'VIRAL', sx + 40, sy + 20, 16, '#ffffff');
    }
    ctx.restore();
    ctx.restore();
  }

  drawFront(ctx) {
    const { t, w, l, dir } = this;
    for (const c of this.cardsIn) {
      if (c.hit) continue;
      const k = prog(t, c.at, c.at + 0.28);
      ctx.save();
      ctx.translate(lerp(w.x + dir * 60, l.x, k), lerp(-110, c.y, k) - Math.sin(k * Math.PI) * 50);
      ctx.rotate(c.tilt);
      rect(ctx, '#ffffff', -34, -25, 68, 50, 7);
      rect(ctx, BLUE, -34, -25, 68, 15, [7, 7, 0, 0], 2);
      text(ctx, c.label, 0, 8, 20, '#ffd23f', 0, 60);
      ctx.restore();
    }
    // comentarios que van saliendo junto al vídeo
    if (t >= this.hitAt + 0.5) {
      const n = Math.min(COMMENTS.length, Math.floor((t - this.hitAt - 0.5) / 0.4) + 1);
      for (let i = 0; i < n; i++) {
        const age = t - this.hitAt - 0.5 - i * 0.4;
        const y = -PH.h + 30 + i * 52 - Math.min(age, 3) * 4;
        const side = -dir; // hacia el lado de Chemi, que siempre cabe en pantalla
        const x = this.to.l + side * (PH.w / 2 + 20);
        const s = backOut(prog(age, 0, 0.2));
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(s * side, s);
        ctx.font = `18px ${FONT}`;
        const wd = (ctx.measureText(COMMENTS[i])?.width || 120) + 24;
        rect(ctx, '#ffffff', 0, -16, wd, 32, 16, 2.5);
        ctx.scale(side, 1);
        label(ctx, COMMENTS[i], side * (wd / 2), 1, 18, OUTLINE);
        ctx.restore();
      }
    }
  }

  drawScreen(ctx, view) {
    const { t } = this;
    // buscador que se teclea solo
    if (t >= TYPE && t < RISE) {
      const inK = backOut(prog(t, TYPE, TYPE + 0.25));
      const out = ramp(t, RISE - 0.25, RISE);
      const W = Math.min(560, view.w * 0.78);
      ctx.save();
      ctx.translate(view.w / 2, 96 - out * 200);
      ctx.scale(inK, inK);
      rect(ctx, '#ffffff', -W / 2, -32, W, 64, 32, 4);
      circle(ctx, '#ffffff', -W / 2 + 36, -4, 12, 4);
      ctx.lineWidth = 6;
      ctx.strokeStyle = OUTLINE;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-W / 2 + 45, 6);
      ctx.lineTo(-W / 2 + 56, 18);
      ctx.stroke();
      const n = Math.floor(QUERY.length * prog(t, TYPE + 0.15, PROOF - 0.35));
      const cursor = Math.floor(t * 5) % 2 ? '|' : ' ';
      label(ctx, QUERY.slice(0, n) + cursor, -W / 2 + 70, 2, 32, '#22323f', { align: 'left', maxW: W - 100 });
      if (t >= PROOF - 0.15) {
        rect(ctx, '#ffffff', -W / 2, 40, W, 46, 12, 3);
        label(ctx, tr('remate.searchIt.resultado', { nombre: this.w.cfg.name.toUpperCase() }),0, 63, 26, '#1f9e5a', { maxW: W - 30 });
      }
      ctx.restore();
    }
  }

  /** Marco del móvil con su barra de estado. */
  drawFrame(ctx, view) {
    const b = 14;
    ctx.fillStyle = '#12141b';
    ctx.beginPath();
    ctx.rect(0, 0, view.w, view.h);
    ctx.roundRect(b, b, view.w - b * 2, view.h - b * 2, 26);
    ctx.fill('evenodd');
    rect(ctx, '#12141b', view.w / 2 - 70, b - 2, 140, 22, 11, 0);
    if (this.t < 0.3) return;
    label(ctx, '12:00', b + 30, b + 14, 18, '#22323f', { align: 'left' });
    rect(ctx, 'rgba(0,0,0,0)', view.w - b - 58, b + 6, 34, 16, 4, 2);
    ctx.fillStyle = '#35c46a';
    ctx.fillRect(view.w - b - 55, b + 9, 26, 10);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = '#22323f';
      ctx.fillRect(view.w - b - 90 + i * 7, b + 18 - i * 4, 5, 4 + i * 4);
    }
  }

  /** Notificación que baja desde arriba. */
  drawIntro(ctx, view) {
    const t = this.t;
    if (t < 0.85 || t > 2.25) return;
    const k = backOut(prog(t, 0.85, 1.15));
    const out = ramp(t, 2.0, 2.25);
    const W = Math.min(620, view.w * 0.82);
    const H = 170;
    ctx.save();
    ctx.fillStyle = `rgba(20,30,40,${0.35 * (1 - out)})`;
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.translate(view.w / 2, lerp(-H, view.h * 0.36, k) - out * view.h * 0.6);
    rect(ctx, 'rgba(255,255,255,0.96)', -W / 2, -H / 2, W, H, 26, 4);
    rect(ctx, BLUE, -W / 2 + 22, -H / 2 + 22, 126, 126, 28, 3);
    face(ctx, this.w.cfg, -W / 2 + 85, -H / 2 + 88, 50, 'attack', t, 1);
    const tx = -W / 2 + 170;
    label(ctx, tr('remate.searchIt.ahora', { nombre: this.w.cfg.name.toUpperCase() }),tx, -H / 2 + 36, 22, '#7a8a96', { align: 'left', maxW: W - 200 });
    label(ctx, tr('remate.searchIt.busqueda'),tx, -6, 48, '#22323f', { align: 'left', maxW: W - 200 });
    label(ctx, pj(this.w.cfg, 'finisher.name'), tx, 44, 28, BLUE, { align: 'left', maxW: W - 200 });
    ctx.restore();
  }

  /** Bocadillo de chat con doble check. */
  drawTitle(ctx, view, pop) {
    const W = Math.min(420, view.w * 0.56);
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.21);
    ctx.scale(pop, pop);
    poly(ctx, BLUE, [[W / 2 - 40, 40], [W / 2 + 18, 70], [W / 2 - 4, 20]], 5);
    rect(ctx, BLUE, -W / 2, -58, W, 116, 30, 5);
    ctx.fillStyle = BLUE;
    ctx.fillRect(W / 2 - 44, 18, 40, 24);
    text(ctx, tr('remate.searchIt.razon'),-14, -4, 78, '#ffffff', 0, W - 110);
    label(ctx, '✓✓', W / 2 - 34, 36, 22, '#bff3ff');
    ctx.restore();
  }
}

/** Móvil en la mano. */
function pocketPhone(ctx) {
  ctx.rotate(-Math.PI / 2);
  rect(ctx, '#1a1d26', -9, -34, 18, 32, 4, 2);
  rect(ctx, BLUE, -6, -31, 12, 24, 2, 0);
}

export default scene(SearchIt);
