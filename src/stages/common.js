// Piezas que comparten los escenarios. En las capas, y = 0 es el suelo y lo de arriba es negativo.
// El dibujo no puede usar el azar del combate ni cambiar su estado: es solo imagen.
import { STAGE } from '../config.js';

/** Generador pseudoaleatorio con semilla: el decorado es siempre el mismo. */
export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Resto siempre positivo (el tiempo del fondo puede ser negativo en la presentación). */
export const mod = (n, m) => ((n % m) + m) % m;

/** Degradado vertical entre y0 e y1; stops = [[posición, color], …]. */
export function gradient(ctx, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [p, c] of stops) g.addColorStop(p, c);
  return g;
}

export function sky(ctx, view, stops) {
  ctx.fillStyle = gradient(ctx, 0, view.groundY, stops);
  ctx.fillRect(0, 0, view.w, view.h);
}

/** Capa con paralaje, en espacio de pantalla. p = 0: fija; p = 1: pegada al mundo. */
export function layer(ctx, view, cam, p, fn) {
  const z = 1 + (cam.zoom - 1) * p;
  ctx.save();
  ctx.translate(view.w / 2 - cam.x * p * z + cam.sx * p, view.groundY - cam.y * z * p + cam.sy * p);
  ctx.scale(z, z);
  fn();
  ctx.restore();
}

export function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function polygon(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

/** Público cabezón en dos filas que bota. */
export function makeCrowd(seed, colors) {
  const r = rng(seed);
  const out = [];
  for (let x = -1500; x < 1500; x += 34 + r() * 16) {
    out.push({
      x, r: 15 + r() * 8, row: r() < 0.5 ? 0 : 1, ph: r() * 6, sp: 3 + r() * 4,
      c: colors[Math.floor(r() * colors.length)],
    });
  }
  return out;
}

export function drawCrowd(ctx, crowd, t, base = -70) {
  for (const row of [1, 0]) {
    for (const c of crowd) {
      if (c.row !== row) continue;
      const y = base - row * 20 - c.r * 0.6 - Math.abs(Math.sin(t * c.sp + c.ph)) * 9;
      circle(ctx, c.x, y, c.r, c.c);
      ctx.fillRect(c.x - c.r * 0.6, y + c.r * 0.7, c.r * 1.2, 30);
    }
  }
}

/** Suelo base: degradado y borde en la línea de suelo (espacio de mundo). */
export function ground(ctx, stops, edge) {
  ctx.fillStyle = gradient(ctx, 0, 220, stops);
  ctx.fillRect(-2400, 0, 4800, 600);
  ctx.fillStyle = edge;
  ctx.fillRect(-2400, 0, 4800, 4);
}

/** Postes que marcan los límites de la arena. */
export function posts(ctx, color, glow, base = '#12052b') {
  for (const s of [-1, 1]) {
    const x = s > 0 ? STAGE.right + 8 : STAGE.left - 20;
    ctx.fillStyle = base;
    ctx.fillRect(x, -170, 12, 172);
    ctx.fillStyle = color;
    ctx.fillRect(x + 3, -164, 6, 150);
    ctx.fillStyle = glow;
    ctx.fillRect(x - 6, -170, 24, 172);
  }
}
