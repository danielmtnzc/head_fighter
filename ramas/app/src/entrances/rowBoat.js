// ENTRADA DE HUESITO: «La familia, a remo». Llega de pie en la proa de una barca de madera con
// sus primos remando a compás. Al tocar la orilla salta a su sitio, cae en aterrizaje de
// superhéroe y se levanta gritando ¡PERRO SANXE!; los primos le jalean con los remos en alto y se
// vuelven por donde han venido. Rótulo: un grafiti en un trozo de pared de ladrillo, pintado con
// espray a golpes, con goterones, la frase a rotulador y pegatinas de grupo.
import { Entrance, Puppet, paintPuppet, OUTLINE, P, lerp, rand, prog, ramp, backOut, write, badges, rect, circle, poly, variant, scratch, tone, noise } from './base.js';
import { tr, pj } from '../i18n/index.js';

const ROW = [0, 1.2]; // llegada a remo
const JUMP = [1.22, 1.52];
const LAND = JUMP[1];
const SHOUT = 1.66;
const LEAVE = [1.9, 2.36];
const STROKE = 0.32; // lo que dura cada palada
const RED = '#c1272d';
const GREEN = '#1f9e5a';
const WOOD = '#8a5a32';
// las x de la barca se miden desde la punta de la proa, positivas hacia delante
const SEATS = [-274, -229, -184, -139, -94];
const HELM = -42; // sitio de Huesito
const BOW = -52; // dónde para la proa, respecto a su sitio

const PULL = P({ dy: 20, lean: -0.28, headTilt: 0.06, af: [0.7, 1.7], asF: 1.5, ab: [0.5, 1.8], asB: 1.5, lf: [1.45, -1.45], lb: [1.15, -1.25] });
const REACH = P({ ...PULL, lean: 0.4, headTilt: -0.15, af: [1.45, 0.15], asF: 2, ab: [1.25, 0.25], asB: 2 });
const CHEER = P({ ...PULL, lean: -0.05, af: [2.5, 0.2], asF: 2.2, ab: [-2.5, -0.2], asB: 2.2 });
const LOOKOUT = P({ lean: 0.12, headTilt: -0.05, af: [2.2, 0.75], asF: 2.8, ab: [-0.5, 0.6], lf: [0.55, -0.5], lb: [-0.35, -0.1] });
const SUPERHERO = P({ dy: 6, lean: 0.55, headTilt: -0.35, af: [-0.15, 0.2], asF: 1.35, ab: [-1.4, 0.3], lf: [1.2, -2.1], lb: [-0.2, -2.2] });

class RowBoat extends Entrance {
  static fonts = ['marker'];

  begin() {
    const crew = this.cfg.special.params?.crew || [];
    this.cousins = crew.slice(0, SEATS.length).map((m, i) => {
      const p = new Puppet(variant(this.cfg, m), this.side);
      Object.assign(p, { hidden: false, shadow: false, scale: 0.76, facing: this.dir });
      p.set(REACH);
      return { p, seat: SEATS[i] };
    });
    this.p.hidden = false;
    this.p.shadow = false;
    this.p.set(LOOKOUT, { expr: 'win' });
    this.move();
  }

  camera() {
    return this.focus(1, -6, -15);
  }

  /** x de la punta de la proa, vaivén y transparencia de la barca. */
  boat() {
    const t = this.t;
    const stop = this.home + this.dir * BOW;
    const arrive = 1 - (1 - prog(t, ROW[0], ROW[1])) ** 2;
    const leave = prog(t, LEAVE[0], LEAVE[1]) ** 2;
    const x = stop - this.dir * ((1 - arrive) * 520 + leave * 420);
    return { x, bob: Math.sin(t * 9) * 2.5, alpha: ramp(t, 0, 0.1) * (1 - ramp(t, LEAVE[1] - 0.14, LEAVE[1])) };
  }

  /** Fase de la palada, de 0 a 1 (media tirando dentro del agua y media volviendo por el aire). */
  stroke() {
    return (this.t / STROKE) % 1;
  }

  rowing() {
    return this.t < ROW[1] - 0.05 || this.t >= LEAVE[0];
  }

