// Base de todas las escenas de remate y utilidades de dibujo.
//
// Guion común: 0-0,8 s se colocan · 0,85-2,2 viñeta con la cara · actuación propia
// hasta `hitAt` (golpe definitivo) · `winAt` pose de victoria y rótulo final · fin.
// Es solo espectáculo: el combate ya está decidido cuando empieza.
//
// Una escena hereda de Scene y define:
//   static timing  { hitAt, winAt }
//   static shout / title            frase de la viñeta y rótulo final
//   static colors [antes, después]  color de los rayos del fondo
//   act(t, dt)                      lo que pasa (disparos, golpes, poses...)
//   camera(t)                       opcional: { x, zoom }
//   drawBack / drawFront (ctx)      en coordenadas del mundo
//   drawSky / drawScreen (ctx, view) en pantalla, detrás / delante de todo
import { FONT, OUTLINE, STAGE, clamp, lerp, rand } from '../../config.js';
import { Fighter } from '../../characters/fighter.js';
import { drawFighter, drawFighterTinted, drawShadow } from '../../characters/fighterRenderer.js';
import { drawHead } from '../../characters/heads.js';
import { sfx } from '../../engine/audio.js';

export { clamp, lerp, rand, sfx, OUTLINE };

export const CONFETTI = ['#ff3d5a', '#ffd23f', '#7df9ff', '#2fbf71', '#ffffff'];
export const ACT = 2.2; // cuando acaba la viñeta y empieza la actuación

export const ease = (k) => k * k * (3 - 2 * k);
/** Avance de 0 a 1 entre `from` y `to`. */
export const prog = (t, from, to) => clamp((t - from) / (to - from), 0, 1);
/** Como prog, pero suavizado. */
export const ramp = (t, from, to) => ease(prog(t, from, to));
export const backOut = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
export const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function text(ctx, str, x, y, size, color, rot = 0, maxW = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.font = `${size}px ${FONT}`;
  if (maxW) {
    const w = ctx.measureText(str)?.width || 0;
    if (w > maxW) ctx.scale(maxW / w, maxW / w);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.2;
  ctx.strokeStyle = OUTLINE;
  ctx.strokeText(str, 0, 0);
  ctx.fillStyle = color;
  ctx.fillText(str, 0, 0);
  ctx.restore();
}

/** Rellena (y contornea) el camino que dibuje `path`. */
export function shape(ctx, fill, path, line = 3) {
  ctx.beginPath();
  path();
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) {
    ctx.lineWidth = line;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
  }
}

export const circle = (ctx, fill, x, y, r, line = 3) => shape(ctx, fill, () => ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2), line);
export const rect = (ctx, fill, x, y, w, h, r = 0, line = 3) => shape(ctx, fill, () => ctx.roundRect(x, y, w, h, r), line);
export const oval = (ctx, fill, x, y, rx, ry, rot = 0, line = 3) =>
  shape(ctx, fill, () => ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, Math.PI * 2), line);
export const poly = (ctx, fill, pts, line = 3) =>
  shape(ctx, fill, () => {
    pts.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
  }, line);

export function star(ctx, x, y, outer, inner, points, fill, rot = 0, line = 3) {
  shape(ctx, fill, () => {
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 ? inner : outer;
      const a = (i / (points * 2)) * Math.PI * 2 + rot;
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
  }, line);
}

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

const headTop = (cfg) => -(88 + ((cfg.body.legs || 1) - 1) * 21) * (cfg.body.scale || 1);

export class Scene {
  static timing = { hitAt: 5.6, winAt: 6.8 };
  static shout = '';
  static title = '¡K.O.!';
  static colors = ['#a8341f', '#1c3f8f'];
  static spread = [175, 150]; // distancia al centro del ganador y del rival

  constructor(match, side) {
    this.match = match;
    this.fx = match.fx;
    this.w = match.fighters[side];
    this.l = match.fighters[1 - side];
    Object.assign(this, this.constructor.timing);
    this.end = this.winAt + 1.5;
    this.t = 0;
    this.freeze = 0;
    this.cues = new Set();
    this.wobble = 0; // temblor del rival tras cada golpe
    this.crack = null;
    this.extras = []; // figurantes (amigos, dobles...)
    this.holding = null; // pose forzada del ganador
    this.mode = 'dazed'; // dazed | hurt | air | burpee | ko
    /** Cómo se pinta el rival: desplazado, girado, deformado, teñido u oculto. */
    this.fate = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, alpha: 1, tint: null };

    const { w, l } = this;
    const [sw, sl] = this.constructor.spread;
    this.dir = l.x >= w.x ? 1 : -1;
    this.mid = clamp((w.x + l.x) / 2, STAGE.left + 220, STAGE.right - 220);
    this.from = { w: w.x, l: l.x };
    this.to = { w: this.mid - this.dir * sw, l: this.mid + this.dir * sl };
    this.cam = { x: match.camera.x, y: match.camera.y, zoom: match.camera.zoom };

