// ENTRADA DE DOBLE V: «Quirófano». Se enciende la lámpara de operaciones y está tumbado en la
// camilla mientras el monitor marca el pulso. El cirujano le encaja la rótula (¡CLAC!), él
// salta de la camilla a su sitio y el quirófano se va por donde ha venido. Rótulo de monitor
// de constantes: «¡ALTA MÉDICA!».
import {
  Entrance, Puppet, SEG, OUTLINE, P, lerp, rand, prog, ramp, write, badges, variant,
  paintPuppet, rect, circle, oval, poly, tone, noise, sfx,
} from './base.js';
import { ITEMS } from '../combat/specials/items.js';

const CLAC = 0.92; // la rótula entra en su sitio
const JUMP = [1.14, 1.5];
const OUT = [1.5, 2.05]; // se va el quirófano
const TABLE = -62; // altura del colchón
const BED = 150; // la camilla queda detrás de su sitio
const GREEN = '#5dff9b';

const LYING = P({ rot: -Math.PI / 2, dy: 0, lean: 0, headTilt: 0.15, af: [0.2, 0.2], ab: [0.1, 0.15], lf: [0.08, 0], lb: [-0.04, 0] });
const SIT = P({ rot: -0.7, lean: 0.5, headTilt: -0.1, af: [1.4, 0.2], ab: [1.2, 0.3], lf: [1.5, -0.2], lb: [1.35, -0.15] });
const PUSH = P({ lean: 0.5, headTilt: 0.1, af: [1.15, 0.2], asF: 2, ab: [0.95, 0.3], asB: 1.9, lf: [0.5, -0.5], lb: [-0.5, -0.1] });
const READY = P({ lean: -0.1, af: [2.5, 0.5], ab: [0.3, 1.4], lf: [0.4, -0.3], lb: [-0.35, -0.1] });

class Surgery extends Entrance {
  static fonts = ['dot'];

  begin() {
    const p = this.p;
    const { dir, home } = this;
    p.rest('idle');
    this.bedX = home - dir * BED;
    // tumbado boca arriba, con la cabeza hacia fuera del escenario
    Object.assign(p, { x: this.bedX - dir * 22, y: TABLE - 4, onGround: true, shadow: false, facing: dir });
    p.set(LYING, { expr: 'hurt', rate: 60 });
    Object.assign(p.pose, LYING);

    const surgeon = variant(this.cfg, {
      art: { hair: 'bald', hairColor: '#9ad6c6', extra: [], smile: 'flat' },
      body: {
        shirt: '#3fa58e', shorts: '#348a77', shoes: '#e9edf2', gloves: '#bfe9ff', detail: 'crew', detailColor: '#2c7565',
        socks: null, kneeBrace: null, legs: 1.1, scale: 0.98, build: 'normal',
      },
    });
    this.doc = new Puppet(surgeon, 1 - this.side);
    Object.assign(this.doc, { x: this.bedX + dir * 105, facing: -dir, hidden: false });
    this.doc.set(READY, { expr: 'idle' });
    tone({ type: 'sine', f: 90, f2: 180, dur: 0.3, vol: 0.12 });
  }

  camera(t) {
    const k = ramp(t, JUMP[0], JUMP[1] + 0.1);
    return { x: lerp(this.bedX + this.dir * 55, this.home + this.dir * 70, k), zoom: 1.5, y: lerp(14, 0, k), speed: 9 };
  }

  /** Cuánto se ha ido el quirófano (0 = en su sitio, 1 = fuera). */
  gone(t) {
    return ramp(t, OUT[0], OUT[1]);
  }

  act(t, dt) {
    const { p, doc, fx, home, dir } = this;
    doc.step(dt);
    this.each('beep', 0.12, CLAC - 0.1, 0.32, () => tone({ type: 'square', f: 980, dur: 0.07, vol: 0.07 }));
    if (this.cue('push', CLAC - 0.22)) doc.set(PUSH, { expr: 'attack', rate: 26 });
    if (this.cue('clac', CLAC)) {
      const kx = this.bedX + dir * 30;
      fx.text(kx + dir * 20, TABLE - 95, '¡CLAC!', '#fff3c4', 46, 0.7, -dir * 0.12);
      fx.impact(kx, TABLE - 8, 2, '#fff3c4');
      sfx.hit(3);
      tone({ type: 'square', f: 1400, dur: 0.18, vol: 0.12, delay: 0.1 });
      p.set(SIT, { expr: 'win', rate: 20 });
      doc.set(READY, { expr: 'win' });
    }
    if (t >= JUMP[0] && t < JUMP[1]) {
      const k = prog(t, JUMP[0], JUMP[1]);
      p.facing = dir;
      p.x = lerp(this.bedX - dir * 22, home, k);
      p.y = lerp(TABLE - 4, 0, k) - Math.sin(k * Math.PI) * 50;
      p.onGround = false;
      if (this.cue('jump', JUMP[0])) {
        p.set('jumpUp', { expr: 'win', rate: 30 });
        sfx.jump();
      }
    }
    if (this.cue('land', JUMP[1])) {
      Object.assign(p, { x: home, y: 0, onGround: true, shadow: true });
      p.set('win', { expr: 'win', rate: 22 });
      p.pose.sx = 1.16;
      p.pose.sy = 0.84;
      fx.dust(home, 0, 10);
      sfx.win();
    }
    if (t >= OUT[0]) doc.x = this.bedX + dir * 105 - dir * this.gone(t) * 620;
    if (this.cue('wheels', OUT[0])) noise({ dur: 0.45, vol: 0.14, freq: 1400, type: 'bandpass' });
    if (this.cue('stand', 2.1)) p.set('idle', { expr: 'idle' });
  }

