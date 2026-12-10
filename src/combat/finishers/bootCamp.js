// REMATE DE LISA: «Cien burpees». Una cinta de aeróbic de los ochenta: carátula de VHS,
// sol a rayas y rejilla de neón. Lisa se pone la gorra y pita; el rival hace burpees cada
// vez más rápido, pero a mitad la cinta se rebobina y le toca empezar de cero. Al llegar a
// cien se desploma panza arriba echando humo. Lisa, a sus saltos de tijera.
import { Scene, scene, OUTLINE, FONT, lerp, rand, prog, ramp, backOut, pick, text, label, oval, rect, poly, star, face, sfx } from './scene.js';
import { tr, pj } from '../../i18n/index.js';
import burpees from '../specials/burpees.js';

const START = 2.75;
const REWIND = 4.3;
const AGAIN = 4.8;
const DONE = 5.6;
const MONO = '"Courier New", monospace';
const PINK = '#ff5fa2';
const TEAL = '#14c9b0';

/** Texto de vídeo: blanco con bordes de color desplazados. */
function vhs(ctx, str, x, y, size, align = 'left') {
  ctx.save();
  ctx.font = `bold ${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,40,80,0.8)';
  ctx.fillText(str, x - 2, y);
  ctx.fillStyle = 'rgba(40,220,255,0.8)';
  ctx.fillText(str, x + 2, y);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(str, x, y);
  ctx.restore();
}

class BootCamp extends Scene {
  static timing = { hitAt: 5.75, winAt: 7.25 };
  static bars = false;

  reps() {
    const t = this.t;
    if (t < REWIND) return Math.round(55 * prog(t, START, REWIND) ** 1.2);
    if (t < AGAIN) return Math.round(lerp(55, 0, prog(t, REWIND, AGAIN - 0.1)));
    return Math.round(100 * prog(t, AGAIN, DONE));
  }

  rewinding() {
    return this.t >= REWIND && this.t < AGAIN;
  }

  camera(t) {
    if (t >= START && t < this.winAt) return { x: this.mid + this.dir * 30, zoom: 1.2 };
    if (t >= this.winAt) return { x: lerp(this.w.x, this.l.x, 0.4), zoom: 1.25 };
    return null;
  }

  act(t, dt) {
    const { w, l, fx } = this;
    const sp = { params: { startup: 99 } }; // para que el silbato se vea en la mano
    this.whistle ||= (ctx, f, a) => burpees.prop(ctx, f, a, sp);
    if (this.cue('tape', 0.9)) sfx.select();
    if (this.cue('cap', 2.3)) {
      const head = { ...w.cfg.head, art: { ...w.cfg.head.art, extra: [...(w.cfg.head.art.extra || []), 'drillCap'] } };
      this.hold('callWind', { form: { ...w.cfg, head }, prop: this.whistle });
      fx.ring(w.x, this.headY(w), TEAL, 120, 0.35);
      sfx.whistle();
    }
    if (t >= START && t < DONE) {
      const k = this.rewinding() ? 1 : t < REWIND ? prog(t, START, REWIND) * 0.6 : 0.5 + prog(t, AGAIN, DONE) * 0.6;
      this.mode = 'burpee';
      // cada vez más rápido; al rebobinar, hacia atrás
      l.animT = this.rewinding() ? Math.max(1, l.animT - dt * 4) : l.animT + k * 0.06;
      w.x = this.to.w + Math.sin(t * 2.4) * 40;
      this.hold(Math.floor(t * (3 + k * 5)) % 2 ? 'callGo' : 'callWind', { prop: this.whistle });
      if (!this.rewinding() && Math.random() < 0.25 + k * 0.5) {
        fx.add({ type: 'drop', x: l.x + rand(-30, 30), y: this.headY() + rand(-20, 30), vx: rand(-220, 220), vy: rand(-300, -80), life: 0.55, max: 0.55, size: rand(3, 7), color: '#8fdcff', grav: 900 });
      }
      this.fate.tint = t > AGAIN ? `rgba(230,40,30,${prog(t, AGAIN, DONE) * 0.35})` : null;
    }
    this.each('yell', START + 0.1, REWIND - 0.2, 0.45, (i) => {
      sfx.whistle();
      fx.text(w.x + rand(-30, 30), -230 - (i % 2) * 26, pick([tr('remate.bootCamp.abajo'), tr('remate.bootCamp.arriba'), tr('remate.bootCamp.mas'), tr('remate.bootCamp.venga')]), '#fff3a8', 38);
    });
    if (this.cue('rew', REWIND)) {
      sfx.shoot();
      fx.flash('#7df9ff', 0.3);
    }
    if (this.cue('again', AGAIN)) {
      sfx.whistle();
      fx.text(w.x, -240, tr('remate.bootCamp.otraVez'), PINK, 46, 1);
    }
    this.each('fast', AGAIN + 0.2, DONE - 0.1, 0.3, () => sfx.whistle());
    if (this.cue('done', this.hitAt)) {
      fx.impact(l.x, -40, 3, TEAL);
      fx.dust(l.x, 0, 14);
      this.slam({ freeze: 0.4, shake: 20, flashA: 0.6 });
      fx.text(w.x, -230, tr('remate.bootCamp.descanso'), '#fff3a8', 44, 1.2);
    }
    if (t >= DONE && t < this.hitAt) {
      this.mode = 'dazed';
      l.paleT = 1;
      this.fate.dx = rand(-4, 4);
      this.hold('callWind', { prop: this.whistle });
    }
    if (t >= this.hitAt) {
      // panza arriba, echando humo
      this.mode = 'ko';
      l.paleT = 0;
      this.fate.dx = 0;
      this.fate.tint = 'rgba(230,40,30,0.25)';
      if (Math.random() < 0.3) fx.add({ type: 'puff', x: l.x + rand(-50, 50), y: -40, vx: rand(-10, 10), vy: rand(-80, -40), life: 0.9, max: 0.9, size: rand(6, 10), color: '#ffffff', alpha: 0.5, grow: 1.8 });
      if (t < this.winAt) this.hold('callGo', { prop: this.whistle });
    }
  }

  onWin() {
    sfx.win();
  }

  update(dt) {
    // saltos de tijera
    if (this.t >= this.winAt) {
      const k = (this.t * 2.6) % 1;
      this.hold(k < 0.5 ? 'slamUp' : 'recover', { prop: this.whistle });
      this.w.y = -Math.abs(Math.sin(k * Math.PI)) * 16;
    }
    return super.update(dt);
  }

  // ------------------------------------------------------------ cinta de aeróbic
  drawBackdrop(ctx, view) {
    const t = this.t;
    const gy = this.groundY(view);
    ctx.fillStyle = this.cached('sky', view, () => {
      const g = ctx.createLinearGradient(0, 0, 0, view.groundY);
      g.addColorStop(0, '#1a0638');
      g.addColorStop(0.7, '#7a1f7a');
      g.addColorStop(1, '#ff7a6a');
      return g;
    });
    ctx.fillRect(0, 0, view.w, view.h);
    // sol a rayas
    this.layer(ctx, view, 0.15, () => {
      const r = 130;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, -40, r, Math.PI, 0);
      ctx.clip();
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(-r, -40 - r, r * 2, r);
      ctx.fillStyle = '#ff5fa2';
      ctx.fillRect(-r, -110, r * 2, 70);
      ctx.fillStyle = '#7a1f7a';
      for (let i = 0; i < 5; i++) ctx.fillRect(-r, -48 - i * 16, r * 2, 3 + i * 1.2);
      ctx.restore();
    });
    // palmeras
    this.layer(ctx, view, 0.4, () => {
      ctx.fillStyle = '#2a0a3a';
      for (const x of [-520, 560]) {
        ctx.beginPath();
        ctx.moveTo(x - 6, 0);
        ctx.quadraticCurveTo(x + 20, -120, x + 6, -230);
        ctx.lineTo(x + 16, -230);
        ctx.quadraticCurveTo(x + 32, -120, x + 8, 0);
        ctx.fill();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(x + 11, -230);
          ctx.quadraticCurveTo(x + 11 + Math.cos(a) * 60, -260 + Math.sin(a) * 20, x + 11 + Math.cos(a) * 100, -200 + Math.abs(Math.sin(a)) * 10);
          ctx.quadraticCurveTo(x + 11 + Math.cos(a) * 60, -245, x + 11, -226);
          ctx.fill();
        }
      }
    });
    // rejilla de neón en perspectiva
    ctx.fillStyle = '#1a0630';
    ctx.fillRect(0, gy, view.w, view.h - gy);
    ctx.strokeStyle = PINK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const vx = view.w / 2 - (this.match.camera.x - this.mid) * 0.5;
    for (let i = -12; i <= 12; i++) {
      ctx.moveTo(vx + i * 40, gy);
      ctx.lineTo(vx + i * 260, view.h);
    }
    const H = view.h - gy;
    for (let i = 0; i < 6; i++) {
      const k = ((i + (t * 1.5) % 1) / 6) ** 2;
      ctx.moveTo(0, gy + k * H);
      ctx.lineTo(view.w, gy + k * H);
    }
    ctx.stroke();
    ctx.fillStyle = TEAL;
    ctx.fillRect(0, gy - 2, view.w, 4);
  }

  drawBack(ctx) {
    const k = ramp(this.t, START + 0.5, this.hitAt + 0.5);
    if (k <= 0) return;
    // charco de sudor
    oval(ctx, '#63c4ee', this.to.l, 5, 170 * k, 18 * k);
    oval(ctx, '#bdeeff', this.to.l - 40 * k, 2, 50 * k, 5 * k, 0, 0);
  }

  drawScreen(ctx, view) {
    const t = this.t;
    // marcador de repeticiones
    if (t >= START && t < this.winAt) {
      const n = this.reps();
      const full = n >= 100;
      ctx.save();
      ctx.translate(view.w * (0.5 + this.dir * 0.3), view.h * 0.3);
      const s = full ? 1 + 0.25 * backOut(prog(t, DONE, DONE + 0.3)) : 1;
      ctx.scale(s, s);
      rect(ctx, 'rgba(16,6,32,0.85)', -100, -62, 200, 124, 10, 4);
      ctx.strokeStyle = PINK;
      ctx.lineWidth = 3;
      ctx.strokeRect(-92, -54, 184, 108);
      label(ctx, tr('remate.bootCamp.burpees'), 0, -32, 26, TEAL);
      vhs(ctx, String(n).padStart(3, '0'), 0, 16, 56, 'center');
      ctx.restore();
    }
    if (t < 0.85) return;
    // indicadores del vídeo
    const rew = this.rewinding();
    const stop = t >= this.hitAt && t < this.winAt;
    vhs(ctx, rew ? tr('remate.bootCamp.rew') : stop ? tr('remate.bootCamp.stop') : tr('remate.bootCamp.play'), 26, 34, 28);
    const secs = Math.floor(t * 7 + 83);
    vhs(ctx, tr('remate.bootCamp.sp', { tiempo: `0:0${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` }),view.w - 24, view.h - 30, 22, 'right');
    // banda de ruido del tracking
    const band = rew ? 1 : (t * 0.7) % 1 < 0.12 ? 0.5 : 0;
    if (band) {
      const y = ((t * (rew ? 900 : 300)) % (view.h + 60)) - 30;
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      for (let i = 0; i < 26 * band; i++) ctx.fillRect(rand(view.w), y + rand(-18, 18), rand(20, 90), 2);
      if (rew) {
        ctx.fillStyle = 'rgba(120,220,255,0.12)';
        ctx.fillRect(0, 0, view.w, view.h);
        vhs(ctx, tr('remate.bootCamp.rebobinando'), view.w / 2, view.h * 0.5, 44, 'center');
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let y = 0; y < view.h; y += 3) ctx.fillRect(0, y, view.w, 1);
  }

  /** Carátula de la cinta. */
  drawIntro(ctx, view) {
    const t = this.t;
    if (t < 0.85 || t > 2.25) return;
    const k = 1 - backOut(prog(t, 0.85, 1.2));
    const out = ramp(t, 2.0, 2.25);
    const H = view.h * 0.84;
    const W = Math.min(H * 0.62, view.w * 0.5);
    ctx.save();
    ctx.translate(view.w / 2 + (k - out) * view.w, view.h / 2);
    ctx.rotate(0.05 - k * 0.3);
    rect(ctx, '#140a24', -W / 2, -H / 2, W, H, 6, 5);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-W / 2, -H / 2, W, H);
    ctx.clip();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? PINK : TEAL;
      ctx.beginPath();
      const y = -H / 2 + H * 0.45 + i * 26;
      ctx.moveTo(-W, y + 120);
      ctx.lineTo(W, y - 120);
      ctx.lineTo(W, y - 108);
      ctx.lineTo(-W, y + 132);
      ctx.fill();
    }
    ctx.restore();
    poly(ctx, '#ffd23f', [[0, -H * 0.36], [W * 0.36, H * 0.06], [-W * 0.36, H * 0.06]], 5);
    face(ctx, this.w.cfg, 0, -H * 0.1, Math.min(70, W * 0.24), 'attack', t, 1);
    text(ctx, tr('remate.bootCamp.aerobic'),0, H * 0.16, Math.min(60, W * 0.22), '#ffd1f0', -0.08, W - 30);
    text(ctx, tr('remate.bootCamp.con', { nombre: this.w.cfg.name.toUpperCase() }),0, H * 0.25, 34, TEAL, -0.08, W - 30);
    text(ctx, tr('remate.bootCamp.cienBurpees'),0, H * 0.37, 30, '#ffffff', -0.08, W - 30);
    rect(ctx, '#ffffff', W / 2 - 70, -H / 2 + 14, 56, 26, 4, 2);
    label(ctx, tr('remate.bootCamp.vhs'),W / 2 - 42, -H / 2 + 28, 20, OUTLINE, { font: MONO });
    ctx.restore();
  }

  /** Letras cromadas de los ochenta. */
  drawTitle(ctx, view, pop) {
    const size = Math.min(100, view.w * 0.1);
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.2);
    ctx.scale(pop, pop);
    ctx.rotate(-0.06);
    ctx.font = `italic ${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.26;
    ctx.strokeStyle = PINK;
    ctx.strokeText(tr('remate.bootCamp.sinLlorar'), 0, 0, view.w * 0.85);
    ctx.lineWidth = size * 0.12;
    ctx.strokeStyle = OUTLINE;
    ctx.strokeText(tr('remate.bootCamp.sinLlorar'), 0, 0, view.w * 0.85);
    ctx.fillStyle = this.cached('chrome', view, () => {
      const g = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.48, '#7df9ff');
      g.addColorStop(0.52, '#2a1a6b');
      g.addColorStop(1, '#ffd1f0');
      return g;
    });
    ctx.fillText(tr('remate.bootCamp.sinLlorar'), 0, 0, view.w * 0.85);
    const s = 16 + Math.sin(this.t * 10) * 6;
    star(ctx, size * 2.2, -size * 0.35, s, s * 0.2, 4, '#ffffff', 0, 0);
    ctx.restore();
  }
}

export default scene(BootCamp);
