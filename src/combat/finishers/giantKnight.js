// REMATE DE JD: «Mini Peka gigante». Película de monstruos de serie B: cuenta atrás de
// cinta antigua, ciudad en miniatura de noche con focos antiaéreos, JD se transforma y crece
// hasta ser un gigante, arranca a la carrera y de un cabezazo estampa al rival contra el
// objetivo de la cámara, que se raja. Subtítulos, grano y rayas de película vieja.
import { Scene, scene, OUTLINE, FONT, lerp, rand, prog, ramp, text, circle, face, drawFighter, sfx } from './scene.js';

const MORPH = 2.5;
const GROW = 3.0;
const RUN = 4.5;
const BIG = 2.2; // cuánto crece
const SUBS = [
  [3.1, 4.4, '¡MINI PEKA ATACA LA CIUDAD!'],
  [4.5, 5.25, '—¡CORRAN, INSENSATOS!'],
];

/** Grietas de cristal: radios quebrados y un par de anillos, en fracciones del alto. */
function makeCrack() {
  const n = 11;
  const rays = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + rand(-0.2, 0.2);
    return [0, 0.07, 0.19, 0.42, 1.2].map((r) => {
      const b = a + (r ? rand(-0.09, 0.09) : 0);
      return [Math.cos(b) * r, Math.sin(b) * r];
    });
  });
  const rings = [1, 2].map((j) => [...rays, rays[0]].map((ray) => ray[j]));
  return [...rays, ...rings];
}

class GiantKnight extends Scene {
  static timing = { hitAt: 5.25, winAt: 7.5 };
  static spread = [210, 130];
  static bars = false;

  camera(t) {
    if (t >= GROW && t < RUN) return { x: this.w.x + this.dir * 90, zoom: 0.92, y: -80 };
    if (t >= RUN && t < this.winAt) return { x: this.mid, zoom: 0.95, y: -60 };
    if (t >= this.winAt) return { x: this.w.x + this.dir * 60, zoom: 0.85, y: -100 };
    return null;
  }

  act(t) {
    const { w, l, fx, dir } = this;
    this.each('reel', 0.9, 2.1, 0.42, () => sfx.beep());
    const sp = w.cfg.special.params;
    if (this.cue('morph', MORPH)) {
      const form = { ...w.cfg, head: sp.form.head, body: { ...w.cfg.body, ...sp.form.body } };
      this.hold('transform', { form });
      fx.flash('#8dff6a', 0.7);
      fx.ring(w.x, -60, '#8dff6a', 150, 0.4);
      for (let i = 0; i < 16; i++) fx.glow(w.x, -55, i % 2 ? '#8b5cf6' : '#8dff6a', rand(9, 20), 0.5, rand(-260, 260), rand(-260, 200));
      sfx.boom();
    }
    this.size = lerp(1, BIG, ramp(t, GROW, GROW + 0.9));
    this.hideWinner = this.size > 1.001;
    this.each('stomp', GROW + 0.2, GROW + 0.9, 0.23, () => {
      sfx.hit(2);
      this.match.camera.shake(9);
      fx.dust(w.x, 0, 8);
    });
    if (this.cue('roar', GROW + 1.0)) {
      sfx.ko();
      this.match.camera.shake(14);
    }
    if (t >= GROW && t < this.hitAt) {
      this.mode = 'hurt';
      this.fate.dx = rand(-4, 4);
    }
    this.each('help', GROW + 0.4, RUN - 0.2, 0.55, (i) => fx.text(l.x, this.headY() - 70, i % 2 ? '¡MAMÁ!' : '¡SOCORRO!', '#ffffff', 34, 0.6));
    if (t >= 3.95 && t < RUN) {
      this.hold('dashCharge');
      if (Math.random() < 0.6) fx.glow(w.x + rand(-80, 80), rand(-220, -10), '#8dff6a', rand(8, 15), 0.3, 0, -90);
    }
    if (t >= RUN && t < this.winAt) {
      const k = prog(t, RUN, this.hitAt);
      w.x = lerp(this.to.w, this.to.l - dir * 110, k * k);
      w.walkPhase += 0.55;
      this.hold(k < 1 ? 'headRun' : 'headbutt');
      if (k < 1) {
        fx.speedLines(dir, 3);
        fx.dust(w.x - dir * 50, 0, 2, -dir);
        if (Math.random() < 0.15) this.match.camera.shake(6);
      }
    }
    if (this.cue('run', RUN)) sfx.shoot();
    if (this.cue('butt', this.hitAt)) {
      fx.impact(l.x, this.headY(), 3, '#8dff6a');
      for (const c of ['#8dff6a', '#8794a3', '#ffffff']) fx.debris(l.x, this.headY(), 12, c, 880);
      this.slam({ freeze: 0.5 });
      sfx.shotgun();
    }
    // sale despedido hacia la cámara (se dibuja aparte)
    if (t >= this.hitAt) this.fate.alpha = 0;
    if (this.cue('splat', this.hitAt + 0.45)) {
      this.crack = makeCrack();
      this.fx.parts.length = 0;
      this.slam({ freeze: 0.35, shake: 26 });
      sfx.glass();
    }
    if (this.cue('back', this.winAt)) w.x = this.to.w + dir * 40;
  }

