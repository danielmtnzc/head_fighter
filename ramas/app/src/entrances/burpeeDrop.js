// ENTRADA DE LISA: «Sin llorar». Una sombra crece en el suelo y Lisa cae del cielo, aterriza en
// cuclillas y encadena un burpee completo (plancha, cuclillas y salto); al caer de pie se lleva el
// silbato a la boca y pita. Rótulo de entrenadora: un cronómetro de pulsera con pantalla de
// cristal líquido que cuenta los burpees, una cinta con su nombre y la frase.
import { Entrance, OUTLINE, lerp, rand, prog, ramp, backOut, write, badges, rect, circle, sfx, tone, noise } from './base.js';
import burpees from '../combat/specials/burpees.js';
import { tr, pj } from '../i18n/index.js';

const FALL = [0, 0.32];
const BURPEE = [0.32, 1.07]; // un burpee dura 0,75 s (poses.js)
const WHISTLE = 1.1;
const TEAL = '#14c9b0';
const LCD = '#a9bca2';
const SEGS = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };

class BurpeeDrop extends Entrance {
  static fonts = ['orbitron'];

  begin() {
    const p = this.p;
    p.hidden = false;
    p.onGround = false;
    p.y = -560;
    p.set('jumpDown', { expr: 'attack' });
    tone({ type: 'sine', f: 1800, f2: 500, dur: 0.32, vol: 0.08 });
  }

  camera() {
    return this.focus(1.6, -6, 75);
  }

  act(t) {
    const { p, fx, home, dir } = this;
    if (t < FALL[1]) {
      const k = prog(t, FALL[0], FALL[1]);
      p.y = lerp(-560, 0, k * k);
      p.x = home;
    }
    if (this.cue('land', FALL[1])) {
      p.y = 0;
      p.onGround = true;
      p.animT = 0; // el burpee empieza en cuclillas
      p.set('burpee', { expr: 'attack' });
      fx.dust(home, 0, 14);
      fx.ring(home, 0, TEAL, 150, 0.4, true);
      this.intro.cam.shake(16);
      noise({ dur: 0.25, vol: 0.45, freq: 400 });
      tone({ type: 'sine', f: 110, f2: 40, dur: 0.3, vol: 0.4 });
    }
    // palmada en la plancha y salto final
    if (this.cue('plank', BURPEE[0] + 0.19)) noise({ dur: 0.05, vol: 0.3, freq: 1600, type: 'bandpass', q: 1.5 });
    if (this.cue('hop', BURPEE[0] + 0.57)) {
      tone({ type: 'square', f: 400, f2: 800, dur: 0.1, vol: 0.06 });
      for (let i = 0; i < 5; i++) fx.add({ type: 'drop', x: home + rand(-25, 25), y: p.headY + rand(-20, 10), vx: rand(-140, 140), vy: rand(-260, -120), life: 0.5, max: 0.5, size: rand(3, 5), color: '#bfe9ff', grav: 1100 });
    }
    if (this.cue('up', BURPEE[1])) {
      p.set('idle', { expr: 'idle' });
      fx.dust(home, 0, 5);
    }
    if (this.cue('whistle', WHISTLE)) {
      p.set('callWind', { prop: burpees.prop, expr: 'attack', t: 0.1 });
      sfx.whistle();
      fx.text(home + dir * 70, -220, tr('entrada.burpeeDrop.fiiiu'), '#fff', 40, 0.6, -dir * 0.1);
    }
    if (t > WHISTLE && t < 1.42 && p.action) p.action.t = 0.1;
    if (this.cue('point', 1.42)) p.set('callGo', { expr: 'win' });
    this.each('beep', 0.62, 1.0, 0.13, () => tone({ type: 'square', f: 2600, dur: 0.035, vol: 0.05 }));
  }

