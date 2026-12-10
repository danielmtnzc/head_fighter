// ENTRADA DE BRASAS: «Paso de fuego». Una hilera de llamaradas brota del suelo con un rugido y
// Brasas sale andando de entre el fuego, primero en silueta negra; choca los puños, las llamas
// se le meten en los guantes y quedan solo ascuas. Su nombre se marca a fuego en un tablón: sale
// al rojo vivo y se va enfriando mientras humea.
import { Entrance, SEG, P, lerp, rand, prog, ramp, window01, write, badges, paintPuppet, rect, circle, noise, tone } from './base.js';
import { pj } from '../i18n/index.js';

const WALK = [0.3, 0.86];
const FISTS = 0.9;
const COLS = 9;
const BRAND = 0.62;
const PUNCH_FISTS = P({ lean: 0.2, headY: 3, af: [1.15, 1.95], ab: [0.95, 2.05], lf: [0.6, -0.7], lb: [-0.5, -0.3], sx: 1.05, sy: 0.95 });

/** Llama en forma de gota, con la base en (x, 0) y altura h. */
function flame(ctx, x, h, w, t, seed) {
  const sway = Math.sin(t * 13 + seed * 3) * w * 0.25;
  for (const [k, col] of [[1, '#e2321b'], [0.72, '#ff8a1f'], [0.42, '#ffe45c']]) {
    const hh = h * k;
    const ww = w * k;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x - ww, 0);
    ctx.quadraticCurveTo(x - ww * 1.1, -hh * 0.45, x + sway * k, -hh);
    ctx.quadraticCurveTo(x + ww * 1.1, -hh * 0.45, x + ww, 0);
    ctx.closePath();
    ctx.fill();
  }
}

class Wildfire extends Entrance {
  static fonts = ['rye'];

  begin() {
    this.p.hidden = true;
    noise({ dur: 0.9, vol: 0.42, freq: 700, loop: true, attack: 0.15 });
    tone({ type: 'sawtooth', f: 70, f2: 140, dur: 0.6, vol: 0.12, attack: 0.1 });
    for (let i = 0; i < 9; i++) noise({ dur: 0.04, vol: 0.25, freq: 3500, type: 'highpass', delay: 0.1 + i * 0.13 + Math.random() * 0.06 });
  }

  camera() {
    return this.focus(1.45, -6);
  }

  /** Altura de la columna de fuego i (0 = la más lejana al centro). */
  height(i, t) {
    const grow = ramp(t, i * 0.035, 0.22 + i * 0.035);
    const die = 1 - ramp(t, FISTS - 0.05, FISTS + 0.3);
    return grow * die * (120 + Math.sin(i * 2.1) * 30 + Math.sin(t * 17 + i) * 12);
  }

  colX(i) {
    return this.home - this.dir * (230 - (i / (COLS - 1)) * 250);
  }

  act(t) {
    const { p, fx, home, dir } = this;
    if (this.cue('show', WALK[0])) {
      p.hidden = false;
      p.set('walk');
      p.vx = dir * 120;
      p.x = home - dir * 170;
    }
    if (t >= WALK[0] && t < WALK[1]) {
      p.x = lerp(home - dir * 170, home, ramp(t, WALK[0], WALK[1]));
      p.walkPhase += 0.26;
    }
    if (this.cue('fists', FISTS)) {
      p.x = home;
      p.vx = 0;
      p.set(PUNCH_FISTS, { expr: 'attack', rate: 40 });
      fx.impact(home + dir * 26, -78, 2, '#ff8a1f');
      for (let i = 0; i < 10; i++) fx.glow(home + dir * 26, -78, i % 2 ? '#ffe45c' : '#ff5a1f', rand(8, 15), 0.45, rand(-160, 160), rand(-200, 40));
      this.intro.cam.shake(10);
      noise({ dur: 0.3, vol: 0.4, freq: 900 });
      tone({ type: 'sine', f: 180, f2: 60, dur: 0.25, vol: 0.3 });
    }
    if (this.cue('relax', 1.25)) p.set('idle', { expr: 'win' });
    // chispas y ascuas que suben
    if (t < 1.4 && Math.random() < 0.55) {
      const i = Math.floor(rand(COLS));
      fx.glow(this.colX(i) + rand(-20, 20), -rand(10, this.height(i, t) + 10), Math.random() < 0.5 ? '#ffb347' : '#ffe45c', rand(3, 6), rand(0.4, 0.8), rand(-30, 30), rand(-160, -60));
    }
    if (this.cue('brand', BRAND)) noise({ dur: 0.7, vol: 0.18, freq: 4000, type: 'highpass', loop: true });
  }

  heat() {
    return window01(this.t, 0, SEG - 0.05, 0.15, 0.5);
  }

