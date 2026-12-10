// REMATE DE KALONG: «Barra libre». Se monta una discoteca: bola de espejos, focos y pista
// de colores. KalonG, tras la barra, le lanza chupitos que el rival se bebe del tirón; cada
// uno lo emborracha más (ve doble y toda la imagen se tambalea). La última, a morro de la
// botella gigante: un hipo enorme y se queda frito en la pista, roncando con un moco-globo.
import { Scene, scene, OUTLINE, FONT, lerp, rand, prog, ramp, backOut, text, circle, rect, oval, poly, face, sfx } from './scene.js';
import { tr, pj } from '../../i18n/index.js';
import { ITEMS } from '../specials/items.js';

const SHOTS = [2.6, 3.05, 3.5, 3.95];
const FLY = 0.4;
const POUR = 4.6;
const SLEEP = 6.1; // cae redondo
const NEON = ['#ff3dc8', '#3df5ff', '#ffe45c', '#7dff6a'];

function neon(ctx, str, x, y, size, color, maxW, on = 1) {
  ctx.save();
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.globalAlpha *= on;
  ctx.strokeStyle = color;
  ctx.globalAlpha *= 0.3;
  ctx.lineWidth = size * 0.32;
  ctx.strokeText(str, x, y, maxW);
  ctx.globalAlpha /= 0.3;
  ctx.lineWidth = size * 0.1;
  ctx.strokeText(str, x, y, maxW);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(str, x, y, maxW);
  ctx.restore();
}

class OpenBar extends Scene {
  static timing = { hitAt: 5.6, winAt: 7.2 };
  static bars = false;

  /** Chupitos ya bebidos. */
  drunk() {
    return SHOTS.filter((at) => this.t >= at + FLY).length + (this.t >= this.hitAt ? 2 : 0);
  }

  camera(t) {
    if (t >= ACT0 && t < this.winAt) return { x: this.mid + this.dir * 20, zoom: 1.12 };
    return null;
  }

  act(t) {
    const { w, l, fx, dir } = this;
    if (this.cue('beat', 0.9)) sfx.boom();
    this.each('bass', 1.2, this.winAt, 0.5, () => sfx.land());
    SHOTS.forEach((at, i) => {
      if (t >= at - 0.15 && t < at + 0.15) this.hold(t < at ? 'itemWind' : 'castThrow');
      if (this.cue(`throw${i}`, at)) sfx.swing();
      if (this.cue(`glup${i}`, at + FLY)) {
        fx.text(l.x + rand(-30, 30), this.headY() - 80, [tr('remate.openBar.glup'), tr('remate.openBar.glup'), tr('remate.openBar.hip'), tr('remate.openBar.otra')][i], NEON[i], 40, 0.8);
        sfx.splash();
        this.wobble = 0.6;
      }
    });
    if (t >= SHOTS.at(-1) + 0.15 && t < this.winAt) this.hold('callGo');
    const d = this.drunk();
    // cada vez más borracho: se tambalea él y se tambalea la imagen
    if (t >= SHOTS[0] + FLY && t < SLEEP) {
      this.mode = 'dazed';
      this.fate.rot = Math.sin(t * 2.3) * 0.08 * d;
      this.fate.dx = Math.sin(t * 1.7) * 6 * d;
      this.fate.tint = `rgba(130,210,90,${Math.min(0.4, d * 0.07)})`;
    }
    this.tilt = t >= SHOTS[0] + FLY && t < this.winAt ? Math.sin(t * 1.6) * 0.012 * d : 0;
    if (this.cue('last', POUR - 0.2)) fx.text(this.to.l, -330, tr('remate.openBar.ultima'), '#ffe45c', 48, 1.2, -0.05);
    this.each('pour', POUR, this.hitAt - 0.15, 0.25, () => sfx.splash());
    if (this.cue('hic', this.hitAt)) {
      fx.impact(l.x, this.headY() - 20, 3, '#ff3dc8');
      for (const c of NEON) fx.debris(l.x, this.headY(), 8, c, 650);
      fx.text(l.x, this.headY() - 110, tr('remate.openBar.hic'), '#ffffff', 90, 1.2, 0);
      this.slam({ freeze: 0.4, flash: '#ff3dc8', flashA: 0.6 });
    }
    if (t >= this.hitAt && t < SLEEP) {
      const k = prog(t, this.hitAt, this.hitAt + 0.35);
      this.mode = 'air';
      this.fate.dy = -Math.sin(k * Math.PI) * 80;
    }
    if (this.cue('sleep', SLEEP)) {
      sfx.land();
      this.match.camera.shake(10);
      fx.dust(l.x, 0, 8);
    }
    if (t >= SLEEP) {
      this.mode = 'ko';
      Object.assign(this.fate, { rot: 0, dx: 0, dy: 0, tint: null });
      this.each('snore', SLEEP + 0.4, this.end, 0.9, () => fx.text(l.x - l.facing * 40, -90, tr('remate.openBar.zzz'), '#7df9ff', 34, 1.1, 0));
    }
  }