  /** Coloca a los que van a bordo. */
  move() {
    const { x, bob, alpha } = this.boat();
    const pulling = this.stroke() < 0.5;
    for (const { p: q, seat } of this.cousins) {
      q.x = x + this.dir * seat;
      q.y = 4 + bob;
      q.alpha = alpha;
      if (this.rowing()) q.set(pulling ? PULL : REACH, { expr: 'attack', rate: 16 });
      else if (this.t >= SHOUT) q.set(CHEER, { expr: 'win', rate: 30 });
      else q.set(PULL, { expr: 'win' });
    }
    if (this.t < JUMP[0]) {
      this.p.x = x + this.dir * HELM;
      this.p.y = -14 + bob;
    }
  }

  act(t, dt = 1 / 60) {
    const { p, fx, home, dir } = this;
    this.move();
    for (const c of this.cousins) c.p.step(dt);
    // chapoteo de cada palada
    const splash = () => {
      noise({ dur: 0.16, vol: 0.2, freq: 1100, type: 'bandpass', q: 0.8 });
      noise({ dur: 0.22, vol: 0.14, freq: 420 });
    };
    this.each('row', 0.02, ROW[1] - 0.1, STROKE, splash);
    this.each('back', LEAVE[0], LEAVE[1] - 0.1, STROKE, splash);
    if (this.cue('jump', JUMP[0])) {
      this.from = { x: p.x, y: p.y };
      p.onGround = false;
      p.set('jumpUp', { expr: 'win' });
      fx.text(p.x, p.headY - 90, tr('entrada.rowBoat.hop'), '#fff', 38, 0.4, rand(-0.1, 0.1));
      tone({ type: 'sine', f: 300, f2: 700, dur: 0.25, vol: 0.06 });
    }
    if (t >= JUMP[0] && t < JUMP[1]) {
      const k = prog(t, JUMP[0], JUMP[1]);
      p.x = lerp(this.from.x, home, k);
      p.y = lerp(this.from.y, 0, k) - Math.sin(k * Math.PI) * 150;
      if (k > 0.5) p.set('jumpDown', { expr: 'win' });
    }
    if (this.cue('land', LAND)) {
      Object.assign(p, { x: home, y: 0, onGround: true, shadow: true });
      p.set(SUPERHERO, { expr: 'attack', rate: 60 });
      fx.dust(home, 0, 18);
      fx.ring(home, 0, '#fff', 170, 0.4, true);
      this.intro.cam.shake(22);
      noise({ dur: 0.45, vol: 0.55, freq: 350 });
      tone({ type: 'sine', f: 120, f2: 35, dur: 0.5, vol: 0.5 });
    }
    if (this.cue('shout', SHOUT)) {
      p.set('callGo', { expr: 'attack', rate: 30 });
      fx.text(home - dir * 95, p.headY - 75, '¡PERRO SANXE!', RED, 36, 0.75, -dir * 0.06);
      this.intro.cam.shake(10);
      tone({ type: 'sawtooth', f: 220, f2: 180, dur: 0.4, vol: 0.12 });
      tone({ type: 'sawtooth', f: 330, f2: 260, dur: 0.4, vol: 0.06 });
      // los primos le jalean
      for (let i = 0; i < 3; i++) noise({ dur: 0.18, vol: 0.22, freq: 700, type: 'bandpass', q: 1.2, delay: 0.1 + i * 0.13 });
    }
    if (this.cue('idle', 2.12)) p.set('idle', { expr: 'win' });
    if (this.cue('spray', 0.9)) noise({ dur: 0.36, vol: 0.18, freq: 5500, type: 'highpass', loop: true });
  }

  drawBack(ctx) {
    const { x, alpha } = this.boat();
    this.water(ctx, -16, 0.9);
    if (alpha > 0) this.wake(ctx, x, alpha);
    for (const c of this.cousins) paintPuppet(ctx, c.p);
  }

  /** Mientras va a bordo, el casco le tapa los pies; al saltar pasa por delante de la barca. */
  drawPuppet(ctx) {
    const aboard = this.t < JUMP[0];
    if (aboard) paintPuppet(ctx, this.p);
    this.drawBoat(ctx);
    // el agua de delante tapa la panza de la barca
    this.water(ctx, 12, 0.92);
    if (!aboard) paintPuppet(ctx, this.p);
  }

