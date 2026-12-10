// ENTRADA DE MOGAILES: «El corro». Los primos entran por los lados y le hacen corro dando palmas
// al compás, con uno sentado a la guitarra; él, en medio, se marca una pataíta, da una vuelta y
// remata con el brazo en alto (¡OLE!). Los primos le jalean y se van por donde han venido. Rótulo:
// cartel de fiesta con guirnalda de farolillos, la frase y las insignias de grupo.
import { Entrance, Puppet, paintPuppet, OUTLINE, P, lerp, rand, prog, ramp, backOut, write, badges, rect, circle, oval, variant, tone, noise } from './base.js';
import { tr, pj } from '../i18n/index.js';

const IN = [0, 0.34];
const DANCE = [0.4, 1.27];
const BEAT = 0.145; // lo que dura cada golpe de tacón y cada palma
const OLE = 1.32;
const LEAVE = [1.78, 2.22];

// sitios del corro: distancia a Mogailes (positivo = hacia el centro), altura y tamaño
const SPOTS = [
  { dx: -98, y: -6, s: 0.9, guitar: true },
  { dx: -255, y: -4, s: 0.9 },
  { dx: 245, y: -4, s: 0.9 },
  { dx: -180, y: -18, s: 0.82 },
  { dx: 108, y: -18, s: 0.82 },
  { dx: 178, y: -9, s: 0.87 },
];

const CLAP = P({ lean: 0.1, af: [1.25, 0.75], asF: 1.7, ab: [0.75, 1.35], asB: 1.7, lf: [0.28, -0.2], lb: [-0.28, -0.1] });
const OPEN = P({ lean: 0.02, af: [1.75, 0.55], asF: 1.7, ab: [0.15, 1.55], asB: 1.5, lf: [0.28, -0.35], lb: [-0.28, -0.25], dy: 2 });
const SIT = P({ dy: 20, lean: 0.12, headTilt: 0.12, af: [0.5, 1.25], ab: [0.85, 0.9], asB: 1.4, lf: [1.45, -1.45], lb: [1.15, -1.25] });
const STRUM = P({ ...SIT, af: [0.15, 1.5] });
const STOMP_UP = P({ lean: -0.1, headTilt: -0.12, af: [1.3, 1.6], asF: 1.5, ab: [-2.45, -0.35], asB: 2.8, lf: [1.15, -1.85], lb: [-0.15, -0.1], dy: -6 });
const STOMP_DOWN = P({ lean: 0.12, headTilt: 0.14, af: [0.35, 1.75], asF: 1.5, ab: [-2, -0.75], asB: 2.5, lf: [0.5, -0.15], lb: [-0.55, -0.5], dy: 4, sy: 0.96, sx: 1.04 });
const FINAL = P({ lean: -0.22, headTilt: -0.18, af: [0.9, 1.7], asF: 1.7, ab: [-2.7, -0.12], asB: 3.3, lf: [0.8, -0.2], lb: [-0.4, 0], sy: 1.05, sx: 0.97 });

class Palmas extends Entrance {
  static fonts = ['lobster', 'oswald'];

  begin() {
    const { home, dir } = this;
    const crew = this.cfg.special.params?.crew || [];
    this.cousins = SPOTS.slice(0, crew.length).map((spot, i) => {
      const cfg = variant(this.cfg, crew[i]);
      const p = new Puppet(cfg, this.side);
      p.hidden = false;
      p.scale = spot.s;
      p.shadow = false;
      const x = home + dir * spot.dx;
      const out = x + dir * Math.sign(spot.dx) * 420;
      p.x = out;
      p.y = spot.y + 60 * (1 - spot.s) * (cfg.body.scale || 1);
      p.facing = spot.dx < 0 ? dir : -dir; // todos miran hacia él
      p.set(spot.guitar ? SIT : CLAP);
      return { p, spot, x, out };
    });
    // los de atrás se pintan primero
    this.cousins.sort((a, b) => a.spot.y - b.spot.y);
    this.p.hidden = false;
    this.p.set('idle', { expr: 'win' });
  }

  camera() {
    return this.focus(1.28, -4, 45);
  }

