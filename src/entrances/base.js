// Base de las presentaciones de entrada y utilidades comunes.
//
// Una entrada es solo espectáculo: no toca el combate. Mueve una marioneta propia (Puppet, copia
// del luchador) y dibuja su escenografía, sus efectos y su rótulo (nombre, frase y grupos).
// Dura SEG segundos y al acabar la marioneta tiene que estar en su sitio, de pie y sin objetos,
// y su escenografía y su rótulo, ya desaparecidos.
//
// Una entrada hereda de Entrance y define:
//   static fonts                 tipografías que usa (claves de FAMILIES; se precargan)
//   begin()                      al empezar su turno (por defecto: la marioneta, oculta)
//   act(t, dt)                   en cada fotograma, con t de 0 a SEG
//   camera(t)                    opcional: { x, zoom, y, speed } (null = encuadre por defecto)
// y cualquiera de estas capas (todas opcionales):
//   drawBackdrop(ctx, view)      en pantalla, entre el escenario y el mundo
//   drawBack / drawFront (ctx)   en el mundo, detrás / delante de la marioneta
//   drawPuppet(ctx)              cómo se pinta su marioneta (por defecto, normal)
//   drawOverlay(ctx, view)       en pantalla, encima del mundo
//   drawCard(ctx, view)          el rótulo
// Mira hacia el centro con `dir` (1 = el de la izquierda) y está en `home` (x del luchador).
import { Fighter } from '../characters/fighter.js';
import { makePose, lerpPose } from '../characters/poses.js';
import { drawFighter, drawFighterTinted, drawShadow } from '../characters/fighterRenderer.js';
import { groupsOf } from '../characters/groups.js';
import { FONT, OUTLINE, clamp, lerp, rand } from '../config.js';
import { tone, noise, sfx } from '../engine/audio.js';
import {
  text, label, shape, circle, rect, oval, poly, star, face, ease, prog, ramp, backOut, window01, pick,
} from '../combat/finishers/scene.js';

export { text, label, shape, circle, rect, oval, poly, star, face, ease, prog, ramp, backOut, window01, pick };
export { FONT, OUTLINE, clamp, lerp, rand, tone, noise, sfx, drawFighter, drawFighterTinted, drawShadow };

export const SEG = 1.7; // lo que dura la entrada de cada luchador

// ------------------------------------------------------------ tipografías
// [peso, familias]. Las de Google Fonts se piden en index.html; si no cargan, se usa la siguiente.
const FAMILIES = {
  bangers: ['', FONT],
  faster: ['', "'Faster One', 'Arial Black', sans-serif"],
  audiowide: ['', "'Audiowide', 'Arial Black', sans-serif"],
  rye: ['', "'Rye', Georgia, serif"],
  stencil: ['', "'Black Ops One', Impact, sans-serif"],
  pixel: ['', "'Press Start 2P', 'Courier New', monospace"],
  circus: ['', "'Sancreek', Georgia, serif"],
  neon: ['', "'Monoton', Impact, sans-serif"],
  righteous: ['', "'Righteous', 'Arial Black', sans-serif"],
  bungee: ['', "'Bungee', Impact, sans-serif"],
  bebas: ['', "'Bebas Neue', Impact, 'Arial Narrow', sans-serif"],
  dot: ['', "'VT323', 'Courier New', monospace"],
  oswald: ['600 ', "'Oswald', 'Arial Narrow', Arial, sans-serif"],
  lobster: ['', "'Lobster', Georgia, cursive"],
  fatface: ['', "'Abril Fatface', Georgia, serif"],
  marker: ['', "'Permanent Marker', 'Comic Sans MS', cursive"],
  cinzel: ['700 ', "'Cinzel Decorative', Georgia, serif"],
  orbitron: ['900 ', "'Orbitron', 'Arial Black', sans-serif"],
  system: ['600 ', "-apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"],
  systemBold: ['800 ', "-apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"],
};

/** Fuente de canvas completa: font('rye', 40). */
export const font = (key, size) => {
  const [w, fam] = FAMILIES[key] || FAMILIES.bangers;
  return `${w}${size}px ${fam}`;
};

const asked = new Set();
/** Pide al navegador las tipografías (para que estén cargadas cuando salga el rótulo). */
export function loadFonts(keys) {
  if (!globalThis.document?.fonts?.load) return;
  for (const k of keys) {
    if (asked.has(k) || !FAMILIES[k] || k.startsWith('system') || k === 'bangers') continue;
    asked.add(k);
    document.fonts.load(font(k, 40), 'AÑá¡?').catch(() => {});
  }
}

/**
 * Texto con cualquier tipografía. `stroke` = color del contorno (null = sin él), `line` su grosor,
 * `maxW` encoge el texto si no cabe, `spacing` = espacio entre letras.
 */