  /** Casco y remos. */
  drawBoat(ctx) {
    const { x, bob, alpha } = this.boat();
    if (alpha <= 0) return;
    const d = this.dir;
    const pts = (list) => list.map(([lx, ly]) => [x + d * lx, ly + bob]);
    ctx.save();
    ctx.globalAlpha *= alpha;
    poly(ctx, WOOD, pts([[-318, -42], [-274, -32], [-55, -32], [8, -56], [-32, 14], [-80, 24], [-274, 24], [-305, 6]]), 4);
    poly(ctx, RED, pts([[-308, -20], [-12, -20], [-22, -3], [-307, -3]]), 2.5);
    poly(ctx, GREEN, pts([[-307, -3], [-22, -3], [-27, 5], [-304, 5]]), 0);
    // borda
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [color, w] of [[OUTLINE, 10], ['#c58a4f', 5]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      pts([[-316, -40], [-274, -31], [-55, -31], [6, -54]]).forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.stroke();
    }
    // remos
    const s = this.stroke();
    const rowing = this.rowing();
    const up = !rowing && this.t >= SHOUT ? backOut(prog(this.t, SHOUT, SHOUT + 0.2)) : 0;
    for (const c of this.cousins) {
      const px = x + d * (c.seat + 14);
      const py = -30 + bob;
      // ángulo desde la horizontal hacia delante: en el agua apunta abajo y barre hacia atrás
      let a = Math.PI / 2 - (rowing ? Math.cos(s * Math.PI * 2) * 0.75 : 0.35);
      a = lerp(a, -Math.PI / 2 + 0.25, up);
      const lift = rowing && s >= 0.5 ? Math.sin((s - 0.5) * Math.PI * 2) : 0;
      const len = 60 - lift * 14;
      const bx = px + d * Math.cos(a) * len;
      const by = py + Math.sin(a) * len;
      for (const [color, w] of [[OUTLINE, 9], ['#d9a76a', 4.5]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(px - d * Math.cos(a) * 20, py - Math.sin(a) * 20);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(Math.atan2(by - py, bx - px));
      rect(ctx, '#d9a76a', -6, -8, 28, 16, 7, 2.5);
      ctx.restore();
      if (rowing && s < 0.3) {
        for (let i = -1; i <= 1; i++) circle(ctx, '#dff4ff', bx + i * 13, 14 - Math.sin((s / 0.3) * Math.PI) * (22 - Math.abs(i) * 7), 4 - Math.abs(i), 1.5);
      }
    }
    // el nombre, encima de los remos
    write(ctx, tr('entrada.rowBoat.familia'), x - d * 165, -12 + bob, { font: 'marker', size: 19, color: '#fff', stroke: OUTLINE, line: 5 });
    ctx.restore();
  }

  /** Estela que deja por la popa. */
  wake(ctx, x, alpha) {
    ctx.strokeStyle = `rgba(255,255,255,${0.7 * alpha})`;
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const wx = x - this.dir * (325 + i * 38 + ((this.t * 120) % 38));
      ctx.beginPath();
      ctx.moveTo(wx, -4 + i * 5);
      ctx.lineTo(wx - this.dir * 24, -4 + i * 5);
      ctx.stroke();
    }
  }

  /** Franja de río desde fuera de pantalla hasta la orilla; `top` es la altura de las olas. */
  water(ctx, top, opacity) {
    const t = this.t;
    const a = ramp(t, 0, 0.12) * (1 - ramp(t, LEAVE[1] - 0.1, LEAVE[1] + 0.06));
    if (a <= 0) return;
    const d = this.dir;
    const shore = this.home + d * (BOW + 22);
    ctx.save();
    ctx.globalAlpha *= a * opacity;
    ctx.beginPath();
    ctx.moveTo(shore - d * 900, 90);
    for (let i = 900; i >= 0; i -= 18) ctx.lineTo(shore - d * i, top + Math.sin(i * 0.07 + t * 8) * 4);
    ctx.quadraticCurveTo(shore + d * 22, top + 40, shore - d * 30, 90);
    ctx.closePath();
    ctx.fillStyle = '#2f8fd0';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#bfe8ff';
    ctx.stroke();
    ctx.restore();
  }

  drawCard(ctx, view) {
    const c = this.card(0.88, 0.01);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const ww = Math.min(w, 430);
    const wh = 170;
    const y = view.h * 0.3;
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(x, y);
    ctx.rotate(this.dir * -0.04);
    // pared de ladrillo con bordes rotos
    const wall = this.cached('wall', null, () => brickWall(ww, wh));
    ctx.drawImage(wall, -ww / 2, -wh / 2, ww, wh);
    // espray de izquierda a derecha, a golpes
    const k = prog(this.t, 0.9, 1.22);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-ww / 2, -wh / 2, ww * Math.min(1, Math.floor(k * 6 + 1) / 6), wh);
    ctx.clip();
    const name = this.cfg.name.toUpperCase();
    const opts = { font: 'marker', size: 64, maxW: ww - 50, rot: -0.05 };
    write(ctx, name, 0, -26, { ...opts, color: null, stroke: '#111', line: 18 });
    write(ctx, name, 0, -26, { ...opts, color: RED, stroke: GREEN, line: 7 });
    // goterones
    ctx.fillStyle = RED;
    for (let i = 0; i < 9; i++) {
      const dx = -ww * 0.34 + i * (ww * 0.085);
      const len = (8 + ((i * 37) % 23)) * ramp(this.t, 1.0 + i * 0.02, 1.35 + i * 0.02);
      ctx.fillRect(dx, -4 + ((i * 13) % 9) - i * 0.6, 3, len);
      circle(ctx, RED, dx + 1.5, -4 + ((i * 13) % 9) - i * 0.6 + len, 2.4, 0);
    }
    ctx.restore();
    if (this.t > 1.15) write(ctx, pj(this.cfg, 'tagline') || '', 6, 40, { font: 'marker', size: 24, color: '#fff', stroke: '#111', line: 6, maxW: ww - 50, rot: -0.03 });
    ctx.restore();
    // pegatinas
    if (this.t > 1.22) {
      ctx.save();
      ctx.globalAlpha = c.alpha;
      ctx.translate(x + this.dir * 10, y + wh / 2 - 4);
      ctx.rotate(0.06);
      const s = backOut(prog(this.t, 1.22, 1.38));
      ctx.scale(s, s);
      badges(ctx, this.cfg, 0, 0, {
        font: 'marker', size: 18, align: 'center', short: true, padX: 10, h: 31, gap: 12, color: () => '#111',
        chip: (cx, g, bx, by, bw, bh) => {
          cx.save();
          cx.translate(bx + bw / 2, by + bh / 2);
          cx.rotate(((g.id.length % 3) - 1) * 0.05);
          rect(cx, '#fff', -bw / 2 - 3, -bh / 2 - 3, bw + 6, bh + 6, 3, 2);
          rect(cx, g.color, -bw / 2, -bh / 2, bw, bh, 2, 0);
          cx.restore();
        },
      });
      ctx.restore();
    }
  }
}