  act(t, dt = 1 / 60) {
    const { p, fx, home, dir } = this;
    // palmas y tacón: golpes al compás, con la guitarra rasgueando
    this.each('clap', 0.12, DANCE[1], BEAT, (i) => {
      noise({ dur: 0.045, vol: i % 2 ? 0.16 : 0.24, freq: 1600, type: 'bandpass', q: 1.4 });
      if (i % 2 === 0) {
        const chord = i % 8 < 4 ? [165, 208, 247, 330] : [175, 220, 262, 349];
        chord.forEach((f, k) => tone({ type: 'triangle', f, dur: 0.2, vol: 0.05, delay: k * 0.016 }));
      }
    });
    this.each('stomp', DANCE[0], DANCE[1], BEAT, (i) => {
      const up = i % 2 === 0;
      p.set(up ? STOMP_UP : STOMP_DOWN, { expr: 'win', rate: 34 });
      if (i === 3 || i === 4) p.facing = i === 3 ? -dir : dir; // la vuelta
      if (!up) {
        fx.dust(home + dir * 18, 0, 4);
        noise({ dur: 0.08, vol: 0.35, freq: 320 });
        this.intro.cam.shake(4);
      }
    });
    if (this.cue('ole', OLE)) {
      p.facing = dir;
      p.set(FINAL, { expr: 'win', rate: 45 });
      fx.text(home - dir * 20, p.headY - 118, tr('entrada.palmas.ole'), '#ffd23f', 54, 0.7, -dir * 0.1);
      fx.ring(home, -70, '#ffd23f', 190, 0.4);
      fx.dust(home, 0, 12);
      this.intro.cam.shake(16);
      noise({ dur: 0.4, vol: 0.35, freq: 800, type: 'bandpass', q: 0.8 });
      [165, 208, 247, 330, 415].forEach((f, k) => tone({ type: 'triangle', f, dur: 0.6, vol: 0.07, delay: k * 0.014 }));
    }
    if (this.cue('idle', 2)) p.set('idle', { expr: 'win' });

    const clapping = Math.floor((t - 0.12) / BEAT) % 2 === 0;
    for (const c of this.cousins) {
      const q = c.p;
      const arrive = 1 - (1 - prog(t, IN[0], IN[1])) ** 2;
      const leave = prog(t, LEAVE[0], LEAVE[1]) ** 2;
      q.x = lerp(lerp(c.out, c.x, arrive), c.out, leave);
      if (t >= LEAVE[0]) {
        // se levantan y se van de espaldas al centro del corro
        q.facing = Math.sign(c.out - c.x);
        q.walkPhase += dt * 18;
        q.vx = q.facing * 300;
        q.alpha = 1 - ramp(t, LEAVE[1] - 0.12, LEAVE[1]);
        q.set('walk', { expr: 'win' });
      } else if (c.spot.guitar) {
        q.set(t < DANCE[1] && !clapping ? STRUM : SIT, { expr: t > OLE ? 'win' : 'idle', rate: 40 });
      } else if (t >= OLE) {
        q.set('win', { expr: 'win' });
      } else {
        q.set(clapping ? CLAP : OPEN, { expr: 'win', rate: 40 });
      }
      q.step(dt);
    }
  }

  drawBack(ctx) {
    for (const c of this.cousins) {
      const q = c.p;
      if (q.alpha <= 0) continue;
      ctx.fillStyle = `rgba(0,0,0,${0.28 * q.alpha})`;
      ctx.beginPath();
      ctx.ellipse(q.x, c.spot.y + 3, 32 * c.spot.s, 7 * c.spot.s, 0, 0, Math.PI * 2);
      ctx.fill();
      const sitting = c.spot.guitar && this.t < LEAVE[0];
      if (sitting) chair(ctx, q.x, c.spot.y, q.facing, c.spot.s);
      paintPuppet(ctx, q);
      if (sitting) guitar(ctx, q.x + q.facing * 16, c.spot.y - 27 * c.spot.s, q.facing, c.spot.s * 0.85);
    }
  }

