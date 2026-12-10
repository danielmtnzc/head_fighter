// REMATE DE RAYO: «El apagón». Una bombilla baja, parpadea y revienta: todo a oscuras.
// Solo se ven los ojos asustados del rival y, en cada relámpago, un fogonazo congelado de
// Rayo pegándole desde otro sitio. Cae el rayo gordo, vuelve la luz y el rival, frito y con
// los pelos de punta, cae tieso como un tablón.
import { Scene, scene, OUTLINE, FONT, lerp, rand, prog, ramp, backOut, text, label, circle, rect, face, drawFighterTinted, sfx } from './scene.js';
import { tr, pj } from '../../i18n/index.js';

const DARK = 2.2; // revienta la bombilla
const FLASHES = [2.75, 3.15, 3.5, 3.82, 4.1, 4.36, 4.6]; // fogonazos
const POSES = ['punchHit', 'kickHit', 'dashGo', 'uppercut', 'flurryA', 'kickHit', 'punchHit'];
const SPOTS = [-90, 95, -70, 80, -105, 60, -85]; // dónde aparece Rayo respecto al rival
const FLASH = 0.13;
const CHARGE = 4.85;
const LIGHTS = 0.55; // tras el rayo gordo vuelve la luz
const TIMBER = 6.45; // empieza a caer tieso

class Blackout extends Scene {
  static timing = { hitAt: 5.55, winAt: 7.25 };
  static bars = false;

  /** 0 a oscuras, 1 con luz. */
  light() {
    const t = this.t;
    if (t < DARK) return 1;
    return ramp(t, this.hitAt + LIGHTS, this.hitAt + LIGHTS + 0.15);
  }

  /** Índice del fogonazo en curso, o -1. */
  flashing() {
    return FLASHES.findIndex((at) => this.t >= at && this.t < at + FLASH);
  }

  camera(t) {
    if (t >= DARK && t < this.hitAt + LIGHTS) return { x: this.l.x - this.dir * 20, zoom: 1.45 };
    if (t >= this.hitAt + LIGHTS && t < this.winAt) return { x: this.mid + this.dir * 30, zoom: 1.2 };
    return null;
  }

  act(t) {
    const { w, l, fx, dir } = this;
    if (this.cue('bulb', 0.9)) sfx.select();
    this.each('buzz', 1.5, 2.0, 0.17, () => sfx.beep());
    if (this.cue('pop', DARK)) {
      sfx.glass();
      fx.flash('#fff6c2', 0.7);
    }
    if (t >= DARK && t < CHARGE) {
      // a oscuras, Rayo salta de un sitio a otro
      const i = this.flashing();
      const at = i >= 0 ? i : FLASHES.findIndex((a) => a > t) - 1;
      const n = Math.max(0, at);
      w.x = l.x + SPOTS[n] * (n % 2 ? 1 : -1) * dir;
      w.facing = Math.sign(l.x - w.x) || dir;
      w.y = POSES[n] === 'uppercut' ? -30 : 0;
      this.hold(POSES[n]);
    }
    FLASHES.forEach((at, i) => {
      if (this.cue(`zap${i}`, at)) {
        this.bonk({ y: this.headY() + rand(-10, 30), color: '#ffe45c', word: [tr('remate.blackout.zas'), tr('remate.blackout.bzzt'), tr('remate.blackout.paf'), tr('remate.blackout.chisp')][i % 4], power: 1, freeze: 0.06, flash: 0 });
        sfx.shoot();
        this.fate.rot = rand(-0.25, 0.25);
        this.fate.dx = rand(-14, 14);
      }
    });
    // se planta y llama al rayo
    if (t >= CHARGE && t < this.winAt) {
      w.x = this.to.w;
      w.y = 0;
      w.facing = dir;
      this.hold(t < this.hitAt ? 'slamUp' : 'castThrow');
      if (t < this.hitAt && Math.random() < 0.6) fx.bolt(w.x + rand(-60, 60), -260, w.x + rand(-20, 20), this.headY(w) - 50, '#7df9ff');
      this.fate.rot = this.fate.dx = 0;
    }
    if (this.cue('charge', CHARGE)) sfx.inhale();
    if (this.cue('strike', this.hitAt)) {
      for (let i = 0; i < 3; i++) fx.bolt(l.x + rand(-40, 40), -520, l.x + rand(-10, 10), this.headY() + 10, i ? '#ffe45c' : '#ffffff', 0.4);
      fx.impact(l.x, this.headY(), 3, '#ffe45c');
      this.slam({ freeze: 0.25, flash: '#fff6c2' });
      sfx.shotgun();
    }
    if (t >= this.hitAt && t < this.hitAt + LIGHTS) {
      this.mode = 'hurt';
      this.fate.dx = rand(-7, 7);
      if (Math.random() < 0.7) fx.bolt(l.x + rand(-70, 70), -380, l.x + rand(-15, 15), -10, '#ffe45c', 0.08);
      this.each('fizz', this.hitAt + 0.1, this.hitAt + LIGHTS, 0.15, () => sfx.shoot());
    }
    if (this.cue('lights', this.hitAt + LIGHTS)) {
      sfx.ko();
      this.fate.dx = 0;
    }
    // frito, echando humo; luego cae tieso hacia atrás
    if (t >= this.hitAt + LIGHTS) {
      this.mode = t < TIMBER + 0.45 ? 'dazed' : 'ko';
      this.fate.tint = t < TIMBER + 0.45 ? 'rgba(24,16,20,0.85)' : null;
      if (Math.random() < 0.35) {
        fx.add({ type: 'puff', x: l.x + rand(-25, 25), y: this.headY() - 50, vx: rand(-15, 15), vy: rand(-90, -50), life: 0.9, max: 0.9, size: rand(6, 11), color: '#8d8794', alpha: 0.7, grow: 1.6 });
      }
      const k = prog(t, TIMBER, TIMBER + 0.45);
      this.fate.rot = t < TIMBER + 0.45 ? dir * k * k * (Math.PI / 2) : 0;
      this.fate.dy = 0;
    }
    if (this.cue('cough', TIMBER - 0.35)) fx.text(l.x, this.headY() - 70, tr('remate.blackout.cof'), '#cfcfd8', 34, 0.8, 0);
    if (this.cue('thud', TIMBER + 0.45)) {
      this.match.camera.shake(16);
      fx.dust(l.x + dir * 80, 0, 12);
      sfx.hit(3);
    }
  }