/** Trozo de pared de ladrillo con los bordes desconchados (lienzo). */
function brickWall(w, h) {
  const cv = scratch(w * 2, h * 2);
  const g = cv.getContext('2d');
  g.scale(2, 2);
  g.beginPath();
  const pts = [];
  for (let i = 0; i <= 10; i++) pts.push([(i / 10) * w, (i % 2) * 6 + 2]);
  for (let i = 0; i <= 6; i++) pts.push([w - (i % 2) * 7 - 2, (i / 6) * h]);
  for (let i = 10; i >= 0; i--) pts.push([(i / 10) * w, h - (i % 2) * 6 - 2]);
  for (let i = 6; i >= 0; i--) pts.push([(i % 2) * 7 + 2, (i / 6) * h]);
  pts.forEach(([x, y]) => g.lineTo(x, y));
  g.closePath();
  g.fillStyle = '#d9cfc2';
  g.fill();
  g.save();
  g.clip();
  for (let r = 0; r < h / 18 + 1; r++) {
    for (let q = -1; q < w / 44 + 1; q++) {
      const bx = q * 44 + (r % 2) * 22;
      const shade = 140 + ((r * 7 + q * 13) % 5) * 9;
      g.fillStyle = `rgb(${shade + 40},${shade * 0.48},${shade * 0.36})`;
      g.fillRect(bx + 2, r * 18 + 2, 40, 14);
    }
  }
  g.restore();
  g.lineWidth = 4;
  g.strokeStyle = OUTLINE;
  g.stroke();
  return cv;
}

export default RowBoat;
