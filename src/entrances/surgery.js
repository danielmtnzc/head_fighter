// ENTRADA DE DOBLE V: «Quirófano». Se enciende la lámpara de operaciones y está tumbado en la
// camilla mientras el monitor marca el pulso. El cirujano le abre la rodilla con un taladro
// (una lupa la enseña por dentro, con sus tornillos), un rayo X ilumina la pantalla y le encaja
// la rótula (¡CLAC!). Él salta de la camilla a su sitio y el quirófano se va por donde ha venido.
// Rótulo de monitor de constantes: «¡ALTA MÉDICA!».
import {
  Entrance, Puppet, SEG, OUTLINE, P, lerp, rand, prog, ramp, window01, write, badges, variant,
  paintPuppet, rect, circle, oval, poly, tone, noise, sfx,
} from './base.js';
import { ITEMS } from '../combat/specials/items.js';
import { tr, pj } from '../i18n/index.js';

const CLAC = 0.92; // la rótula entra en su sitio
const JUMP = [1.14, 1.5];
const OUT = [1.5, 2.05]; // se va el quirófano
const TABLE = -62; // altura del colchón
const BED = 150; // la camilla queda detrás de su sitio
const GREEN = '#5dff9b';
const XRAY = [0.7, 1.0]; // el rayo X ilumina la pantalla
const DRILL = [0.14, 0.64]; // el taladro trabaja la rodilla

/** Taladro de cirujano en la mano: el eje +x sigue al antebrazo, así que la broca va hacia delante. */
function drillProp(ctx) {
  rect(ctx, '#d7dde5', -4, -11, 30, 22, 6, 3);
  rect(ctx, '#2bb3a3', 4, -11, 8, 22, 1, 2.5);
  rect(ctx, '#2a2f3a', 22, -5, 10, 10, 2, 2.5);
  rect(ctx, '#8794a3', 32, -2.5, 26, 5, 1, 2.5);
  circle(ctx, '#ffd23f', 59, 0, 3.4, 1.5);
}