  drawBackdrop(ctx, view) {
    const k = this.heat();
    if (k <= 0) return;
    const g = this.cached('heat', view, () => {
      const gr = ctx.createLinearGradient(0, view.h, 0, 0);
      gr.addColorStop(0, 'rgba(255,90,20,0.55)');
      gr.addColorStop(0.6, 'rgba(120,20,10,0.25)');
      gr.addColorStop(1, 'rgba(40,0,0,0.35)');
      return gr;
    });
    ctx.save();
    ctx.globalAlpha = k * (0.85 + Math.sin(this.t * 31) * 0.08);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.restore();
  }

  drawBack(ctx) {
    // fila de atrás (más baja y oscura)
    ctx.save();
    ctx.globalAlpha = 0.8;
    for (let i = 0; i < COLS; i++) {
      const h = this.height(i, this.t) * 0.8;
      if (h > 4) flame(ctx, this.colX(i) + 14, h, 26, this.t, i + 9);
    }
    ctx.restore();
    // suelo chamuscado
    const k = prog(this.t, 0.1, 0.4) * (1 - prog(this.t, 1.2, SEG - 0.05));
    if (k > 0) {
      ctx.fillStyle = `rgba(30,8,4,${0.45 * k})`;
      ctx.beginPath();
      ctx.ellipse((this.colX(0) + this.colX(COLS - 1)) / 2, 3, 150, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawPuppet(ctx) {
    // sale del fuego en silueta y se le va viendo
    const dark = 1 - ramp(this.t, 0.55, 0.88);
    paintPuppet(ctx, this.p, dark > 0.02 ? `rgba(30,8,0,${0.95 * dark})` : null);
  }

  drawFront(ctx) {
    for (let i = 0; i < COLS; i++) {
      const h = this.height(i, this.t);
      if (h > 4) flame(ctx, this.colX(i), h, 22 + (i % 3) * 5, this.t, i);
    }
  }

  drawCard(ctx, view) {
    const c = this.card(BRAND, 0.12);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const pw = Math.min(w, 430);
    const ph = 138;
    const y = view.h * 0.66;
    ctx.save();
    ctx.globalAlpha = c.alpha;
    // golpe del hierro: un temblor al marcar
    const jolt = this.t < BRAND + 0.12 ? rand(-3, 3) : 0;
    ctx.translate(x + jolt, y);
    ctx.rotate(this.dir * -0.025);
    const wood = this.cached('wood', view, () => {
      const g = ctx.createLinearGradient(0, -ph / 2, 0, ph / 2);
      g.addColorStop(0, '#c98c55');
      g.addColorStop(0.5, '#b0733f');
      g.addColorStop(1, '#8e5830');
      return g;
    });
    rect(ctx, wood, -pw / 2, -ph / 2, pw, ph, 8, 5);
    // vetas
    ctx.strokeStyle = 'rgba(90,50,20,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const yy = -ph / 2 + 14 + i * 22;
      ctx.moveTo(-pw / 2 + 8, yy);
      ctx.bezierCurveTo(-pw / 6, yy + Math.sin(i * 1.7) * 8, pw / 6, yy - Math.sin(i * 2.3) * 8, pw / 2 - 8, yy + 3);
    }
    ctx.stroke();
    for (const sx of [-1, 1]) circle(ctx, '#6d6f78', sx * (pw / 2 - 14), -ph / 2 + 14, 5, 2);
    // nombre al rojo que se enfría
    const cool = ramp(this.t, BRAND + 0.05, BRAND + 0.75);
    const hot = `rgb(${lerp(255, 70, cool) | 0},${lerp(214, 28, cool) | 0},${lerp(90, 10, cool) | 0})`;
    const name = this.cfg.name.toUpperCase();
    write(ctx, name, 0, -20, { font: 'rye', size: 60, color: null, stroke: `rgba(255,110,30,${0.75 * (1 - cool) + 0.15})`, line: 10, maxW: pw - 40 });
    write(ctx, name, 0, -20, { font: 'rye', size: 60, color: hot, maxW: pw - 40 });
    write(ctx, pj(this.cfg, 'tagline') || '', 0, 26, { font: 'rye', size: 20, color: '#4a230d', maxW: pw - 50 });
    badges(ctx, this.cfg, 0, 54, {
      font: 'rye', size: 17, align: 'center', short: true, padX: 9, color: () => '#4a230d',
      chip: (cx, g, bx, by, bw, bh) => {
        cx.strokeStyle = '#4a230d';
        cx.lineWidth = 2;
        cx.strokeRect(bx, by, bw, bh);
        cx.fillStyle = g.color;
        cx.globalAlpha *= 0.35;
        cx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
        cx.globalAlpha /= 0.35;
      },
    });
    ctx.restore();
    // humo que sale de las letras
    ctx.save();
    for (let i = 0; i < 7; i++) {
      const age = (this.t - BRAND - i * 0.08) % 0.9;
      if (age < 0 || this.t < BRAND) continue;
      const a = (1 - age / 0.9) * 0.4 * c.alpha;
      ctx.fillStyle = `rgba(230,225,220,${a})`;
      ctx.beginPath();
      ctx.arc(x - pw * 0.35 + (i / 6) * pw * 0.7 + Math.sin(age * 6 + i) * 8, y - 40 - age * 90, 8 + age * 22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export default Wildfire;