  drawBackdrop(ctx, view) {
    const k = ramp(this.t, 0, 0.15) * (1 - this.gone(this.t));
    if (k <= 0) return;
    ctx.fillStyle = `rgba(4,32,34,${0.72 * k})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }

  drawBack(ctx) {
    const t = this.t;
    const k = 1 - this.gone(t);
    if (k <= 0) return;
    const { dir } = this;
    ctx.save();
    ctx.translate(this.bedX - dir * this.gone(t) * 620, 0);
    // haz de luz y lámpara de quirófano
    const on = t > 0.12 && !(t > 0.18 && t < 0.24);
    const drop = -this.gone(t) * 260;
    ctx.save();
    ctx.translate(0, drop);
    if (on) {
      ctx.globalAlpha = 0.22;
      poly(ctx, '#fffbe0', [[-34, -262], [34, -262], [130, 0], [-130, 0]], 0);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(0, -600);
    ctx.lineTo(0, -292);
    ctx.stroke();
    oval(ctx, '#c9d3dc', 0, -276, 66, 22, 0, 4);
    for (const x of [-34, 0, 34]) circle(ctx, on ? '#fffbe0' : '#56616d', x, -264, 11, 2.5);
    ctx.restore();
    // monitor de constantes, del lado de fuera
    const mx = -dir * 150;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(mx, -130);
    ctx.lineTo(mx, -6);
    ctx.moveTo(mx - 26, -4);
    ctx.lineTo(mx + 26, -4);
    ctx.stroke();
    rect(ctx, '#4a5563', mx - 54, -214, 108, 86, 8, 4);
    rect(ctx, '#062016', mx - 45, -205, 90, 56, 3, 2);
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const fast = t >= CLAC ? 3.4 : 1.6;
    for (let i = 0; i <= 40; i++) {
      const ph = (i / 40 + t * fast) % 0.5;
      const y = ph > 0.2 && ph < 0.28 ? (ph < 0.24 ? -20 : 14) : 0;
      ctx.lineTo(mx - 42 + i * 2.1, -176 + y);
    }
    ctx.stroke();
    write(ctx, t >= CLAC ? '♥ 140' : '♥ 70', mx, -138, { font: 'dot', size: 20, color: '#fff' });
    // camilla
    for (const x of [-70, 70]) {
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(x, TABLE + 14);
      ctx.lineTo(x, -8);
      ctx.stroke();
      circle(ctx, '#2b303b', x, -7, 8, 3);
    }
    rect(ctx, '#8794a3', -108, TABLE + 12, 216, 12, 5, 3);
    rect(ctx, '#f1f6f8', -112, TABLE - 4, 224, 18, 9, 3);
    rect(ctx, '#7fc9b6', -dir * 80 - 26, TABLE - 14, 52, 12, 6, 3);
    ctx.restore();
  }

  drawFront(ctx) {
    const t = this.t;
    const { doc, dir } = this;
    if (this.gone(t) < 1) {
      paintPuppet(ctx, doc);
      // gorro y mascarilla del cirujano
      const r = doc.headR;
      const hy = doc.neck;
      oval(ctx, '#7fc9b6', doc.x, hy - r * 0.74, r * 0.86, r * 0.42, 0, 3);
      rect(ctx, '#e8fbff', doc.x + doc.facing * r * 0.34 - r * 0.44, hy + r * 0.28, r * 0.88, r * 0.5, 8, 2.5);
    }
    // la rótula, que llega desde las manos del cirujano hasta su rodilla
    if (t < CLAC) {
      const k = ramp(t, CLAC - 0.2, CLAC);
      const x = lerp(this.bedX + dir * 74, this.bedX + dir * 30, k);
      const y = lerp(TABLE - 74 + Math.sin(t * 9) * 4, TABLE - 8, k);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * 3);
      ctx.scale(0.8, 0.8);
      ITEMS.kneecap.draw(ctx);
      ctx.restore();
    }
  }

  drawCard(ctx, view) {
    const c = this.card(1.45);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const bw = Math.min(w, 430);
    const y = view.h * 0.34;
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(x, y);
    ctx.scale(c.pop, c.pop);
    rect(ctx, '#062016', -bw / 2, -86, bw, 172, 14, 6);
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 2;
    ctx.strokeRect(-bw / 2 + 9, -77, bw - 18, 154);
    write(ctx, '¡ALTA MÉDICA!', 0, -52, { font: 'dot', size: 34, color: Math.floor(this.t * 6) % 2 ? '#fff3c4' : GREEN, maxW: bw - 40 });
    write(ctx, this.cfg.name.toUpperCase(), 0, -6, { font: 'dot', size: 66, color: '#ffffff', maxW: bw - 40, spacing: 3 });
    write(ctx, this.cfg.tagline.toUpperCase(), 0, 32, { font: 'dot', size: 24, color: GREEN, maxW: bw - 40 });
    badges(ctx, this.cfg, 0, 58, { font: 'dot', size: 20, align: 'center', color: () => '#062016', h: 22 });
    // pulso recorriendo el borde de abajo
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 3;
    ctx.beginPath();
    const head = prog(this.t, 1.5, SEG - 0.1) * (bw - 18);
    for (let px = 0; px <= head; px += 5) {
      const ph = px % 80;
      ctx.lineTo(-bw / 2 + 9 + px, 92 + (ph > 30 && ph < 45 ? (ph < 38 ? -14 : 8) : 0) + rand(-0.4, 0.4));
    }
    ctx.stroke();
    ctx.restore();
  }
}

export default Surgery;
