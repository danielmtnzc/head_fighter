// ENTRADA DE MOGAILES: «Los primos le traen». Un cochecito antiguo llega petardeando, lleno de
// primos asomados a las ventanillas; frena derrapando, se abre la puerta y Mogailes sale de un
// salto. Los primos pitan dos veces (¡MEC, MEC!) y se van marcha atrás. Rótulo: su matrícula, que
// cae girando, con el marco del concesionario, la frase y pegatinas de grupo.
import { Entrance, SEG, OUTLINE, lerp, rand, prog, ramp, backOut, write, badges, rect, circle, face, variant, tone, noise } from './base.js';

const DRIVE = [0, 0.5];
const OUT = [0.6, 0.9];
const HONK = [0.98, 1.12];
const LEAVE = [1.22, 1.62];
const BODY = '#8fc1e3';
const PARK = 165; // distancia a la que aparca, hacia fuera

class CousinsCar extends Entrance {
  static fonts = ['oswald'];

  begin() {
    const p = this.p;
    p.hidden = true;
    const crew = this.cfg.special.params?.crew || [];
    this.cousins = crew.slice(0, 3).map((m) => variant(this.cfg, m));
    this.carX = this.home - this.dir * 560;
    this.tilt = 0;
    for (let i = 0; i < 9; i++) tone({ type: 'square', f: 64, f2: 52, dur: 0.045, vol: 0.14, delay: i * 0.055 });
  }

  act(t) {
    const { p, fx, home, dir } = this;
    const park = home - dir * PARK;
    if (t < DRIVE[1]) {
      const k = 1 - (1 - prog(t, DRIVE[0], DRIVE[1])) ** 2;
      this.carX = lerp(home - dir * 560, park, k);
      if (Math.random() < 0.5) fx.dust(this.carX - dir * 100, 0, 1, -dir);
    }
    if (this.cue('brake', DRIVE[1] - 0.14)) {
      tone({ type: 'sawtooth', f: 1900, f2: 1150, dur: 0.32, vol: 0.06 });
      noise({ dur: 0.32, vol: 0.22, freq: 3200, type: 'highpass' });
    }
    // morro hacia abajo al frenar y rebote
    this.tilt = t < DRIVE[1] ? ramp(t, DRIVE[1] - 0.14, DRIVE[1]) * 0.06 : Math.sin((t - DRIVE[1]) * 22) * 0.05 * Math.exp(-(t - DRIVE[1]) * 7);
    if (this.cue('stop', DRIVE[1])) fx.dust(park + dir * 80, 0, 8, dir);
    if (this.cue('out', OUT[0])) {
      p.hidden = false;
      p.onGround = false;
      p.set('jumpUp', { expr: 'win' });
      tone({ type: 'square', f: 300, f2: 620, dur: 0.12, vol: 0.08 });
    }
    if (t >= OUT[0] && t < OUT[1]) {
      const k = prog(t, OUT[0], OUT[1]);
      p.x = lerp(park + dir * 20, home, k);
      p.y = -60 * (1 - k) - Math.sin(k * Math.PI) * 90;
      if (k > 0.5) p.set('jumpDown', { expr: 'win' });
    }
    if (this.cue('land', OUT[1])) {
      p.x = home;
      p.y = 0;
      p.onGround = true;
      p.set('callGo', { expr: 'win' });
      fx.dust(home, 0, 6);
      noise({ dur: 0.07, vol: 0.14, freq: 500 });
    }
    this.each('honk', HONK[0], HONK[1], 0.14, (i) => {
      [415, 523].forEach((f) => tone({ type: 'square', f, dur: 0.11, vol: 0.09 }));
      fx.text(park - dir * 30, -175 - i * 20, '¡MEC!', '#ffd23f', 30, 0.45, rand(-0.2, 0.2));
    });
    if (t >= LEAVE[0]) {
      const k = prog(t, LEAVE[0], LEAVE[1]);
      this.carX = park - dir * k * k * 640;
      if (this.cue('leave', LEAVE[0])) for (let i = 0; i < 7; i++) tone({ type: 'square', f: 70, f2: 56, dur: 0.045, vol: 0.12, delay: i * 0.05 });
    }
    if (this.cue('idle', 1.4)) p.set('idle', { expr: 'idle' });
  }

  drawBack(ctx) {
    const t = this.t;
    // marcas del derrape
    if (t > DRIVE[1] - 0.16) {
      const k = 1 - prog(t, 1.2, SEG - 0.05);
      const park = this.home - this.dir * PARK;
      ctx.fillStyle = `rgba(15,6,24,${0.55 * k})`;
      for (const off of [-62, 62]) ctx.fillRect(Math.min(park + off - this.dir * 70, park + off), 1, 70, 5);
    }
  }