    w.endAction();
    w.facing = this.dir;
    l.facing = -this.dir;
    l.paleT = l.burpeeT = 0;
    for (const f of match.fighters) {
      f.y = 0;
      f.vx = f.vy = 0;
      f.onGround = true;
    }
    match.entities = [];
    match.fx.texts = [];
    match.fx.flash('#fff', 0.9);
    sfx.special();
  }

  /** Altura del centro de la cabeza (negativa). */
  headY(f = this.l) {
    return headTop(f.cfg);
  }

  /** true la primera vez que el reloj pasa por `at`. */
  cue(name, at) {
    if (this.t < at || this.cues.has(name)) return false;
    this.cues.add(name);
    return true;
  }

  /** true cada `every` segundos dentro de [from, to]; devuelve el número de vez. */
  each(name, from, to, every, fn) {
    for (let i = 0, at = from; at <= to + 1e-6; i++, at = from + i * every) {
      if (this.cue(`${name}${i}`, at)) fn(i);
    }
  }

  /** Golpe al rival: estallido, palabra, destello, congelación y temblor. */
  bonk({ x = this.l.x, y = this.headY() + 20, color = '#ffd23f', word = '', power = 2, freeze = 0.07, sound = true } = {}) {
    this.fx.impact(x, y, power, color);
    if (word) this.fx.text(x + rand(-50, 50), y - 75, word, color, 46);
    this.fx.flash('#fff', 0.3);
    this.l.flashT = 0.1;
    this.wobble = 1;
    this.freeze = Math.max(this.freeze, freeze);
    this.match.camera.shake(11);
    if (sound) sfx.hit(3);
  }

  /** El golpe definitivo. */
  blast({ x = this.l.x, y = this.headY(), color = '#ff9f45', debris = CONFETTI, crack = true, freeze = 0.5 } = {}) {
    this.fx.impact(x, y, 3, color);
    this.fx.ring(x, y, '#fff', 260, 0.5);
    for (const c of debris) this.fx.debris(x, Math.min(y, -4), 13, c, 880);
    this.fx.flash('#fff', 1);
    this.freeze = freeze;
    if (crack) this.crack = { lines: makeCrack(), x: 0.5 + this.dir * 0.12 };
    this.wobble = 0;
    this.match.camera.shake(30);
    sfx.boom();
    if (crack) sfx.glass();
  }

  /** Fuerza una pose en el ganador, con objeto en la mano o transformación. */
  hold(pose, { prop, form, s = {} } = {}) {
    if (this.t >= this.winAt) return; // ya está celebrando
    const a = this.holding;
    if (a && a.name === pose && a.prop === prop) {
      Object.assign(a.s, s, form ? { form } : {});
      return;
    }
    const keep = form || this.w.action?.s?.form;
    const holding = { name: pose, prop, s: { ...s, form: keep }, t0: a?.prop === prop && a ? a.t0 : this.t };
    this.holding = holding;
    this.w.action = {
      kind: 'special', sp: this.w.cfg.special, t: 0, s: holding.s,
      handler: { prop, pose: () => holding.name },
    };
    this.w.state = 'idle';
  }

  release() {
    this.holding = null;
    this.w.endAction();
  }

  /** Figurante: un muñeco sin control. `mod` cambia el aspecto respecto a `base`. */
  extra({ base = this.w.cfg, mod = {}, x = 0, y = 0, facing = 1, anim = 'idle', expr = 'attack' } = {}) {
    const cfg = {
      ...base,
      head: { ...base.head, size: mod.size || base.head.size, art: { ...base.head.art, ...mod.art } },
      body: { ...base.body, ...mod.body },
    };
    const f = new Fighter(cfg, this.w.side);
    Object.assign(f, { x, y, facing, anim, expr, hidden: false, scale: 1, rot: 0 });
    f.onGround = y >= 0;
    f.animT = this.extras.length * 0.7;
    f.walkPhase = this.extras.length * 1.7;
    f.animName = () => f.anim;
    f.expression = () => f.expr;
    this.extras.push(f);
    return f;
  }

  drawExtra(ctx, f) {
    if (f.hidden) return;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rot);
    ctx.scale(f.scale, f.scale);
    ctx.translate(-f.x, -f.y);
    drawFighter(ctx, f);
    ctx.restore();
  }

  update(dt) {
    const { match, w, l, fx } = this;
    if (this.freeze > 0) {
      // fotograma congelado: solo tiembla la cámara
      this.freeze -= dt;
      match.camera.shakeStep(dt);
      fx.update(dt * 0.15);
      return false;
    }
    const slow = this.slowmo?.(this.t) ?? 1;
    const sdt = dt * slow;
    this.t += sdt;
    const t = this.t;
    this.wobble = Math.max(0, this.wobble - sdt * 3.5);

    if (t <= 0.8 + dt) {
      const k = ramp(t, 0, 0.8);
      w.x = lerp(this.from.w, this.to.w, k);
      l.x = lerp(this.from.l, this.to.l, k);
    }

    if (this.cue('call', 0.95)) sfx.whistle();
    if (this.cue('win', this.winAt)) {
      this.release();
      w.y = 0;
      w.onGround = true;
      w.state = 'win';
      sfx.win();
    }
    if (t >= ACT - 0.1) this.act(t, sdt);
    if (t > this.winAt && t < this.end && Math.random() < 0.5) {
      fx.debris(w.x + rand(-130, 130), rand(-290, -220), 2, pick(CONFETTI), 120);
    }

    this.poseLoser(sdt);
    if (this.holding) w.action.t = t - this.holding.t0;
    for (const f of [w, l, ...this.extras]) {
      f.animT += sdt;
      f.flashT = Math.max(0, f.flashT - sdt);
      f.animate(sdt);
    }
    this.moveCamera(dt);
    fx.update(sdt);
    match.camera.shakeStep(dt);
    return t >= this.end;
  }

  poseLoser(dt) {
    const l = this.l;
    let mode = this.mode;
    if (this.wobble > 0.3 && mode === 'dazed') mode = 'hurt';
    l.state = { dazed: 'dazed', hurt: 'hurt', air: 'hurt', burpee: 'idle', ko: 'ko' }[mode];
    l.onGround = mode !== 'air';
    l.burpeeT = mode === 'burpee' ? 1 : 0;
    l.dizzyT = this.t < ACT + 0.8 && mode === 'dazed' ? 1 : 0;
  }

  moveCamera(dt) {
    let target = { x: this.mid, zoom: 1.2 };
    if (this.t < ACT - 0.1) target = { x: this.w.x, zoom: 1.75 };
    else if (this.t >= this.winAt) target = { x: this.w.x - this.dir * 25, zoom: 1.5 };
    else Object.assign(target, this.camera?.(this.t));
    const k = Math.min(1, dt * 5);
    const c = this.cam;
    c.x += (target.x - c.x) * k;
    c.zoom += (target.zoom - c.zoom) * k;
    c.y += (0 - c.y) * k;
    Object.assign(this.match.camera, c);
  }

  // ------------------------------------------------------------ dibujo
  draw(ctx, view) {
    const { match, w } = this;
    const cam = match.camera;
    match.stage.drawBackground(ctx, view, cam, match.elapsed + this.t);
    ctx.save();
    cam.apply(ctx, view);
    match.stage.drawFloor(ctx, view, cam);
    ctx.restore();
    this.drawRays(ctx, view);
    this.drawSky?.(ctx, view);

    ctx.save();
    cam.apply(ctx, view);
    this.drawBack?.(ctx);
    for (const f of this.extras) if (f.behind) this.drawExtra(ctx, f);
    if (!this.hideWinner) {
      drawShadow(ctx, w);
      drawFighter(ctx, w);
    }
    this.drawLoser(ctx);
    for (const f of this.extras) if (!f.behind) this.drawExtra(ctx, f);
    this.drawFront?.(ctx);
    this.fx.draw(ctx);
    ctx.restore();

    this.fx.drawScreen(ctx, view);
    this.drawScreen?.(ctx, view);
    this.drawCloseUp(ctx, view);
    this.drawCrack(ctx, view);
    this.drawBars(ctx, view);
  }

  drawRays(ctx, view) {
    const [a, b] = this.constructor.colors;
    const cx = view.w / 2;
    const cy = view.h * 0.55;
    const R = Math.hypot(view.w, view.h);
    ctx.save();
    ctx.globalAlpha = ramp(this.t, 0, 0.35) * 0.92 * (1 - ramp(this.t, this.end - 0.6, this.end) * 0.35);
    ctx.fillStyle = '#1d0c38';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.fillStyle = this.t >= this.hitAt && this.t < this.winAt ? b : a;
    for (let i = 0; i < 14; i++) {
      const a0 = (i / 14) * Math.PI * 2 + this.t * 0.35;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R, a0, a0 + Math.PI / 14);
      ctx.fill();
    }
    ctx.restore();
  }

  drawLoser(ctx) {
    const { l, fate, wobble, dir } = this;
    if (fate.alpha <= 0) return;
    if (!fate.dy && !fate.rot) drawShadow(ctx, l);
    // cada golpe lo aplasta y lo hace temblar
    const sq = Math.sin(wobble * 14) * wobble * 0.3;
    const center = this.headY() * 0.7;
    ctx.save();
    ctx.globalAlpha = fate.alpha;
    ctx.translate(l.x + fate.dx + dir * wobble * 20, l.y + fate.dy);
    ctx.translate(0, center);
    ctx.rotate(fate.rot);
    ctx.translate(0, -center);
    ctx.scale(fate.sx * (1 + sq), fate.sy * (1 - sq));
    ctx.translate(-l.x, -l.y);
    if (fate.tint) drawFighterTinted(ctx, l, fate.tint);
    else drawFighter(ctx, l);
    ctx.restore();
  }

  /** Manda al rival volando al cielo desde `from`, hasta quedar en un destello. */
  launch(from, { dur = 1.15, dx = 80, top = -262 } = {}) {
    const k = prog(this.t, from, from + dur);
    if (this.t < from) return;
    this.mode = 'air';
    const s = lerp(1.15, 0.08, k);
    Object.assign(this.fate, {
      dx: this.dir * k * dx, rot: this.dir * k * Math.PI * 7, sx: s, sy: s,
      // se escala desde los pies, así que se compensa para que el centro siga la trayectoria
      dy: lerp(0, top - this.headY() * 0.7 * 0.1, 1 - (1 - k) ** 2),
      alpha: k < 1 ? 1 : 0,
    });
    if (k >= 1) this.twinkle = { x: this.l.x + this.dir * dx, y: top, at: from + dur };
  }

  drawCloseUp(ctx, view) {
    const t = this.t;
    if (t < 0.85 || t > ACT) return;
    const off = (1 - ramp(t, 0.85, 1.1)) * -view.w + ramp(t, ACT - 0.2, ACT) * view.w;
    const { cfg } = this.w;
    ctx.save();
    ctx.translate(off, 0);
    shape(ctx, cfg.color, () => {
      ctx.moveTo(-20, view.h * 0.2);
      ctx.lineTo(view.w + 20, view.h * 0.12);
      ctx.lineTo(view.w + 20, view.h * 0.78);
      ctx.lineTo(-20, view.h * 0.86);
      ctx.closePath();
    }, 9);
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 5;
    for (let i = 0; i < 22; i++) {
      const y = view.h * (0.1 + ((i * 0.137) % 0.8));
      const x = view.w - ((t * 2400 + i * 370) % (view.w + 500));
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 120 + (i % 4) * 60, y);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(view.w * 0.27 + (t - 0.85) * 28, view.h * 0.55);
    drawHead(ctx, cfg, 170 + (t - 0.85) * 18, 'attack', t, 1);
    ctx.restore();
    ctx.restore();
    text(ctx, this.constructor.shout, view.w * 0.69, view.h * 0.4, Math.min(80, view.w * 0.075), '#ffffff', -0.08, view.w * 0.52);
    text(ctx, cfg.finisher.name.toUpperCase(), view.w * 0.69, view.h * 0.57, Math.min(42, view.w * 0.04), '#ffd23f', -0.08, view.w * 0.48);
    ctx.restore();
  }

  drawCrack(ctx, view) {
    if (!this.crack) return;
    const a = 1 - ramp(this.t, this.winAt - 0.45, this.winAt);
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(view.w * this.crack.x, view.h * 0.45);
    ctx.lineCap = 'round';
    for (const [width, color] of [[7, 'rgba(10,4,30,0.7)'], [2.5, '#ffffff']]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      for (const line of this.crack.lines) {
        ctx.beginPath();
        for (const [x, y] of line) ctx.lineTo(x * view.h, y * view.h);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** Destello del que sale volando, bandas de cine y rótulo final. */
  drawBars(ctx, view) {
    const t = this.t;
    if (this.twinkle) {
      const k = prog(t, this.twinkle.at, this.twinkle.at + 0.7);
      if (k < 1) {
        const r = Math.sin(k * Math.PI) * 38;
        ctx.save();
        this.match.camera.apply(ctx, view);
        star(ctx, this.twinkle.x, this.twinkle.y, r, r * 0.18, 4, '#ffffff', k * 2);
        ctx.restore();
      }
    }
    const h = view.h * 0.11 * ramp(t, 0, 0.4);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, view.w, h);
    ctx.fillRect(0, view.h - h, view.w, h);
    // el rótulo se va antes de que salga la pantalla de resultado, que ocupa su sitio
    const from = this.winAt + 0.2;
    if (t >= from && t < this.end) {
      const k = backOut(prog(t, from, from + 0.35));
      ctx.save();
      ctx.translate(view.w / 2, view.h * 0.2);
      ctx.scale(k, k);
      ctx.globalAlpha = 1 - ramp(t, this.end - 0.25, this.end);
      text(ctx, this.constructor.title, 0, 0, 100, '#ffd23f', -0.06, view.w * 0.85);
      ctx.restore();
    }
  }
}

/** Devuelve la función que Match usa para crear la escena. */
export const scene = (Class) => (match, side) => new Class(match, side);