const LYING = P({ rot: -Math.PI / 2, dy: 0, lean: 0, headTilt: 0.15, af: [0.2, 0.2], ab: [0.1, 0.15], lf: [0.08, 0], lb: [-0.04, 0] });
const SIT = P({ rot: -0.7, lean: 0.5, headTilt: -0.1, af: [1.4, 0.2], ab: [1.2, 0.3], lf: [1.5, -0.2], lb: [1.35, -0.15] });
const PUSH = P({ lean: 0.5, headTilt: 0.1, af: [1.15, 0.2], asF: 2, ab: [0.95, 0.3], asB: 1.9, lf: [0.5, -0.5], lb: [-0.5, -0.1] });
const READY = P({ lean: -0.1, af: [2.5, 0.5], ab: [0.3, 1.4], lf: [0.4, -0.3], lb: [-0.35, -0.1] });
// el taladro, apuntando a la rodilla: el brazo, casi horizontal
const DRILLING = P({ lean: 0.12, headTilt: 0.1, af: [1.62, 0.12], asF: 1.55, ab: [0.5, 1.2], lf: [0.45, -0.3], lb: [-0.35, -0.1] });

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
    this.doc.set(DRILLING, { expr: 'attack', prop: drillProp });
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
    // el taladro: zumbido, chispas y los tornillos que van entrando
    this.each('drill', DRILL[0], DRILL[1], 0.06, (i) => {
      noise({ dur: 0.05, vol: 0.16, freq: 2600 + (i % 3) * 400, type: 'bandpass', q: 2 });
      tone({ type: 'sawtooth', f: 540 + (i % 4) * 60, dur: 0.06, vol: 0.05 });
      fx.glow(this.bedX + dir * 30, TABLE - 10, '#ffd23f', rand(3, 6), 0.3, rand(-120, 120), rand(-160, -40));
    });
    if (this.cue('brr', DRILL[0] + 0.05)) fx.text(this.bedX + dir * 80, TABLE - 120, tr('entrada.surgery.brrr'), '#fff3c4', 40, 0.55, dir * 0.1);
    if (this.cue('xray', XRAY[0])) {
      sfx.beep?.();
      tone({ type: 'sine', f: 300, f2: 1500, dur: 0.3, vol: 0.09 });
      noise({ dur: 0.3, vol: 0.1, freq: 3200, type: 'highpass' });
    }
    if (this.cue('push', CLAC - 0.22)) doc.set(PUSH, { expr: 'attack', rate: 26 });
    if (this.cue('clac', CLAC)) {
      const kx = this.bedX + dir * 30;
      fx.text(kx + dir * 20, TABLE - 95, tr('entrada.surgery.clac'), '#fff3c4', 46, 0.7, -dir * 0.12);
      fx.impact(kx, TABLE - 8, 2, '#fff3c4');
      sfx.hit(3);
      tone({ type: 'square', f: 1400, dur: 0.18, vol: 0.12, delay: 0.1 });
      p.set(SIT, { expr: 'win', rate: 20 });
      doc.set(READY, { expr: 'win' });
      fx.flash('#ffffff', 0.7);
      this.intro.cam.shake(10);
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

  /** Lupa sobre la rodilla abierta y rayo X (en pantalla, encima del mundo). */
  drawOverlay(ctx, view) {
    const t = this.t;
    const k = window01(t, 0.08, 1.45, 0.2, 0.2);
    if (k > 0) this.magnifier(ctx, view, k);
    const a = window01(t, XRAY[0], XRAY[1] + 0.08, 0.12, 0.14);
    if (a > 0) this.xray(ctx, view, a);
  }

  /** La lupa: la rodilla por dentro, con hueso, tornillos y la broca. */
  magnifier(ctx, view, k) {
    const t = this.t;
    const { x } = this.zone(view);
    const R = Math.min(118, view.w * 0.13) * (0.4 + 0.6 * ramp(t, 0.08, 0.32));
    const cy = view.h * 0.32;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.translate(x, cy);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.clip();
    // carne abierta
    ctx.fillStyle = '#9d2b3c';
    ctx.fillRect(-R, -R, R * 2, R * 2);
    ctx.fillStyle = '#c94a58';
    ctx.fillRect(-R, -R * 0.78, R * 2, R * 1.56);
    ctx.fillStyle = '#7a1c2c';
    ctx.fillRect(-R, -R * 0.2, R * 2, R * 0.4);
    // fémur arriba y tibia abajo, con el hueco de la rótula en medio
    const gap = R * 0.34;
    const bone = (y, up) => {
      ctx.beginPath();
      ctx.roundRect(-R * 0.34, up ? y - R : y, R * 0.68, R, R * 0.2);
      ctx.fillStyle = '#f4ead2';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
    };
    bone(-gap / 2, true);
    bone(gap / 2, false);
    // los tornillos van entrando uno a uno al paso de la broca
    const total = 4;
    const done = t < CLAC ? Math.floor(prog(t, DRILL[0], DRILL[1]) * total + 0.5) : total;
    for (let i = 0; i < total; i++) {
      const sx = (i % 2 ? 1 : -1) * R * 0.5;
      const sy = (i < 2 ? -1 : 1) * R * 0.52;
      circle(ctx, '#2a1e1a', sx, sy, R * 0.095, 0);
      if (i < done) {
        circle(ctx, '#aeb7c4', sx, sy, R * 0.085, 2);
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.6;
        const a = t * 12 + i;
        ctx.beginPath();
        ctx.moveTo(sx + Math.cos(a) * R * 0.06, sy + Math.sin(a) * R * 0.06);
        ctx.lineTo(sx - Math.cos(a) * R * 0.06, sy - Math.sin(a) * R * 0.06);
        ctx.stroke();
      }
    }
    // la rótula entra en su hueco; luego, las puntadas que cierran
    if (t >= CLAC - 0.2) {
      const d = ramp(t, CLAC - 0.2, CLAC);
      ctx.save();
      ctx.translate(0, lerp(-R * 0.9, 0, d));
      ctx.scale(R / 40, R / 40);
      ITEMS.kneecap.draw(ctx);
      ctx.restore();
    }
    if (t >= CLAC + 0.05) {
      const c = ramp(t, CLAC + 0.05, CLAC + 0.4);
      ctx.fillStyle = '#f0bd97';
      ctx.fillRect(-R, -R, R * 2, R * (1 - 0.2 + 0.2) * 2 * c * 0.5);
      ctx.fillRect(-R, R - R * c, R * 2, R * c);
      ctx.strokeStyle = '#1a1026';
      ctx.lineWidth = 2.5;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(i * R * 0.3 - 5, -R * 0.12 * c);
        ctx.lineTo(i * R * 0.3 + 5, R * 0.12 * c);
        ctx.moveTo(i * R * 0.3 + 5, -R * 0.12 * c);
        ctx.lineTo(i * R * 0.3 - 5, R * 0.12 * c);
        ctx.stroke();
      }
    }
    // la broca baja a cada tornillo
    if (t < CLAC - 0.1) {
      const j = (Math.floor(prog(t, DRILL[0], DRILL[1]) * total) % total);
      const bx = (j % 2 ? 1 : -1) * R * 0.5;
      const by = (j < 2 ? -1 : 1) * R * 0.52;
      ctx.save();
      ctx.translate(bx + Math.sin(t * 60) * 1.4, by - R * 0.5);
      rect(ctx, '#8794a3', -R * 0.06, 0, R * 0.12, R * 0.5, 2, 2.5);
      rect(ctx, '#d7dde5', -R * 0.14, -R * 0.4, R * 0.28, R * 0.42, 5, 3);
      ctx.restore();
    }
    ctx.restore();
    // marco de la lupa
    ctx.lineWidth = Math.max(6, R * 0.09);
    ctx.strokeStyle = '#c9d3dc';
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(0, 0, R + Math.max(3, R * 0.045), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  /** Rayo X: la pantalla en negativo azul con los huesos de la pierna y sus tornillos. */
  xray(ctx, view, a) {
    const t = this.t;
    ctx.save();
    ctx.globalAlpha = 0.5 * a;
    ctx.fillStyle = '#07334d';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(120,230,255,0.16)';
    for (let y = 0; y < view.h; y += 5) ctx.fillRect(0, y, view.w, 1.6);
    // pierna en el visor, siguiendo a la camilla
    const [kx, ky] = this.toScreen(view, this.bedX + this.dir * 30, TABLE - 8);
    const z = this.intro.cam.zoom;
    const reach = 120 * z;
    const th = 15 * z;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#bff6ff';
    ctx.lineWidth = th;
    ctx.beginPath();
    ctx.moveTo(kx - this.dir * reach * 1.3, ky);
    ctx.lineTo(kx - this.dir * 24 * z, ky);
    ctx.moveTo(kx + this.dir * 24 * z, ky);
    ctx.lineTo(kx + this.dir * reach * 1.3, ky);
    ctx.stroke();
    ctx.strokeStyle = '#07334d';
    ctx.lineWidth = th * 0.45;
    ctx.beginPath();
    ctx.moveTo(kx - this.dir * reach * 1.3, ky);
    ctx.lineTo(kx - this.dir * 24 * z, ky);
    ctx.moveTo(kx + this.dir * 24 * z, ky);
    ctx.lineTo(kx + this.dir * reach * 1.3, ky);
    ctx.stroke();
    // los tornillos, brillando
    ctx.fillStyle = '#ffffff';
    for (const s of [-1, 1]) for (const u of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(kx + s * 40 * z * this.dir, ky + u * th * 0.7, 3.6 * z, 0, Math.PI * 2);
      ctx.fill();
    }
    // el hueco donde falta la rótula, con una flecha parpadeante
    if (Math.floor(t * 10) % 2) {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 3;
      ctx.strokeRect(kx - 26 * z, ky - th * 1.4, 52 * z, th * 2.8);
    }
    // barrido de la máquina
    const sweep = prog(t, XRAY[0], XRAY[1]) * view.w;
    ctx.fillStyle = 'rgba(180,250,255,0.5)';
    ctx.fillRect(sweep - 4, 0, 8, view.h);
    ctx.font = "bold 22px 'VT323', 'Courier New', monospace";
    ctx.fillStyle = '#bff6ff';
    ctx.textAlign = 'left';
    ctx.fillText(tr('entrada.surgery.rayosX'), 24, view.h - 28);
    ctx.fillText(tr('entrada.surgery.rotula'), 24, view.h - 52);
    ctx.restore();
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
    write(ctx, tr('entrada.surgery.alta'), 0, -52, { font: 'dot', size: 34, color: Math.floor(this.t * 6) % 2 ? '#fff3c4' : GREEN, maxW: bw - 40 });
    write(ctx, this.cfg.name.toUpperCase(), 0, -6, { font: 'dot', size: 66, color: '#ffffff', maxW: bw - 40, spacing: 3 });
    write(ctx, pj(this.cfg, 'tagline').toUpperCase(), 0, 32, { font: 'dot', size: 24, color: GREEN, maxW: bw - 40 });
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
