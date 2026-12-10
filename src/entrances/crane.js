// ENTRADA DE TANQUE: «Ni con grúa». Una grúa lo baja colgado del gancho, balanceándose; lo suelta
// el último tramo y el suelo se agrieta. El gancho intenta subirlo otra vez: el cable se tensa,
// chirría... y se parte, mientras él ni se inmuta. Rótulo de carga pesada: una chapa con franjas
// de peligro y letras de plantilla que cuelga de dos cadenas.
import { Entrance, SEG, OUTLINE, P, lerp, rand, prog, ramp, backOut, write, badges, rect, circle, noise, tone } from './base.js';
import { tr, pj } from '../i18n/index.js';

const DROP = 0.72; // lo suelta
const HOOK_BACK = 0.95; // vuelve a engancharlo
const SNAP = 1.3; // se parte el cable
const HANG = P({ lean: -0.05, headTilt: 0.12, af: [0.25, 0.4], ab: [-0.15, 0.4], lf: [0.15, -0.25], lb: [-0.1, -0.3], sy: 1.04, sx: 0.97 });
const ARMS_CROSSED = P({ lean: -0.06, headTilt: -0.1, af: [1.0, 2.2], ab: [0.85, 2.3], lf: [0.4, -0.3], lb: [-0.4, -0.1] });

class Crane extends Entrance {
  static fonts = ['stencil'];

  begin() {
    const p = this.p;
    p.hidden = false;
    p.onGround = false;
    p.shadow = true;
    p.set(HANG, { expr: 'idle', rate: 30 });
    p.y = -420;
    tone({ type: 'sawtooth', f: 52, dur: 0.8, vol: 0.12, attack: 0.1 });
    tone({ type: 'square', f: 104, f2: 98, dur: 0.75, vol: 0.04 });
  }

  camera(t) {
    return this.focus(1.38, -38);
  }

  /** Punta del gancho (mundo). */
  hook(t) {
    const home = this.home;
    if (t < DROP) {
      // baja deprisa y frena al llegar
      const k = 1 - (1 - prog(t, 0, DROP)) ** 2.2;
      return { x: home + Math.sin(t * 7) * 18 * (1 - k), y: lerp(-620, -250, k) };
    }
    if (t < DROP + 0.12) return { x: home, y: lerp(-250, -330, ramp(t, DROP, DROP + 0.12)) };
    if (t < HOOK_BACK) return { x: home, y: lerp(-330, this.p.neck - 6, ramp(t, DROP + 0.12, HOOK_BACK)) };
    if (t < SNAP) return { x: home + Math.sin(t * 90) * 2, y: this.p.neck - 6 + Math.sin(t * 70) * 3 };
    // cable partido: el gancho sale disparado hacia arriba
    return { x: home + (t - SNAP) * 60, y: this.p.neck - 6 - (t - SNAP) ** 1.4 * 2600 };
  }

  act(t) {
    const { p, fx, home, dir } = this;
    if (t < DROP) {
      const h = this.hook(t);
      p.x = h.x;
      p.y = h.y - p.neck + 10; // colgado por la espalda de la camiseta
      p.rot = Math.sin(t * 7) * 0.12 * (1 - ramp(t, 0, DROP));
    } else if (t < DROP + 0.14) {
      // el último tramo, en caída libre
      const k = prog(t, DROP, DROP + 0.14);
      p.x = home;
      p.rot = 0;
      p.y = lerp(-250 - p.neck + 10, 0, k * k);
    }
    if (this.cue('land', DROP + 0.14)) {
      p.y = 0;
      p.onGround = true;
      p.set('slamDown', { expr: 'attack', rate: 50 });
      fx.dust(home, 0, 22);
      fx.ring(home, 0, '#fff', 180, 0.45, true);
      for (let i = 0; i < 12; i++) fx.debris(home + rand(-60, 60), 0, 1, i % 2 ? '#7c6a58' : '#4b2e83', 380);
      this.intro.cam.shake(30);
      noise({ dur: 0.5, vol: 0.65, freq: 300 });
      tone({ type: 'sine', f: 90, f2: 28, dur: 0.6, vol: 0.6 });
    }
    if (this.cue('stand', DROP + 0.32)) p.set(ARMS_CROSSED, { expr: 'idle', rate: 22 });
    // vuelve a engancharlo y tira: el cable vibra, él no se mueve
    if (this.cue('pull', HOOK_BACK)) {
      tone({ type: 'sawtooth', f: 300, f2: 900, dur: 0.34, vol: 0.07 });
      tone({ type: 'sawtooth', f: 46, dur: 0.36, vol: 0.14 });
      fx.text(home - dir * 80, -230, tr('entrada.crane.pull'), '#ffd23f', 30, 0.4, -dir * 0.1);
    }
    if (this.cue('snap', SNAP)) {
      fx.impact(home, this.p.neck - this.p.headR - 40, 1, '#ffd23f');
      fx.text(home - dir * 60, -290, tr('entrada.crane.clonc'), '#fff', 36, 0.45, -dir * 0.15);
      noise({ dur: 0.06, vol: 0.6, freq: 7000, type: 'highpass' });
      tone({ type: 'square', f: 900, f2: 2400, dur: 0.12, vol: 0.08 });
      this.intro.cam.shake(8);
    }
    if (this.cue('smug', SNAP + 0.1)) p.set(ARMS_CROSSED, { expr: 'win' });
  }

