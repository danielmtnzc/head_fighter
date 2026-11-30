// ENTRADA DE HUESITO: «Un grito y viene la familia». Por delante de la cámara asoma la familia
// entera dando palmas; lo lanzan al aire desde abajo, cae en su sitio en aterrizaje de superhéroe
// y se levanta gritando ¡PERRO SANXE! mientras los de abajo lo jalean con los brazos arriba.
// Rótulo: un grafiti en un trozo de pared de ladrillo, pintado con espray a golpes, con goterones,
// la frase a rotulador y pegatinas de grupo.
import { Entrance, OUTLINE, P, lerp, rand, prog, ramp, backOut, write, badges, rect, circle, face, variant, scratch, tone, noise } from './base.js';

const RISE = [0, 0.25];
const TOSS = [0.25, 0.84];
const LAND = 0.84;
const SHOUT = 1.06;
const SINK = [1.35, 1.6];
const RED = '#c1272d';
const GREEN = '#1f9e5a';
const SUPERHERO = P({ dy: 6, lean: 0.55, headTilt: -0.35, af: [-0.15, 0.2], asF: 1.35, ab: [-1.4, 0.3], lf: [1.2, -2.1], lb: [-0.2, -2.2] });

class FamilyLaunch extends Entrance {
  static fonts = ['marker'];

  begin() {
    const p = this.p;
    p.hidden = true;
    const crew = this.cfg.special.params?.crew || [];
    this.family = crew.map((m, i) => ({ cfg: variant(this.cfg, m), dx: (i - (crew.length - 1) / 2) * 62 + rand(-8, 8), ph: rand(6) }));
    // palmas
    for (let i = 0; i < 4; i++) noise({ dur: 0.05, vol: 0.2, freq: 1500, type: 'bandpass', q: 1.5, delay: 0.05 + i * 0.12 });
  }

  camera(t) {
    return this.focus(1.42, -12);
  }

  act(t) {
    const { p, fx, home, dir } = this;
    const from = home - dir * 150;
    if (this.cue('toss', TOSS[0])) {
      p.hidden = false;
      p.onGround = false;
      p.set('win', { expr: 'win' });
      fx.text(from, -40, '¡HOP!', '#fff', 40, 0.5, rand(-0.1, 0.1));
      noise({ dur: 0.25, vol: 0.18, freq: 900, type: 'bandpass', delay: 0 });
      tone({ type: 'sine', f: 300, f2: 700, dur: 0.3, vol: 0.06 });
    }
    if (t >= TOSS[0] && t < TOSS[1]) {
      const k = prog(t, TOSS[0], TOSS[1]);
      p.x = lerp(from, home, k);
      p.y = lerp(120, 0, k) - Math.sin(k * Math.PI) * 260;
      p.rot = -dir * Math.sin(k * Math.PI) * 0.4;
      p.set(k < 0.5 ? 'win' : 'jumpDown', { expr: 'win' });
    }
    if (this.cue('land', LAND)) {
      p.x = home;
      p.y = 0;
      p.rot = 0;
      p.onGround = true;
      p.set(SUPERHERO, { expr: 'attack', rate: 60 });
      fx.dust(home, 0, 18);
      fx.ring(home, 0, '#fff', 170, 0.4, true);
      this.intro.cam.shake(24);
      noise({ dur: 0.45, vol: 0.55, freq: 350 });
      tone({ type: 'sine', f: 120, f2: 35, dur: 0.5, vol: 0.5 });
    }
    if (this.cue('shout', SHOUT)) {
      p.set('callGo', { expr: 'attack', rate: 30 });
      fx.text(home - dir * 10, p.headY - 105, '¡PERRO SANXE!', RED, 40, 0.9, -dir * 0.06);
      this.intro.cam.shake(10);
      tone({ type: 'sawtooth', f: 220, f2: 180, dur: 0.4, vol: 0.12 });
      tone({ type: 'sawtooth', f: 330, f2: 260, dur: 0.4, vol: 0.06 });
      // la familia lo jalea
      for (let i = 0; i < 3; i++) noise({ dur: 0.18, vol: 0.22, freq: 700, type: 'bandpass', q: 1.2, delay: 0.12 + i * 0.16 });
    }
    if (this.cue('idle', 1.48)) p.set('idle', { expr: 'win' });
    if (this.cue('spray', 0.9)) noise({ dur: 0.36, vol: 0.18, freq: 5500, type: 'highpass', loop: true });
  }

  drawFront(ctx) {
    const t = this.t;
    // la familia, por delante y por debajo del suelo (más cerca de la cámara)
    const up = backOut(prog(t, RISE[0], RISE[1])) * (1 - ramp(t, SINK[0], SINK[1]));
    if (up <= 0.01) return;
    const cheer = t > TOSS[0] && t < TOSS[0] + 0.25 ? 1 : t > SHOUT ? 1 : 0;
    const cx = this.home - this.dir * 130;
    for (const m of this.family) {
      const jump = cheer ? Math.abs(Math.sin(t * 14 + m.ph)) * 12 : Math.abs(Math.sin(t * 7 + m.ph)) * 4;
      const x = cx + m.dx;
      const y = lerp(150, 46, up) - jump;
      // brazos arriba
      ctx.lineCap = 'round';
      for (const s of [-1, 1]) {
        const hx = x + s * (cheer ? 30 : 20);
        const hy = y - (cheer ? 66 : 30) + Math.sin(t * 16 + m.ph + s) * 4;
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(x + s * 18, y + 4);
        ctx.lineTo(hx, hy);
        ctx.stroke();
        ctx.strokeStyle = m.cfg.body.skin;
        ctx.lineWidth = 7;
        ctx.stroke();
        circle(ctx, m.cfg.body.skin, hx, hy, 7, 2.5);
      }
      rect(ctx, m.cfg.body.shirt, x - 26, y + 14, 52, 60, 14, 3);
      face(ctx, m.cfg, x, y, 30, cheer ? 'win' : 'idle', t + m.ph, -this.dir);
    }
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
    if (this.t > 1.15) write(ctx, this.cfg.tagline || '', 6, 40, { font: 'marker', size: 24, color: '#fff', stroke: '#111', line: 6, maxW: ww - 50, rot: -0.03 });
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

export default FamilyLaunch;