  onWin() {
    // se sopla la punta del dedo, como un pistolero
    this.hold('smokeDrag');
    sfx.win();
  }

  drawBackdrop(ctx, view) {
    const k = this.light();
    if (k > 0) this.drawStage(ctx, view);
    if (k < 1) {
      ctx.fillStyle = `rgba(4,3,12,${1 - k})`;
      ctx.fillRect(0, 0, view.w, view.h);
    }
    // fogonazo: cielo blanco azulado
    if (this.flashing() >= 0) {
      ctx.fillStyle = '#d9ecff';
      ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = '#9fb7d6';
      ctx.fillRect(0, this.groundY(view), view.w, view.h);
    }
  }

  drawWorld(ctx) {
    const t = this.t;
    if (this.light() >= 1 || t < DARK) return super.drawWorld(ctx);
    const i = this.flashing();
    this.l.flashT = 0;
    if (i >= 0) {
      // fotograma congelado: siluetas negras sobre el fogonazo
      drawFighterTinted(ctx, this.w, '#120c1e');
      this.drawLoser(ctx, { ...this.fate, tint: '#120c1e' });
    } else if (t < this.hitAt) {
      // a oscuras: los ojos del rival, que miran a todos lados
      const { l } = this;
      const look = Math.sin(t * 7) * 4;
      const hy = this.headY() - this.headR() * 0.12;
      const r = this.headR();
      for (const s of [-1, 1]) {
        circle(ctx, '#ffffff', l.x + s * r * 0.32 + this.fate.dx, hy, r * 0.17, 0);
        circle(ctx, OUTLINE, l.x + s * r * 0.32 + look + this.fate.dx, hy, r * 0.07, 0);
      }
      // y Rayo cargándose, en azul eléctrico
      if (t >= CHARGE) {
        ctx.save();
        ctx.globalAlpha = 0.5 + Math.random() * 0.4;
        drawFighterTinted(ctx, this.w, '#7df9ff');
        ctx.restore();
      }
    } else {
      // el rayo gordo ilumina al rival
      this.drawLoser(ctx, { ...this.fate, tint: '#fff6c2' });
    }
    this.drawFront(ctx);
    this.fx.draw(ctx);
  }