  drawFront(ctx) {
    const t = this.t;
    if (t > SNAP + 0.5) return;
    const h = this.hook(t);
    // cable (tenso y temblando al tirar; partido, ondulado)
    ctx.save();
    ctx.lineCap = 'round';
    for (const [lw, col] of [[7, OUTLINE], [3.5, '#c8ccd4']]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      if (t < SNAP) {
        ctx.moveTo(h.x + (t >= HOOK_BACK ? Math.sin(t * 120) * 3 : 0), -900);
        ctx.lineTo(h.x, h.y - 26);
      } else {
        for (let i = 0; i <= 12; i++) {
          const yy = lerp(-900, h.y - 26, i / 12);
          ctx.lineTo(h.x + Math.sin(i * 1.3 + t * 30) * 10 * (i / 12), yy);
        }
      }
      ctx.stroke();
    }
    // gancho
    ctx.translate(h.x, h.y);
    rect(ctx, '#ffd23f', -13, -34, 26, 18, 4, 3);
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-13, -27, 26, 3);
    ctx.lineWidth = 7;
    ctx.strokeStyle = OUTLINE;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(0, -2);
    ctx.arc(-8, -2, 8, 0, Math.PI * 0.95);
    ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#9aa1ad';
    ctx.stroke();
    ctx.restore();
  }

  drawBack(ctx) {
    if (this.t < DROP + 0.14) return;
    // grietas en el suelo
    const k = 1 - prog(this.t, 1.3, SEG - 0.05);
    ctx.save();
    ctx.globalAlpha = k;
    ctx.strokeStyle = '#120720';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.moveTo(this.home + Math.cos(a) * 20, 4 + Math.sin(a) * 4);
      ctx.lineTo(this.home + Math.cos(a + 0.2) * 70, 4 + Math.sin(a + 0.2) * 12);
      ctx.lineTo(this.home + Math.cos(a - 0.1) * 105, 4 + Math.sin(a - 0.1) * 18);
    }
    ctx.stroke();
    ctx.restore();
  }

  drawCard(ctx, view) {
    const c = this.card(DROP + 0.2, 0.01);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const pw = Math.min(w, 420);
    const ph = 150;
    const t = this.t - (DROP + 0.2);
    // cae colgada de dos cadenas y se balancea hasta pararse
    const fall = backOut(prog(t, 0, 0.3));
    const y = lerp(-ph, view.h * 0.12, fall) + ph / 2;
    const swing = Math.sin(t * 9) * 0.09 * Math.exp(-t * 3.2);
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(x, y - ph / 2 - 40);
    ctx.rotate(swing);
    // cadenas
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(sx * pw * 0.34, -i * 14 + 30, 4, 7, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#a7adb8';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    ctx.translate(0, 40 + ph / 2);
    // franjas de peligro
    const stripes = this.cached('stripes', view, () => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 32;
      const g = cv.getContext('2d');
      g.fillStyle = '#ffd23f';
      g.fillRect(0, 0, 32, 32);
      g.fillStyle = '#1a1026';
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(16, 0);
      g.lineTo(0, 16);
      g.moveTo(32, 0);
      g.lineTo(32, 16);
      g.lineTo(16, 32);
      g.lineTo(0, 32);
      g.closePath();
      g.fill();
      return ctx.createPattern(cv, 'repeat');
    });
    rect(ctx, stripes, -pw / 2, -ph / 2, pw, ph, 6, 5);
    rect(ctx, '#d6d9de', -pw / 2 + 14, -ph / 2 + 14, pw - 28, ph - 28, 3, 3);
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) circle(ctx, '#8d939e', sx * (pw / 2 - 24), sy * (ph / 2 - 24), 4, 1.5);
    write(ctx, tr('entrada.crane.pesada'),0, -ph / 2 + 32, { font: 'stencil', size: 15, color: '#c1272d', spacing: 3 });
    write(ctx, this.cfg.name.toUpperCase(), 0, -8, { font: 'stencil', size: 58, color: '#1a1026', maxW: pw - 60 });
    write(ctx, pj(this.cfg, 'tagline') || '', 0, 34, { font: 'stencil', size: 17, color: '#3d405b', maxW: pw - 60 });
    ctx.restore();
    // insignias: etiquetas de inventario debajo
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(x, y + ph / 2 + 8);
    ctx.rotate(swing * 0.5);
    badges(ctx, this.cfg, 0, 0, {
      font: 'stencil', size: 17, align: 'center', short: true, padX: 10, color: () => '#1a1026',
      chip: (cx, g, bx, by, bw, bh) => rect(cx, g.color, bx, by, bw, bh, 2, 3),
    });
    ctx.restore();
  }
}

export default Crane;