  onWin() {
    // el gigante ruge con los brazos arriba
    this.hold('slamUp');
    sfx.ko();
    sfx.win();
  }

  // ------------------------------------------------------------ ciudad en miniatura
  drawBackdrop(ctx, view) {
    const t = this.t;
    ctx.fillStyle = this.cached('sky', view, () => {
      const g = ctx.createLinearGradient(0, 0, 0, view.groundY);
      g.addColorStop(0, '#0a0f26');
      g.addColorStop(1, '#2f3f72');
      return g;
    });
    ctx.fillRect(0, 0, view.w, view.h);
    this.layer(ctx, view, 0.1, () => {
      circle(ctx, '#f4f0d8', -this.dir * 260, -360, 46, 0);
      circle(ctx, '#d8d2b4', -this.dir * 260 + 12, -366, 10, 0);
    });
    // focos antiaéreos
    ctx.save();
    ctx.globalAlpha = 0.13;
    ctx.fillStyle = '#fff6c2';
    for (let i = 0; i < 3; i++) {
      const x0 = view.w * (0.2 + i * 0.3);
      const a = Math.sin(t * 0.8 + i * 2.1) * 0.5;
      ctx.beginPath();
      ctx.moveTo(x0, view.groundY);
      ctx.lineTo(x0 + Math.sin(a - 0.06) * view.h, view.groundY - Math.cos(a - 0.06) * view.h);
      ctx.lineTo(x0 + Math.sin(a + 0.06) * view.h, view.groundY - Math.cos(a + 0.06) * view.h);
      ctx.fill();
    }
    ctx.restore();
    // edificios de maqueta
    this.layer(ctx, view, 0.6, () => {
      for (let i = -14; i < 14; i++) {
        const x = i * 95;
        const h = 70 + ((i * 7919) % 7 + 7) % 7 * 22;
        ctx.fillStyle = ['#3a4a7a', '#45386e', '#2e5a6e'][(i + 30) % 3];
        ctx.fillRect(x, -h, 80, h);
        ctx.fillStyle = '#ffe48a';
        for (let y = -h + 10; y < -10; y += 18) for (let wx = 10; wx < 70; wx += 18) if ((wx + y + i) % 3) ctx.fillRect(x + wx, y, 8, 9);
      }
    });
    this.layer(ctx, view, 1, () => {
      ctx.fillStyle = '#2a2a33';
      ctx.fillRect(-1500, 0, 3000, 400);
      ctx.fillStyle = '#ffe48a';
      for (let x = -1500; x < 1500; x += 120) ctx.fillRect(x, 28, 60, 6);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(-1500, 0, 3000, 4);
    });
  }

  drawBack(ctx) {
    // el gigante se dibuja ampliado desde sus pies
    if (!this.hideWinner) return;
    const { w } = this;
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.scale(this.size, this.size);
    ctx.translate(-w.x, -w.y);
    drawFighter(ctx, w);
    ctx.restore();
  }