  onWin() {
    sfx.win();
    this.hold('itemWind', { prop: bottleProp });
  }

  drawLoser(ctx) {
    // ve doble: un fantasma desplazado
    const d = this.drunk();
    if (d && this.t < SLEEP) {
      ctx.save();
      ctx.globalAlpha = 0.3;
      super.drawLoser(ctx, { ...this.fate, dx: this.fate.dx + Math.sin(this.t * 3) * 10 * d, tint: null });
      ctx.restore();
    }
    super.drawLoser(ctx);
  }

  // ------------------------------------------------------------ discoteca
  drawBackdrop(ctx, view) {
    const t = this.t;
    ctx.fillStyle = '#14061f';
    ctx.fillRect(0, 0, view.w, view.h);
    // focos que barren
    ctx.save();
    ctx.globalAlpha = 0.16;
    for (let i = 0; i < 4; i++) {
      const x0 = view.w * (0.15 + i * 0.23);
      const a = Math.sin(t * (0.9 + i * 0.3) + i * 2) * 0.6;
      ctx.fillStyle = NEON[i];
      ctx.beginPath();
      ctx.moveTo(x0, 0);
      ctx.lineTo(x0 + Math.sin(a - 0.12) * view.h * 1.2, view.h);
      ctx.lineTo(x0 + Math.sin(a + 0.12) * view.h * 1.2, view.h);
      ctx.fill();
    }
    ctx.restore();
    // bola de espejos
    this.layer(ctx, view, 0.2, () => {
      const y = -view.groundY + 95;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -view.groundY);
      ctx.lineTo(0, y - 45);
      ctx.stroke();
      circle(ctx, '#9aa3b5', 0, y, 46, 4);
      for (let i = -3; i <= 3; i++) {
        for (let j = -3; j <= 3; j++) {
          if (i * i + j * j > 10) continue;
          ctx.fillStyle = (i + j + Math.floor(t * 6)) % 4 === 0 ? '#ffffff' : (i * j) % 2 ? '#c9d1e0' : '#6d7487';
          ctx.fillRect(i * 12 - 5, y + j * 12 - 5, 10, 10);
        }
      }
    });
    // altavoces y pared de ladrillo oscuro
    this.layer(ctx, view, 0.7, () => {
      ctx.fillStyle = '#1f0c2e';
      for (let y = -400; y < -60; y += 30) for (let x = -1400 + ((y / 30) % 2) * 40; x < 1400; x += 80) ctx.fillRect(x, y, 74, 26);
      for (const s of [-1, 1]) {
        const x = s * 560;
        rect(ctx, '#111018', x - 70, -260, 140, 260, 8, 4);
        for (const [y, r] of [[-200, 36], [-95, 52]]) {
          const p = 1 + Math.max(0, Math.sin(t * Math.PI * 4)) * 0.08;
          circle(ctx, '#2c2a36', x, y, r * p, 3);
          circle(ctx, '#55526a', x, y, r * 0.4 * p, 2);
        }
      }
    });
    // pista de baile
    this.layer(ctx, view, 1, () => {
      ctx.fillStyle = '#0c0614';
      ctx.fillRect(-1500, 0, 3000, 400);
      for (let j = 0; j < 3; j++) {
        for (let i = -16; i < 16; i++) {
          const c = (i + j + Math.floor(t * 4)) % 4;
          ctx.fillStyle = ['#5a1650', '#174a5c', '#5a5216', '#1f5a24'][(c + 4) % 4];
          ctx.fillRect(i * 90 + 2, j * 40 + 2, 86, 36);
        }
      }
    });
  }

  drawFront(ctx) {
    const { t, w, l, dir } = this;
    // mostrador delante de KalonG
    if (t >= 2.2) {
      const k = backOut(prog(t, 2.2, 2.5));
      const x = this.to.w - this.dir * 10;
      ctx.save();
      ctx.translate(x, (1 - k) * 120);
      rect(ctx, '#7a4b2e', -100, -52, 200, 52, 4, 4);
      rect(ctx, '#a8693d', -110, -60, 220, 12, 5, 3);
      ctx.fillStyle = '#ff3dc8';
      ctx.fillRect(-90, -28, 180, 5);
      for (const bx of [-80, 70]) {
        ctx.save();
        ctx.translate(bx, -78);
        ctx.scale(0.7, 0.7);
        ITEMS.bottle.draw(ctx);
        ctx.restore();
      }
      ctx.restore();
    }
    // chupitos volando
    SHOTS.forEach((at) => {
      const k = prog(t, at, at + FLY);
      if (t < at || k >= 1) return;
      const x = lerp(w.x + dir * 40, l.x + dir * -10, k);
      const y = lerp(-110, this.headY() + 10, k) - Math.sin(k * Math.PI) * 110;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(k * 6 * dir);
      poly(ctx, 'rgba(220,240,255,0.7)', [[-11, -16], [11, -16], [8, 14], [-8, 14]], 3);
      ctx.fillStyle = '#c86a14';
      ctx.fillRect(-8, -4, 16, 16);
      ctx.restore();
    });
    // la botella gigante, a morro
    const b = Math.min(ramp(t, POUR - 0.3, POUR), 1 - ramp(t, this.hitAt, this.hitAt + 0.3));
    if (b > 0) {
      const hx = l.x + this.fate.dx;
      const hy = this.headY();
      if (t >= POUR && t < this.hitAt) {
        ctx.fillStyle = 'rgba(200,105,20,0.9)';
        ctx.fillRect(hx - 6 + Math.sin(t * 30) * 2, hy - 150, 12, 140);
      }
      ctx.save();
      ctx.translate(hx + 30, hy - 175 - (1 - b) * 300);
      ctx.rotate(Math.PI * 0.85 + Math.sin(t * 4) * 0.05);
      ctx.scale(3.2, 3.2);
      ITEMS.bottle.draw(ctx);
      ctx.restore();
    }
    // moco-globo al dormir
    if (t >= SLEEP + 0.3) {
      const r = 8 + Math.abs(Math.sin((t - SLEEP) * 1.8)) * 16;
      circle(ctx, 'rgba(200,255,200,0.6)', l.x - l.facing * 70, -38 - r * 0.7, r, 2);
    }
  }

  /** Cara de KalonG en un círculo de neón. */
  drawIntro(ctx, view) {
    const t = this.t;
    if (t < 0.85 || t > 2.25) return;
    const out = ramp(t, 2.0, 2.25);
    const on = t < 1.0 ? (Math.floor(t * 30) % 2) : 1;
    ctx.save();
    ctx.globalAlpha = 1 - out;
    ctx.fillStyle = 'rgba(10,3,16,0.8)';
    ctx.fillRect(0, 0, view.w, view.h);
    const cx = view.w / 2 - Math.min(210, view.w * 0.22);
    const cy = view.h * 0.5;
    ctx.globalAlpha = (1 - out) * on;
    for (const [lw, a, c] of [[22, 0.25, '#7dff6a'], [6, 1, '#7dff6a'], [2, 1, '#ffffff']]) {
      ctx.save();
      ctx.globalAlpha *= a;
      ctx.strokeStyle = c;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(cx, cy, 105, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    face(ctx, this.w.cfg, cx, cy + 6, 72, 'attack', t, 1);
    const tx = view.w / 2 + Math.min(150, view.w * 0.16);
    const k = t > 1.15 ? 1 : Math.floor(t * 40) % 2;
    neon(ctx, tr('remate.openBar.esteVa'), tx, cy - 30, 54, '#ff3dc8', view.w * 0.48, k);
    neon(ctx, pj(this.w.cfg, 'finisher.name').toUpperCase(), tx, cy + 40, 36, '#3df5ff', view.w * 0.44, t > 1.35 ? 1 : 0);
    ctx.restore();
  }

  /** Cartel de neón del bar. */
  drawTitle(ctx, view, pop) {
    const W = Math.min(520, view.w * 0.68);
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.2);
    ctx.scale(pop, pop);
    rect(ctx, 'rgba(20,6,31,0.92)', -W / 2, -64, W, 128, 18, 5);
    neon(ctx, tr('remate.openBar.aTuSalud'), 0, -6, 70, '#ff3dc8', W - 50, Math.random() < 0.08 ? 0.4 : 1);
    neon(ctx, tr('remate.openBar.barraLibre'), 0, 42, 26, '#7dff6a', W - 50);
    ctx.restore();
  }
}

const ACT0 = 2.2;

function bottleProp(ctx) {
  ctx.rotate(-Math.PI / 2);
  ctx.translate(0, ITEMS.bottle.grip);
  ITEMS.bottle.draw(ctx);
}

export default scene(OpenBar);
