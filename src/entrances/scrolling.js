// ENTRADA DE CHEMI: «Búscalo». Entra andando despacio, mirando el móvil y deslizando el dedo,
// mientras le saltan notificaciones encima; al llegar levanta la vista, se guarda el móvil en el
// bolsillo de golpe (¡fiu!) y señala a la cámara. Rótulo: una notificación que baja del borde de la
// pantalla con su nombre y su frase, y debajo una barra de búsqueda que se escribe sola.
import { Entrance, P, lerp, rand, prog, ramp, write, measure, badges, rect, circle, tone, noise } from './base.js';
import { targetPose } from '../characters/poses.js';
import { tr, pj } from '../i18n/index.js';

const WALK = [0, 0.86];
const LOOK_UP = 0.94;
const POCKET = 1.06;
const POINT = 1.2;
const BLUE = '#22b8e8';
const QUERY = tr('entrada.scrolling.query');
const POCKETED = P({ lean: -0.05, headTilt: -0.05, af: [-0.35, 0.7], ab: [0.15, 1.75], lf: [0.35, -0.4], lb: [-0.35, -0.1] });

/** Móvil en la mano, con la pantalla encendida y el dedo deslizando. */
function phone(ctx, f, a) {
  // recto en el mundo sea cual sea el ángulo del brazo, un poco inclinado hacia la cara
  const [s1, s2] = f.pose.af;
  ctx.rotate(-(Math.PI / 2 - s1 - s2) - 0.35);
  rect(ctx, '#1a1d26', -11, -40, 22, 40, 5, 2.5);
  rect(ctx, '#bfefff', -8, -36.5, 16, 31, 2, 0);
  ctx.fillStyle = 'rgba(34,184,232,0.85)';
  const off = (a.t * 60) % 7;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-8, -36.5, 16, 31);
  ctx.clip();
  for (let i = -1; i < 5; i++) ctx.fillRect(-6, -36 + i * 7 + off, 12, 4);
  ctx.restore();
}

class Scrolling extends Entrance {
  static fonts = ['system', 'systemBold'];

  begin() {
    const p = this.p;
    p.rest('walk');
    p.x = this.home - this.dir * 230;
    p.vx = this.dir * 60;
    this.pings = [];
  }

  act(t) {
    const { p, fx, home, dir } = this;
    if (t < WALK[1]) {
      p.x = lerp(home - dir * 230, home, ramp(t, WALK[0], WALK[1]));
      p.walkPhase += 0.17;
      // piernas de andar y brazos con el móvil delante de la cara
      p.anim = 'walk';
      const [walk] = targetPose(p);
      p.set({ ...walk, lean: 0.12, headTilt: 0.4, headY: 4, af: [0.75, 2.2], asF: 1.15, ab: [0.6, 1.9] }, { prop: phone, expr: 'idle', rate: 22 });
    }
    this.each('ping', 0.22, 0.7, 0.24, (i) => {
      this.pings.push({ at: t, x: p.x + dir * rand(10, 50), kind: i % 3 });
      tone({ type: 'sine', f: 1568, dur: 0.08, vol: 0.07 });
      tone({ type: 'sine', f: 2093, dur: 0.12, vol: 0.07, delay: 0.07 });
    });
    if (this.cue('stop', WALK[1])) {
      p.x = home;
      p.vx = 0;
    }
    if (this.cue('look', LOOK_UP)) {
      p.set(P({ lean: 0, headTilt: -0.12, af: [0.75, 2.2], asF: 1.15, ab: [0.6, 1.9], lf: [0.35, -0.4], lb: [-0.35, -0.1] }), { prop: phone, expr: 'attack', rate: 30 });
      fx.text(home + dir * 10, p.headY - p.headR - 34, tr('entrada.scrolling.alerta'), '#ffd23f', 44, 0.35, 0);
    }
    if (this.cue('pocket', POCKET)) {
      p.set(POCKETED, { expr: 'win', rate: 50 });
      fx.text(home - dir * 50, -70, tr('entrada.scrolling.fiu'), '#bfefff', 28, 0.4, -dir * 0.2);
      noise({ dur: 0.12, vol: 0.25, freq: 2500, type: 'highpass' });
      tone({ type: 'sine', f: 900, f2: 300, dur: 0.12, vol: 0.06 });
    }
    if (this.cue('point', POINT)) p.set('callGo', { expr: 'win', rate: 30 });
    if (this.cue('idle', 1.52)) p.set('idle', { expr: 'idle' });
    // tecleo de la búsqueda
    this.each('key', 0.86, 0.86 + QUERY.length * 0.032, 0.032, () => tone({ type: 'square', f: rand(2200, 2600), dur: 0.015, vol: 0.03 }));
  }

