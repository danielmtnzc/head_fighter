// Base de todas las escenas de remate y utilidades de dibujo.
//
// Aquí solo hay infraestructura: reloj (con congelación y cámara lenta), colocación inicial,
// marionetas (pose forzada del ganador, aspecto del rival, figurantes), cámara y el orden
// de las capas de dibujo. Cada escena pone su propio escenario, presentación, actuación,
// desenlace, pose final y cartel. Es solo espectáculo: el combate ya está decidido.
//
// Una escena hereda de Scene y define:
//   static timing { hitAt, winAt }   golpe definitivo y celebración; acaba `outro` s después
//   act(t, dt)                       se llama en cada paso desde t = 0
//   camera(t)                        opcional: { x, zoom } (null = cámara por defecto)
//   slowmo(t)                        opcional: factor de velocidad del reloj
//   onWin()                          al llegar a winAt (por defecto: pose de victoria)
// y cualquiera de estas capas (todas opcionales):
//   drawBackdrop(ctx, view)          fondo de pantalla completa (por defecto, el escenario)
//   drawBack / drawFront (ctx)       en coordenadas del mundo, detrás / delante de los luchadores
//   drawScreen(ctx, view)            en pantalla, encima del mundo
//   drawIntro(ctx, view)             presentación (la escena decide cuándo se ve)
//   drawTitle(ctx, view, pop, alpha) cartel final; tiene que haberse ido al acabar
//   drawFrame(ctx, view)             marco o bandas de cine (static bars = false lo quita)
import { FONT, OUTLINE, STAGE, clamp, lerp, rand } from '../../config.js';
import { Fighter } from '../../characters/fighter.js';
import { drawFighter, drawFighterTinted, drawShadow } from '../../characters/fighterRenderer.js';
import { drawHead } from '../../characters/heads.js';
import { sfx } from '../../engine/audio.js';
import { tr } from '../../i18n/index.js';

export { clamp, lerp, rand, sfx, OUTLINE, FONT, drawFighter, drawFighterTinted, drawHead };

export const CONFETTI = ['#ff3d5a', '#ffd23f', '#7df9ff', '#2fbf71', '#ffffff'];
export const ACT = 2.2; // hasta aquí, presentación; después, actuación

export const ease = (k) => k * k * (3 - 2 * k);
/** Avance de 0 a 1 entre `from` y `to`. */
export const prog = (t, from, to) => clamp((t - from) / (to - from), 0, 1);
/** Como prog, pero suavizado. */
export const ramp = (t, from, to) => ease(prog(t, from, to));
export const backOut = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
/** Entra entre a y a+inn, se mantiene y sale entre b-out y b: 0..1. */
export const window01 = (t, a, b, inn = 0.2, out = 0.2) => (t < a || t > b ? 0 : Math.min(ramp(t, a, a + inn), 1 - ramp(t, b - out, b)));

export function text(ctx, str, x, y, size, color, rot = 0, maxW = 0, font = FONT) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.font = `${size}px ${font}`;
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