  drawFront(ctx) {
    const { t, l } = this;
    const since = t - this.hitAt;
    if (since >= 0 && since < LIGHTS + 0.25) {
      // columna del rayo gordo
      const wd = 60 * (1 - since / (LIGHTS + 0.4));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,228,92,0.4)';
      ctx.fillRect(l.x - wd, -900, wd * 2, 900);
      ctx.restore();
    }
    // pelos de punta, chamuscados
    if (since >= LIGHTS && t < TIMBER) {
      const hy = this.headY();
      const r = this.headR();
      ctx.save();
      ctx.translate(l.x, hy - r * 0.8);
      ctx.strokeStyle = '#120c1e';
      ctx.lineCap = 'round';
      ctx.lineWidth = 5;
      for (let i = -4; i <= 4; i++) {
        const a = -Math.PI / 2 + i * 0.28;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.25);
        for (let j = 1; j <= 3; j++) ctx.lineTo(Math.cos(a) * r * (0.4 + j * 0.18) + (j % 2 ? 5 : -5), Math.sin(a) * r * (0.25 + j * 0.2));
        ctx.stroke();
      }
      ctx.restore();
      // ojos que parpadean en la cara negra
      if (Math.floor(t * 2.5) % 4) {
        for (const s of [-1, 1]) circle(ctx, '#ffffff', l.x + s * r * 0.3, hy - r * 0.1, r * 0.12, 0);
      }
    }
    // chispa en la punta del dedo al celebrar
    if (t >= this.winAt) {
      const { w } = this;
      const x = w.x + this.dir * 16;
      const y = this.headY(w) + this.headR(w) * 0.45;
      if (Math.random() < 0.5) this.fx.bolt(x, y, x + rand(-18, 18), y - rand(20, 40), '#7df9ff', 0.08);
    }
  }

  drawScreen(ctx, view) {
    // parpadeo amarillento mientras dura la descarga
    const since = this.t - this.hitAt;
    if (since >= 0 && since < LIGHTS && Math.floor(since * 20) % 3 === 0) {
      ctx.fillStyle = 'rgba(255,240,150,0.25)';
      ctx.fillRect(0, 0, view.w, view.h);
    }
  }

  /** La bombilla que baja del techo, parpadea y revienta. */
  drawIntro(ctx, view) {
    const t = this.t;
    if (t < 0.85 || t > DARK + 0.3) return;
    // la habitación se va quedando en penumbra
    if (t < DARK) {
      ctx.fillStyle = `rgba(4,3,12,${0.7 * ramp(t, 0.85, 1.3) + (Math.floor(t * 17) % 3 === 0 && t > 1.5 ? 0.15 : 0)})`;
      ctx.fillRect(0, 0, view.w, view.h);
    }
    const drop = backOut(prog(t, 0.85, 1.25));
    const swing = Math.sin(t * 3.2) * 0.12 * (1 - prog(t, 1.3, 2));
    const on = t < DARK && !(t > 1.5 && Math.floor(t * 17) % 3 === 0);
    const len = view.h * 0.42 * drop;
    ctx.save();
    ctx.translate(view.w * 0.5, -10);
    ctx.rotate(swing);
    if (on) {
      ctx.globalAlpha = 0.18;
      circle(ctx, '#fff6c2', 0, len + 40, 190, 0);
      ctx.globalAlpha = 0.25;
      circle(ctx, '#fff6c2', 0, len + 40, 110, 0);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, len);
    ctx.stroke();
    rect(ctx, '#7a7f8c', -16, len, 32, 26, 4);
    if (t < DARK) {
      circle(ctx, on ? '#fff6c2' : '#5d5a4a', 0, len + 58, 38, 4);
      ctx.strokeStyle = on ? '#ff9f45' : '#3a382e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-10, len + 30);
      ctx.lineTo(-6, len + 60);
      ctx.lineTo(0, len + 50);
      ctx.lineTo(6, len + 60);
      ctx.lineTo(10, len + 30);
      ctx.stroke();
    } else {
      // casquillo roto y trocitos de cristal
      const k = prog(t, DARK, DARK + 0.3);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05;
        ctx.fillStyle = 'rgba(220,235,255,0.8)';
        ctx.fillRect(Math.cos(a) * 60 * k, len + 50 + Math.sin(a) * 40 * k + k * k * 80, 7, 7);
      }
    }
    ctx.restore();
    // la cara de Rayo, iluminada por la bombilla
    if (t < DARK) {
      const a = on ? 1 : 0.35;
      ctx.save();
      ctx.globalAlpha = a * ramp(t, 1.0, 1.25);
      face(ctx, this.w.cfg, view.w * 0.5 - Math.min(250, view.w * 0.26), view.h * 0.62, 64, 'attack', t, 1);
      text(ctx, tr('remate.blackout.seVaLaLuz'),view.w * 0.5 + Math.min(200, view.w * 0.2), view.h * 0.58, 54, '#fff6c2', -0.05, view.w * 0.4);
      label(ctx, pj(this.w.cfg, 'finisher.name').toUpperCase(),view.w * 0.5 + Math.min(200, view.w * 0.2), view.h * 0.69, 26, '#7df9ff', { maxW: view.w * 0.38 });
      ctx.restore();
    }
  }

  /** Letrero eléctrico que zumba y parpadea. */
  drawTitle(ctx, view, pop, alpha) {
    const flick = Math.random() < 0.12 ? 0.35 : 1;
    const W = Math.min(520, view.w * 0.66);
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.2);
    ctx.scale(pop, pop);
    rect(ctx, '#15131f', -W / 2, -58, W, 116, 12, 6);
    for (const x of [-W / 2 + 22, W / 2 - 22]) for (const y of [-38, 38]) circle(ctx, '#7a7f8c', x, y, 5, 2);
    ctx.globalAlpha = alpha * flick;
    ctx.font = `76px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(255,228,92,0.3)';
    ctx.strokeText(tr('remate.blackout.calambrazo'), 0, 4, W - 60);
    ctx.fillStyle = '#ffe45c';
    ctx.fillText(tr('remate.blackout.calambrazo'), 0, 4, W - 60);
    ctx.restore();
  }
}

export default scene(Blackout);