export function write(ctx, str, x, y, {
  font: key = 'bangers', size = 40, color = '#fff', stroke = null, line = 0, align = 'center',
  baseline = 'middle', maxW = 0, rot = 0, spacing = 0, skew = 0,
} = {}) {
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  if (skew) ctx.transform(1, 0, skew, 1, 0, 0);
  ctx.font = font(key, size);
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  if (maxW) {
    const w = ctx.measureText(str)?.width || 0;
    if (w > maxW) ctx.scale(maxW / w, maxW / w);
  }
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  if (stroke) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = line || size * 0.18;
    ctx.strokeStyle = stroke;
    ctx.strokeText(str, 0, 0);
  }
  if (color) {
    ctx.fillStyle = color;
    ctx.fillText(str, 0, 0);
  }
  ctx.restore();
}

/** Ancho de un texto con esa tipografía. */
export function measure(ctx, str, key, size, spacing = 0) {
  ctx.save();
  ctx.font = font(key, size);
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  const w = ctx.measureText(str)?.width || 0;
  ctx.restore();
  return w;
}

/**
 * Insignias de los grupos del personaje, en fila desde (x, y) (centro vertical).
 * `chip(ctx, g, x, y, w, h)` dibuja el fondo de cada una a medida; `color(g)` el del texto.
 * Devuelve el ancho total.
 */
export function badges(ctx, cfg, x, y, {
  size = 15, font: key = 'bangers', align = 'left', gap = 7, padX = 7, h = size * 1.45, upper = true,
  chip = null, color = () => OUTLINE, line = 2, radius = 4, short = false,
} = {}) {
  const groups = groupsOf(cfg);
  const names = groups.map((g) => {
    let n = short && g.id === 'quinta' ? 'LA QUINTA' : g.name;
    return upper ? n.toUpperCase() : n;
  });
  const widths = names.map((n) => measure(ctx, n, key, size) + padX * 2);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (groups.length - 1);
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  groups.forEach((g, i) => {
    const w = widths[i];
    if (chip) chip(ctx, g, cx, y - h / 2, w, h);
    else rect(ctx, g.color, cx, y - h / 2, w, h, radius, line);
    write(ctx, names[i], cx + w / 2, y + size * 0.06, { font: key, size, color: color(g) });
    cx += w + gap;
  });
  return total;
}

/** Copia del aspecto de un personaje con retoques (como los figurantes de los remates). */
export function variant(base, mod = {}) {
  return {
    ...base,
    head: { ...base.head, size: mod.size || base.head.size, art: { ...base.head.art, ...mod.art } },
    body: { ...base.body, ...mod.body },
  };
}

/** Pose a partir de la neutra: P({ lean: 0.3, af: [1, 0.5] }). */
export const P = (o) => ({ ...makePose(), ...o });

// ------------------------------------------------------------ marioneta
/** Muñeco con el aspecto de un luchador, sin física ni mandos. */
export class Puppet extends Fighter {
  constructor(cfg, side) {
    super(cfg, side);
    this.home = this.x;
    this.anim = 'rest';
    this.expr = 'idle';
    this.custom = null; // pose propia (objeto de P) en vez de una de la biblioteca
    this.rate = 16;
    this.hidden = true;
    this.alpha = 1;
    this.scale = 1;
    this.rot = 0; // giro alrededor del centro del cuerpo
    this.shadow = true;
  }

  animName() {
    return this.anim;
  }

  expression() {
    return this.expr;
  }

  /**
   * Cambia la pose: un nombre de poses.js o un objeto de P(). `prop(ctx, f, a, sp)` dibuja un objeto
   * en la mano (como los especiales); `form` cambia el aspecto; `t` fija el reloj del objeto.
   */
  set(pose, { prop = null, form = null, expr, rate, t } = {}) {
    if (typeof pose === 'string') {
      this.anim = pose;
      this.custom = null;
    } else {
      this.anim = 'custom';
      this.custom = pose;
    }
    if (rate !== undefined) this.rate = rate;
    else if (this.custom) this.rate = 18;
    if (expr) this.expr = expr;
    if (prop || form) {
      const same = this.action && this.action.handler.prop === prop;
      this.action = {
        kind: 'special', sp: this.cfg.special, t: same ? this.action.t : 0, s: { ...(same ? this.action.s : {}), form },
        handler: { prop: prop || undefined, pose: () => this.anim },
      };
      if (t !== undefined) this.action.t = t;
    } else this.action = null;
    return this;
  }

  /** De pie en su sitio, sin objetos: como empieza el combate. */
  rest(anim = 'intro') {
    Object.assign(this, { x: this.home, y: 0, vx: 0, rot: 0, scale: 1, alpha: 1, hidden: false, onGround: true, shadow: true });
    this.facing = this.side === 0 ? 1 : -1;
    this.set(anim, { expr: 'idle' });
  }