/** Texto sin contorno (letreros, pantallas, tiza...). `align` = left | center | right. */
export function label(ctx, str, x, y, size, color, { font = FONT, align = 'center', maxW = 0, rot = 0 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.font = `${size}px ${font}`;
  if (maxW) {
    const w = ctx.measureText(str)?.width || 0;
    if (w > maxW) ctx.scale(maxW / w, 1);
  }
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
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

/** Cara de un personaje en pantalla (presentaciones). */
export function face(ctx, cfg, x, y, r, expr = 'attack', t = 0, facing = 1) {
  ctx.save();
  ctx.translate(x, y);
  drawHead(ctx, cfg, r, expr, t, facing);
  ctx.restore();
}

const headTop = (cfg) => -(88 + ((cfg.body.legs || 1) - 1) * 21) * (cfg.body.scale || 1);

export class Scene {
  static timing = { hitAt: 5.6, winAt: 6.8 };
  static outro = 1.5; // lo que dura la celebración
  static spread = [175, 150]; // distancia al centro del ganador y del rival
  static bars = true;

  constructor(match, side) {
    this.match = match;
    this.fx = match.fx;
    this.w = match.fighters[side];
    this.l = match.fighters[1 - side];
    Object.assign(this, this.constructor.timing);
    this.end = this.winAt + this.constructor.outro;
    this.t = 0;
    this.freeze = 0;
    this.cues = new Set();
    this.wobble = 0; // temblor del rival tras cada golpe
    this.extras = []; // figurantes (amigos, dobles...)
    this.holding = null; // pose forzada del ganador
    this.tilt = 0; // giro de toda la imagen del mundo (mareos)
    this.mode = 'dazed'; // dazed | hurt | air | burpee | ko | lose | idle
    /** Cómo se pinta el rival: desplazado, girado, deformado, teñido, recortado u oculto. */
    this.fate = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, alpha: 1, tint: null, clip: false };
    this.cache = {};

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
    w.kneeOutT = l.kneeOutT = 0;
    w.legStretchT = l.legStretchT = 0;
    w.ridingT = l.ridingT = 0;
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

  /** Radio de la cabeza dibujada. */
  headR(f = this.l) {
    return 40 * (f.cfg.head.size || 1) * (f.cfg.body.scale || 1);
  }

  /** true la primera vez que el reloj pasa por `at`. */
  cue(name, at) {
    if (this.t < at || this.cues.has(name)) return false;
    this.cues.add(name);
    return true;
  }

  /** Llama a fn cada `every` segundos dentro de [from, to], con el número de vez. */
  each(name, from, to, every, fn) {
    for (let i = 0, at = from; at <= to + 1e-6; i++, at = from + i * every) {
      if (this.cue(`${name}${i}`, at)) fn(i);
    }
  }

  /** Golpe al rival: estallido, palabra, destello, congelación y temblor. */
  bonk({ x = this.l.x, y = this.headY() + 20, color = '#ffd23f', word = '', power = 2, freeze = 0.07, sound = true, flash = 0.3 } = {}) {
    if (power) this.fx.impact(x, y, power, color);
    if (word) this.fx.text(x + rand(-50, 50), y - 75, word, color, 46);
    if (flash) this.fx.flash('#fff', flash);
    this.l.flashT = 0.1;
    this.wobble = 1;
    this.freeze = Math.max(this.freeze, freeze);
    this.match.camera.shake(11);
    if (sound) sfx.hit(3);
  }

  /** Sacudida fuerte con congelación (cada escena añade su propio estallido). */
  slam({ freeze = 0.4, shake = 30, flash = '#fff', flashA = 1, sound = true } = {}) {
    this.freeze = freeze;
    this.wobble = 0;
    this.match.camera.shake(shake);
    if (flash) this.fx.flash(flash, flashA);
    if (sound) sfx.boom();
  }

  /** Fuerza una pose en el ganador, con objeto en la mano o transformación. */
  hold(pose, { prop, form, s = {} } = {}) {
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

  /** Por defecto, al llegar a winAt: suelta lo que tuviera y celebra. */
  onWin() {
    this.release();
    this.w.state = 'win';
    sfx.win();
  }

  /** Figurante: un muñeco sin control. `mod` cambia el aspecto respecto a `base`. */
  extra({ base = this.w.cfg, mod = {}, x = 0, y = 0, facing = 1, anim = 'idle', expr = 'attack' } = {}) {
    const cfg = {
      ...base,
      head: { ...base.head, size: mod.size || base.head.size, art: { ...base.head.art, ...mod.art } },
      body: { ...base.body, ...mod.body },
    };
    const f = new Fighter(cfg, this.w.side);
    Object.assign(f, { x, y, facing, anim, expr, hidden: false, scale: 1, rot: 0, alpha: 1 });
    f.onGround = y >= 0;
    f.animT = this.extras.length * 0.7;
    f.walkPhase = this.extras.length * 1.7;
    f.animName = () => f.anim;
    f.expression = () => f.expr;
    this.extras.push(f);
    return f;
  }

  drawExtra(ctx, f) {
    if (f.hidden || f.alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = f.alpha;
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rot);
    ctx.scale(f.scale, f.scale);
    ctx.translate(-f.x, -f.y);
    drawFighter(ctx, f);
    ctx.restore();
  }

  /** Confeti alrededor de x (llamar en cada paso mientras se quiera). */
  confetti(x = this.w.x, colors = CONFETTI, rate = 0.5) {
    if (Math.random() < rate) this.fx.debris(x + rand(-130, 130), rand(-290, -220), 2, pick(colors), 120);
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
    if (this.cue('win', this.winAt)) {
      w.y = 0;
      w.onGround = true;
      this.onWin();
    }
    this.act(t, sdt);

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

  act() {}

  poseLoser() {
    const l = this.l;
    let mode = this.mode;
    if (this.wobble > 0.3 && mode === 'dazed') mode = 'hurt';
    l.state = { dazed: 'dazed', hurt: 'hurt', air: 'hurt', burpee: 'idle', ko: 'ko', lose: 'lose', idle: 'idle' }[mode];
    l.onGround = mode !== 'air';
    l.burpeeT = mode === 'burpee' ? 1 : 0;
    l.dizzyT = this.t < ACT + 0.8 && mode === 'dazed' ? 1 : 0;
  }

  moveCamera(dt) {
    const t = this.t;
    let target = this.camera?.(t);
    if (!target) {
      if (t < ACT - 0.1) target = { x: this.w.x, zoom: 1.75 };
      else if (t >= this.winAt) target = { x: this.w.x - this.dir * 25, zoom: 1.5 };
      else target = { x: this.mid, zoom: 1.2 };
    }
    const k = target.snap ? 1 : Math.min(1, dt * (target.speed || 5));
    const c = this.cam;
    c.x += (target.x - c.x) * k;
    c.zoom += (target.zoom - c.zoom) * k;
    c.y += ((target.y || 0) - c.y) * k;
    Object.assign(this.match.camera, c);
  }

  // ------------------------------------------------------------ dibujo
  draw(ctx, view) {
    const cam = this.match.camera;
    this.drawBackdrop(ctx, view);
    ctx.save();
    if (this.tilt) {
      ctx.translate(view.w / 2, view.groundY);
      ctx.rotate(this.tilt);
      ctx.translate(-view.w / 2, -view.groundY);
    }
    cam.apply(ctx, view);
    this.drawWorld(ctx);
    ctx.restore();
    this.fx.drawScreen(ctx, view);
    this.drawScreen?.(ctx, view);
    this.drawFrame(ctx, view);
    this.drawIntro?.(ctx, view);
    // el cartel se va antes de que salga la pantalla de resultado, que ocupa su sitio
    const from = this.winAt + 0.2;
    if (this.t >= from && this.t < this.end) {
      const pop = backOut(prog(this.t, from, from + 0.35));
      const alpha = 1 - ramp(this.t, this.end - 0.3, this.end - 0.02);
      ctx.save();
      ctx.globalAlpha = alpha;
      this.drawTitle(ctx, view, pop, alpha);
      ctx.restore();
    }
  }

  /** El escenario normal del combate. */
  drawStage(ctx, view) {
    const { match } = this;
    const cam = match.camera;
    match.stage.drawBackground(ctx, view, cam, match.elapsed + this.t);
    ctx.save();
    cam.apply(ctx, view);
    match.stage.drawFloor(ctx, view, cam);
    ctx.restore();
  }

  drawBackdrop(ctx, view) {
    this.drawStage(ctx, view);
  }

  /**
   * Capa con paralaje, en espacio de pantalla con el origen a ras de suelo.
   * p = 0: fija a la pantalla (centrada en el punto medio de la escena); p = 1: pegada al mundo.
   */
  layer(ctx, view, p, fn) {
    const cam = this.match.camera;
    const z = 1 + (cam.zoom - 1) * p;
    ctx.save();
    ctx.translate(view.w / 2 - (cam.x - this.mid) * p * z + cam.sx * p, view.groundY - cam.y * z * p + cam.sy * p);
    ctx.scale(z, z);
    fn(z);
    ctx.restore();
  }

  /** Altura en pantalla del suelo. */
  groundY(view) {
    const cam = this.match.camera;
    return view.groundY + cam.sy - cam.y * cam.zoom;
  }

  /** Guarda lo que devuelva fn (gradientes, lienzos) mientras no cambie el tamaño de la vista. */
  cached(key, view, fn) {
    const id = `${view.w}x${view.h}x${view.groundY}`;
    const c = this.cache[key];
    if (c && c.id === id) return c.v;
    const v = fn();
    this.cache[key] = { id, v };
    return v;
  }

  drawWorld(ctx) {
    const { w } = this;
    this.drawBack?.(ctx);
    for (const f of this.extras) if (f.behind) this.drawExtra(ctx, f);
    if (!this.hideWinner) {
      drawShadow(ctx, w);
      drawFighter(ctx, w);
    }
    if (!this.hideLoser) this.drawLoser(ctx);
    for (const f of this.extras) if (!f.behind) this.drawExtra(ctx, f);
    this.drawFront?.(ctx);
    this.fx.draw(ctx);
  }

  drawLoser(ctx, fate = this.fate) {
    const { l, wobble, dir } = this;
    if (fate.alpha <= 0) return;
    if (!fate.dy && !fate.rot && !fate.clip) drawShadow(ctx, l);
    // cada golpe lo aplasta y lo hace temblar
    const sq = Math.sin(wobble * 14) * wobble * 0.3;
    const center = this.headY() * 0.7;
    ctx.save();
    if (fate.clip) {
      // enterrado: solo se ve lo que queda por encima del suelo
      ctx.beginPath();
      ctx.rect(l.x - 400, -2000, 800, 2000);
      ctx.clip();
    }
    ctx.globalAlpha *= fate.alpha;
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

  /** Bandas de cine. */
  drawFrame(ctx, view) {
    if (!this.constructor.bars) return;
    const h = view.h * 0.11 * ramp(this.t, 0, 0.4);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, view.w, h);
    ctx.fillRect(0, view.h - h, view.w, h);
  }

  drawTitle(ctx, view, pop) {
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.2);
    ctx.scale(pop, pop);
    text(ctx, tr('remate.scene.ko'), 0, 0, 100, '#ffd23f', -0.06, view.w * 0.85);
    ctx.restore();
  }
}

/** Devuelve la función que Match usa para crear la escena. */
export const scene = (Class) => (match, side) => new Class(match, side);