  drawCard(ctx, view) {
    const c = this.card(OLE + 0.04, 0.24);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const cw = Math.min(w - 10, 400);
    const ch = 130;
    const y = view.h * 0.23;
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(x, y);
    ctx.rotate(this.dir * -0.025);
    ctx.scale(c.pop, c.pop);
    // cartel de papel con doble marco
    rect(ctx, '#c8352f', -cw / 2 - 8, -ch / 2 - 8, cw + 16, ch + 16, 12, 4);
    rect(ctx, '#fff1d6', -cw / 2, -ch / 2, cw, ch, 6, 3);
    ctx.strokeStyle = '#1f8a5b';
    ctx.lineWidth = 3;
    ctx.strokeRect(-cw / 2 + 8, -ch / 2 + 8, cw - 16, ch - 16);
    write(ctx, this.cfg.name, 0, -8, { font: 'lobster', size: 66, color: '#c8352f', stroke: '#3a1210', line: 6, maxW: cw - 50 });
    write(ctx, (pj(this.cfg, 'tagline') || '').toUpperCase(), 0, 38, { font: 'oswald', size: 18, color: '#1d2740', maxW: cw - 44, spacing: 1 });
    // guirnalda de farolillos colgando por encima
    const gy = -ch / 2 - 30;
    const sag = (u) => gy + Math.sin(u * Math.PI) * 14;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) ctx.lineTo(lerp(-cw / 2 - 20, cw / 2 + 20, i / 20), sag(i / 20));
    ctx.stroke();
    const colors = ['#e8413a', '#ffd23f', '#2fa36b', '#3d6bff'];
    for (let i = 0; i < 8; i++) {
      const u = (i + 0.5) / 8;
      const lx = lerp(-cw / 2 - 20, cw / 2 + 20, u);
      ctx.save();
      ctx.translate(lx, sag(u));
      ctx.rotate(Math.sin(this.t * 7 + i) * 0.16);
      rect(ctx, '#2b1a14', -5, 1, 10, 5, 1, 2);
      oval(ctx, colors[i % colors.length], 0, 18, 12, 14, 0, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(-6, 11, 3, 13);
      rect(ctx, '#2b1a14', -5, 30, 10, 4, 1, 2);
      ctx.restore();
    }
    ctx.restore();
    // insignias de grupo
    if (this.t > OLE + 0.16) {
      ctx.save();
      ctx.globalAlpha = c.alpha;
      ctx.translate(x, y + ch / 2 + 32);
      const s = backOut(prog(this.t, OLE + 0.16, OLE + 0.34));
      ctx.scale(s, s);
      badges(ctx, this.cfg, 0, 0, {
        font: 'oswald', size: 18, align: 'center', short: true, padX: 12, h: 31, color: () => OUTLINE,
        chip: (cx, g, bx, by, bw, bh) => rect(cx, g.color, bx, by, bw, bh, 5, 3),
      });
      ctx.restore();
    }
  }
}

/** Silla de enea del guitarrista. */
function chair(ctx, x, y, f, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(f * s, s);
  rect(ctx, '#8a5a2b', -30, -78, 8, 78, 3, 3); // respaldo y pata trasera
  rect(ctx, '#8a5a2b', 10, -34, 8, 34, 3, 3);
  rect(ctx, '#d9a752', -34, -38, 58, 10, 4, 3);
  ctx.restore();
}

/** Guitarra española apoyada en la pierna, con el mástil hacia arriba y hacia fuera del corro. */
function guitar(ctx, x, y, f, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(f * s, s);
  ctx.rotate(0.38);
  rect(ctx, '#5b3a22', -68, -5, 52, 10, 2, 2.5); // mástil
  rect(ctx, '#2b1a14', -80, -8, 16, 16, 3, 2.5); // clavijero
  oval(ctx, '#d98b3a', -10, 0, 17, 18, 0, 3);
  oval(ctx, '#d98b3a', 14, 0, 24, 24, 0, 3);
  oval(ctx, '#d98b3a', 0, 0, 12, 15, 0, 0);
  circle(ctx, '#2b1a14', 6, 0, 8, 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1;
  for (const o of [-3, 0, 3]) {
    ctx.beginPath();
    ctx.moveTo(-66, o);
    ctx.lineTo(26, o);
    ctx.stroke();
  }
  rect(ctx, '#2b1a14', 24, -8, 4, 16, 1, 0);
  ctx.restore();
}

export default Palmas;