  /** El rival estampado contra el objetivo, resbalando, y la película vieja. */
  drawScreen(ctx, view) {
    const t = this.t;
    const since = t - this.hitAt;
    if (since >= 0 && t < this.winAt) {
      const { l } = this;
      const fly = prog(since, 0, 0.45);
      const slide = ramp(t, this.hitAt + 0.75, this.winAt);
      const s = lerp(1.2, 3.6, fly * fly);
      const x = view.w * lerp(0.55, 0.62, fly);
      const y = view.h * lerp(0.7, 0.98, fly) + slide * view.h * 0.75;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(this.dir * (1 - fly) * Math.PI * 3);
      ctx.scale(s * (fly >= 1 ? 1.12 : 1), s * (fly >= 1 ? 0.92 : 1));
      ctx.translate(-l.x, -l.y);
      drawFighter(ctx, l);
      ctx.restore();
      if (slide > 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineCap = 'round';
        for (let i = -2; i <= 2; i++) {
          ctx.lineWidth = 12 - Math.abs(i) * 3;
          ctx.beginPath();
          ctx.moveTo(x + i * 55, view.h * 0.35 + Math.abs(i) * 20);
          ctx.lineTo(x + i * 55, y - view.h * 0.45);
          ctx.stroke();
        }
      }
    }
    // cristal rajado
    const a = this.crack ? 1 - ramp(t, this.winAt - 0.45, this.winAt) : 0;
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(view.w * 0.6, view.h * 0.45);
      ctx.lineCap = 'round';
      for (const [width, color] of [[7, 'rgba(10,4,30,0.7)'], [2.5, '#ffffff']]) {
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        for (const line of this.crack) {
          ctx.beginPath();
          for (const [px, py] of line) ctx.lineTo(px * view.h, py * view.h);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    // subtítulos
    for (const [a0, b0, str] of SUBS) {
      if (t < a0 || t >= b0) continue;
      ctx.save();
      ctx.font = `italic bold ${Math.min(34, view.w * 0.034)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#000000';
      ctx.strokeText(str, view.w / 2, view.h - 48);
      ctx.fillStyle = '#ffe45c';
      ctx.fillText(str, view.w / 2, view.h - 48);
      ctx.restore();
    }
    this.film(ctx, view);
  }

  /** Grano, rayas y viñeteado de cinta vieja. */
  film(ctx, view) {
    ctx.fillStyle = 'rgba(255,250,230,0.5)';
    for (let i = 0; i < 18; i++) ctx.fillRect(rand(view.w), rand(view.h), rand(1, 3), rand(1, 3));
    ctx.fillStyle = 'rgba(20,14,8,0.35)';
    for (let i = 0; i < 2; i++) if (Math.random() < 0.5) ctx.fillRect(rand(view.w), 0, 1.5, view.h);
    ctx.fillStyle = this.cached('vignette', view, () => {
      const g = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.35, view.w / 2, view.h / 2, view.w * 0.7);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(10,6,0,0.6)');
      return g;
    });
    ctx.fillRect(0, 0, view.w, view.h);
  }

  /** Cuenta atrás de cinta antigua. */
  drawIntro(ctx, view) {
    const t = this.t;
    if (t < 0.85 || t > 2.25) return;
    const out = ramp(t, 2.05, 2.25);
    ctx.save();
    ctx.globalAlpha = 1 - out;
    ctx.fillStyle = '#9b9280';
    ctx.fillRect(0, 0, view.w, view.h);
    const R = Math.min(190, view.h * 0.34);
    const cx = view.w * 0.32;
    const cy = view.h * 0.5;
    ctx.strokeStyle = '#2a241a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(view.w, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, view.h);
    ctx.stroke();
    const n = 3 - Math.min(2, Math.floor((t - 0.85) / 0.42));
    const k = ((t - 0.85) / 0.42) % 1;
    ctx.fillStyle = 'rgba(42,36,26,0.35)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
    ctx.fill();
    for (const r of [R, R * 0.82]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.font = `bold ${R * 1.1}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f4efe0';
    ctx.fillText(String(n), cx, cy + R * 0.06);
    const tx = view.w * 0.72;
    face(ctx, this.w.cfg, tx, cy - 80, 58, 'attack', t, 1);
    ctx.font = `italic bold ${Math.min(44, view.w * 0.045)}px Georgia, serif`;
    ctx.fillStyle = '#1a1208';
    ctx.fillText('¡CABEZA DE HIERRO!', tx, cy + 20, view.w * 0.5);
    ctx.font = `bold ${Math.min(30, view.w * 0.03)}px Georgia, serif`;
    ctx.fillStyle = '#5a1010';
    ctx.fillText(this.w.cfg.finisher.name.toUpperCase(), tx, cy + 66, view.w * 0.5);
    this.film(ctx, view);
    ctx.restore();
  }

  /** Título de póster de serie B, en relieve. */
  drawTitle(ctx, view, pop) {
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.2);
    ctx.scale(pop, pop);
    ctx.rotate(-0.07);
    const size = Math.min(104, view.w * 0.1);
    ctx.font = `${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 10; i > 0; i--) {
      ctx.fillStyle = i > 1 ? '#4a0c0c' : OUTLINE;
      ctx.fillText('¡CABEZAZO!', i * 1.4, i * 1.4, view.w * 0.85);
    }
    text(ctx, '¡CABEZAZO!', 0, 0, size, '#ff3d2e', 0, view.w * 0.85);
    text(ctx, 'EN TECNICOLOR', 0, size * 0.66, 26, '#ffe45c', 0, 0, 'Georgia, serif');
    ctx.restore();
  }
}

export default scene(GiantKnight);