  drawFront(ctx) {
    // notificaciones que le saltan encima
    for (const n of this.pings) {
      const age = this.t - n.at;
      if (age > 0.5) continue;
      const y = this.p.headY - 70 - age * 90;
      ctx.save();
      ctx.globalAlpha = 1 - age / 0.5;
      ctx.translate(n.x, y);
      const s = Math.min(1, age * 8);
      ctx.scale(s, s);
      rect(ctx, '#fff', -15, -15, 30, 30, 9, 2.5);
      if (n.kind === 0) heart(ctx, 0, 0, 8, '#ff3d5a');
      else if (n.kind === 1) {
        circle(ctx, BLUE, -2, -2, 7, 0);
        circle(ctx, '#fff', -2, -2, 4, 0);
        ctx.strokeStyle = BLUE;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(3, 3);
        ctx.lineTo(9, 9);
        ctx.stroke();
      } else write(ctx, '99+', 0, 1, { font: 'systemBold', size: 11, color: '#e63946' });
      ctx.restore();
    }
  }

  drawCard(ctx, view) {
    const c = this.card(0.32, 0.01);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const bw = Math.min(w, 400);
    const bh = 92;
    const drop = 1 - (1 - prog(this.t, 0.32, 0.56)) ** 3;
    const y = lerp(-bh, 22, drop) + bh / 2;
    const left = x - bw / 2;
    ctx.save();
    ctx.globalAlpha = c.alpha;
    // notificación
    rect(ctx, 'rgba(0,0,0,0.25)', left + 3, y - bh / 2 + 5, bw, bh, 22, 0);
    rect(ctx, 'rgba(246,248,251,0.96)', left, y - bh / 2, bw, bh, 22, 0);
    rect(ctx, BLUE, left + 14, y - 30, 44, 44, 11, 0);
    circle(ctx, '#fff', left + 33, y - 11, 10, 0);
    circle(ctx, BLUE, left + 33, y - 11, 6, 0);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(left + 40, y - 4);
    ctx.lineTo(left + 48, y + 4);
    ctx.stroke();
    write(ctx, tr('entrada.scrolling.busca'), left + 70, y - 30, { font: 'system', size: 13, color: '#8a8f99', align: 'left', spacing: 1 });
    write(ctx, tr('entrada.scrolling.ahora'), left + bw - 16, y - 30, { font: 'system', size: 13, color: '#8a8f99', align: 'right' });
    write(ctx, this.cfg.name, left + 70, y - 6, { font: 'systemBold', size: 28, color: '#14161c', align: 'left', maxW: bw - 90 });
    write(ctx, pj(this.cfg, 'tagline') || '', left + 70, y + 24, { font: 'system', size: 17, color: '#3d4350', align: 'left', maxW: bw - 90 });
    // barra de búsqueda que se escribe sola
    if (this.t > 0.8) {
      const k = prog(this.t, 0.8, 0.9);
      const sy = y + bh / 2 + 34;
      ctx.globalAlpha = c.alpha * k;
      rect(ctx, 'rgba(246,248,251,0.96)', left + 20, sy - 20, bw - 40, 40, 20, 0);
      circle(ctx, '#8a8f99', left + 42, sy - 2, 7, 0);
      circle(ctx, 'rgba(246,248,251,1)', left + 42, sy - 2, 4, 0);
      ctx.strokeStyle = '#8a8f99';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(left + 47, sy + 3);
      ctx.lineTo(left + 52, sy + 8);
      ctx.stroke();
      const typed = QUERY.slice(0, Math.floor(prog(this.t, 0.86, 0.86 + QUERY.length * 0.032) * QUERY.length));
      write(ctx, typed, left + 62, sy, { font: 'system', size: 17, color: '#14161c', align: 'left', maxW: bw - 110 });
      if (Math.floor(this.t * 4) % 2 === 0) {
        const tw = Math.min(measure(ctx, typed, 'system', 17), bw - 110);
        ctx.fillStyle = BLUE;
        ctx.fillRect(left + 64 + tw, sy - 11, 2, 22);
      }
      // filtros de grupo
      if (this.t > 1.05) {
        ctx.globalAlpha = c.alpha * prog(this.t, 1.05, 1.15);
        badges(ctx, this.cfg, left + 24, sy + 40, {
          font: 'systemBold', size: 16, align: 'left', short: true, padX: 12, h: 32, color: () => '#14161c',
          chip: (cx, g, bx, by, bw2, bh2) => {
            rect(cx, 'rgba(246,248,251,0.96)', bx, by, bw2, bh2, bh2 / 2, 0);
            cx.strokeStyle = g.color;
            cx.lineWidth = 2.5;
            cx.beginPath();
            cx.roundRect(bx + 1, by + 1, bw2 - 2, bh2 - 2, bh2 / 2);
            cx.stroke();
          },
        });
      }
    }
    ctx.restore();
  }
}

function heart(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.4, y, x - s * 0.9, y - s * 1.1, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.9, y - s * 1.1, x + s * 1.4, y, x, y + s * 0.9);
  ctx.fill();
}

export default Scrolling;