  step(dt) {
    this.animT += dt;
    this.flashT = Math.max(0, this.flashT - dt);
    if (this.action) this.action.t += dt;
    if (this.custom) lerpPose(this.pose, this.custom, Math.min(1, this.rate * dt));
    else this.animate(dt);
  }

  /** Altura (negativa) de lo alto del cuerpo, sin la cabeza. */
  get neck() {
    const b = this.cfg.body;
    return -(88 + ((b.legs || 1) - 1) * 21) * (b.scale || 1);
  }

  /** Radio de la cabeza dibujada. */
  get headR() {
    return 40 * (this.cfg.head.size || 1) * (this.cfg.body.scale || 1);
  }

  /** Altura del centro de la cabeza. */
  get headY() {
    return this.neck;
  }
}

/** Pinta una marioneta con su transparencia, escala y giro (centro del giro: la cintura). */
export function paintPuppet(ctx, p, tint = null) {
  if (p.hidden || p.alpha <= 0) return;
  if (p.shadow && p.y > -300) drawShadow(ctx, p);
  ctx.save();
  ctx.globalAlpha *= p.alpha;
  if (p.rot || p.scale !== 1) {
    const cy = p.y - 60 * (p.cfg.body.scale || 1);
    ctx.translate(p.x, cy);
    ctx.rotate(p.rot);
    ctx.scale(p.scale, p.scale);
    ctx.translate(-p.x, -cy);
  }
  if (tint) drawFighterTinted(ctx, p, tint);
  else drawFighter(ctx, p);
  ctx.restore();
}

// ------------------------------------------------------------ entrada
export class Entrance {
  static fonts = ['bangers'];

  constructor(intro, side) {
    this.intro = intro;
    this.side = side;
    this.p = intro.puppets[side];
    this.cfg = this.p.cfg;
    this.fx = intro.fx;
    this.dir = side === 0 ? 1 : -1; // hacia el centro del escenario
    this.home = this.p.home;
    this.t = 0;
    this.cues = new Set();
    this.cache = {};
  }

  begin() {}
  act() {}

  /** Encuadre por defecto: el luchador a un lado y sitio para el rótulo hacia el centro. */
  focus(zoom = 1.5, y = 0, off = 70) {
    return { x: this.home + this.dir * off, zoom, y };
  }

  /** Zona de pantalla del rótulo (hacia el centro del escenario): centro x y ancho. */
  zone(view) {
    const w = Math.min(470, view.w * 0.44);
    const x = this.dir > 0 ? view.w - 26 - w / 2 : 26 + w / 2;
    return { x, w };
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

  /** Visibilidad del rótulo: entra en `from` (pop con rebote) y se va antes de acabar el turno. */
  card(from, inn = 0.3) {
    const pop = backOut(prog(this.t, from, from + inn));
    const alpha = this.t < from ? 0 : 1 - ramp(this.t, SEG - 0.22, SEG - 0.04);
    return { pop, alpha, k: prog(this.t, from, from + inn), on: this.t >= from && alpha > 0 };
  }

  /** Guarda lo que devuelva fn (gradientes, lienzos) mientras no cambie el tamaño de la vista. */
  cached(key, view, fn) {
    const id = view ? `${view.w}x${view.h}x${view.groundY}` : '-';
    const c = this.cache[key];
    if (c && c.id === id) return c.v;
    const v = fn();
    this.cache[key] = { id, v };
    return v;
  }

  /**
   * Dibujo estático guardado en un lienzo a la resolución de la pantalla (textos con muchas
   * pasadas, por ejemplo). fn(ctx) dibuja centrado en el origen dentro de w × h; luego se pinta
   * con drawImage centrado en (x, y) del contexto actual.
   */
  sprite(ctx, key, view, x, y, w, h, fn) {
    const s = view.scale || 1;
    const cv = this.cached(`sprite:${key}`, view, () => {
      const c = scratch(w * s, h * s);
      const g = c.getContext('2d');
      g.setTransform(s, 0, 0, s, (w * s) / 2, (h * s) / 2);
      fn(g);
      return c;
    });
    ctx.drawImage(cv, x - w / 2, y - h / 2, w, h);
  }

  /** Sombra del suelo en pantalla: x del mundo → x de pantalla con la cámara actual. */
  toScreen(view, x, y = 0) {
    const c = this.intro.cam;
    return [view.w / 2 + c.sx + (x - c.x) * c.zoom, view.groundY + c.sy - c.y * c.zoom + y * c.zoom];
  }

  drawPuppet(ctx) {
    paintPuppet(ctx, this.p);
  }
}

/** Lienzo auxiliar reutilizable (p. ej. para pixelar o recortar). */
export function scratch(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/** Cuenta de 0 a n mostrando el número (relojes, marcadores). */
export const tick = (t, from, to, n) => Math.floor(prog(t, from, to) * n);