  drawFront(ctx) {
    const x = this.carX;
    const t = this.t;
    if (Math.abs(x - this.home) > 900) return;
    const dir = this.dir;
    const bounce = Math.sin(t * 40) * (t < DRIVE[1] || t > LEAVE[0] ? 1.6 : 0.4);
    ctx.save();
    ctx.translate(x, -26 + bounce);
    ctx.rotate(this.tilt * dir);
    ctx.scale(dir, 1); // el morro hacia donde va
    // carrocería redondeada
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-104, 0);
    ctx.lineTo(-104, -30);
    ctx.quadraticCurveTo(-98, -52, -72, -54);
    ctx.quadraticCurveTo(-60, -100, 0, -100);
    ctx.quadraticCurveTo(54, -100, 66, -56);
    ctx.quadraticCurveTo(104, -52, 106, -24);
    ctx.lineTo(106, 0);
    ctx.closePath();
    ctx.fillStyle = BODY;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    // ventanillas con los primos asomados
    const windows = () => {
      ctx.beginPath();
      for (const [x0, x1] of [[-62, -6], [2, 54]]) {
        ctx.moveTo(x0, -56);
        ctx.lineTo(x0 + 8, -90);
        ctx.lineTo(x1 - 8, -90);
        ctx.lineTo(x1, -56);
        ctx.closePath();
      }
    };
    windows();
    ctx.fillStyle = '#2b3550';
    ctx.fill();
    ctx.save();
    windows();
    ctx.clip();
    const pop = t > HONK[0] - 0.05 && t < LEAVE[0] ? Math.abs(Math.sin(t * 18)) * 6 : 0;
    this.cousins.forEach((cfg, i) => {
      ctx.save();
      ctx.translate(-44 + i * 40, -66 - pop * (i % 2 ? 1 : 0.5));
      face(ctx, cfg, 0, 0, 19, t > OUT[1] ? 'win' : 'idle', t + i, 1);
      ctx.restore();
    });
    ctx.fillStyle = 'rgba(200,235,255,0.22)';
    ctx.fillRect(-70, -95, 130, 40);
    ctx.restore();
    windows();
    ctx.lineWidth = 3;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    // puerta (se abre cuando sale)
    const open = ramp(t, OUT[0] - 0.08, OUT[0]) * (1 - ramp(t, OUT[1] + 0.1, OUT[1] + 0.25));
    ctx.save();
    ctx.translate(54, -50);
    ctx.scale(1 - open * 0.75, 1);
    rect(ctx, '#7fb2d6', -50, 0, 50, 44, 4, 3);
    ctx.restore();
    // franja, faros y parachoques
    ctx.fillStyle = '#fff1d6';
    ctx.fillRect(-100, -22, 200, 6);
    circle(ctx, '#fff3a8', 100, -36, 7, 2.5);
    rect(ctx, '#c8ccd4', -110, -8, 30, 8, 3, 2);
    rect(ctx, '#c8ccd4', 84, -8, 30, 8, 3, 2);
    // ruedas
    for (const wx of [-62, 62]) {
      circle(ctx, '#1a1026', wx, 0, 20, 3);
      circle(ctx, '#d6d9de', wx, 0, 9, 2);
      ctx.strokeStyle = '#8d939e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const a = t * 30;
      ctx.moveTo(wx + Math.cos(a) * 8, Math.sin(a) * 8);
      ctx.lineTo(wx - Math.cos(a) * 8, -Math.sin(a) * 8);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawCard(ctx, view) {
    const c = this.card(0.62, 0.01);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const pw = Math.min(w - 20, 380);
    const ph = 84;
    const y = view.h * 0.24;
    const flip = backOut(prog(this.t, 0.62, 0.9));
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(x, y);
    ctx.scale(1, flip); // cae girando sobre su eje
    // marco del concesionario
    rect(ctx, '#1d2740', -pw / 2 - 14, -ph / 2 - 12, pw + 28, ph + 50, 10, 4);
    // matrícula
    rect(ctx, '#f7f7f2', -pw / 2, -ph / 2, pw, ph, 6, 3);
    ctx.fillStyle = '#1f4fbf';
    ctx.fillRect(-pw / 2 + 2, -ph / 2 + 2, 40, ph - 4);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      circle(ctx, '#ffd23f', -pw / 2 + 22 + Math.cos(a) * 10, -ph / 2 + 24 + Math.sin(a) * 10, 1.6, 0);
    }
    write(ctx, 'E', -pw / 2 + 22, ph / 2 - 20, { font: 'oswald', size: 22, color: '#fff' });
    write(ctx, this.cfg.name.toUpperCase(), 22, 2, { font: 'oswald', size: 58, color: '#14161c', maxW: pw - 70, spacing: 4 });
    write(ctx, this.cfg.tagline || '', 0, ph / 2 + 20, { font: 'oswald', size: 17, color: '#e9edf2', maxW: pw, spacing: 1 });
    ctx.restore();
    // pegatinas de grupo
    if (this.t > 0.85) {
      ctx.save();
      ctx.globalAlpha = c.alpha;
      ctx.translate(x, y + ph / 2 + 60);
      ctx.rotate(-0.04 * this.dir);
      ctx.scale(backOut(prog(this.t, 0.85, 1.05)), backOut(prog(this.t, 0.85, 1.05)));
      badges(ctx, this.cfg, 0, 0, {
        font: 'oswald', size: 18, align: 'center', short: true, padX: 12, h: 31, color: () => OUTLINE,
        chip: (cx, g, bx, by, bw, bh) => rect(cx, g.color, bx, by, bw, bh, bh / 2, 3),
      });
      ctx.restore();
    }
  }
}

export default CousinsCar;