  drawBack(ctx) {
    if (this.t >= FALL[1]) return;
    // sombra que crece donde va a caer
    const k = prog(this.t, 0, FALL[1]);
    ctx.fillStyle = `rgba(0,0,0,${0.15 + 0.3 * k})`;
    ctx.beginPath();
    ctx.ellipse(this.home, 3, 12 + 34 * k, 3 + 7 * k, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawCard(ctx, view) {
    const c = this.card(0.5, 0.01);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const r = 70;
    const y = view.h * 0.22;
    const pop = backOut(prog(this.t, 0.5, 0.75));
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(x, y);
    ctx.save();
    ctx.scale(pop, pop);
    ctx.rotate(this.dir * -0.08);
    // cronómetro: corona, botón lateral y caja
    rect(ctx, '#c8ccd4', -14, -r - 22, 28, 16, 4, 3);
    rect(ctx, '#e63946', -9, -r - 32, 18, 12, 3, 3);
    ctx.save();
    ctx.rotate(0.8);
    rect(ctx, '#c8ccd4', -8, -r - 14, 16, 14, 3, 3);
    ctx.restore();
    circle(ctx, '#2b2f3a', 0, 0, r, 4);
    circle(ctx, '#e9edf2', 0, 0, r - 10, 2);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.strokeStyle = '#2b2f3a';
      ctx.lineWidth = i % 3 ? 1.5 : 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r - 14), Math.sin(a) * (r - 14));
      ctx.lineTo(Math.cos(a) * (r - 20), Math.sin(a) * (r - 20));
      ctx.stroke();
    }
    // pantalla LCD con la cuenta de burpees
    rect(ctx, LCD, -46, -22, 92, 44, 6, 3);
    const n = Math.min(20, Math.floor(ramp(this.t, 0.6, 1.05) * 20));
    const blink = n === 20 && Math.floor(this.t * 6) % 2 === 0;
    if (!blink) {
      seg7(ctx, Math.floor(n / 10), -30, -14, 22, 30);
      seg7(ctx, n % 10, 2, -14, 22, 30);
    }
    write(ctx, tr('entrada.burpeeDrop.burpees'),0, 30, { font: 'orbitron', size: 9, color: '#2b2f3a', spacing: 1 });
    // aguja de segundos
    const a = this.t * 9 - Math.PI / 2;
    ctx.strokeStyle = TEAL;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r - 30), Math.sin(a) * (r - 30));
    ctx.lineTo(Math.cos(a) * (r - 14), Math.sin(a) * (r - 14));
    ctx.stroke();
    ctx.restore();
    // cinta con el nombre, que se desenrolla
    const k = 1 - (1 - prog(this.t, 0.62, 0.86)) ** 3;
    const bw = Math.min(w, 380);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-bw / 2 - 4, r + 6, (bw + 8) * k, 60);
    ctx.clip();
    rect(ctx, TEAL, -bw / 2, r + 10, bw, 48, 6, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i < 6; i++) ctx.fillRect(-bw / 2 + 10 + i * (bw / 6), r + 14, 3, 40);
    write(ctx, this.cfg.name.toUpperCase(), 0, r + 35, { font: 'orbitron', size: 34, color: '#fff', stroke: OUTLINE, line: 6, maxW: bw - 30, spacing: 3 });
    ctx.restore();
    if (this.t > 0.82) {
      ctx.globalAlpha = c.alpha * prog(this.t, 0.82, 0.92);
      write(ctx, (pj(this.cfg, 'tagline') || '').toUpperCase(), 0, r + 80, { font: 'orbitron', size: 15, color: '#fff', stroke: OUTLINE, line: 5, maxW: bw, spacing: 1 });
      badges(ctx, this.cfg, 0, r + 110, {
        font: 'orbitron', size: 14, align: 'center', short: true, padX: 10, h: 28, color: () => '#fff',
        chip: (cx, g, bx, by, bw2, bh) => {
          rect(cx, '#2b2f3a', bx, by, bw2, bh, bh / 2, 2);
          cx.fillStyle = g.color;
          cx.beginPath();
          cx.arc(bx + 8, by + bh / 2, 3, 0, Math.PI * 2);
          cx.fill();
        },
      });
    }
    ctx.restore();
  }
}

/** Dígito de siete segmentos. */
function seg7(ctx, d, x, y, w, h) {
  const on = SEGS[d] || '';
  const t = 4.5;
  const S = {
    a: [x + t, y, w - 2 * t, t], d: [x + t, y + h - t, w - 2 * t, t], g: [x + t, y + h / 2 - t / 2, w - 2 * t, t],
    f: [x, y + t, t, h / 2 - t], b: [x + w - t, y + t, t, h / 2 - t], e: [x, y + h / 2, t, h / 2 - t], c: [x + w - t, y + h / 2, t, h / 2 - t],
  };
  for (const k in S) {
    ctx.fillStyle = on.includes(k) ? '#1f2a1c' : 'rgba(31,42,28,0.1)';
    ctx.fillRect(...S[k]);
  }
}

export default BurpeeDrop;
