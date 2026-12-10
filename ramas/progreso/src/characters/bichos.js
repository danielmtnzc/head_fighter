// Bichitos amarillos de Ari (especial, entrada y remate). Diseño propio: gota amarilla con
// penacho, ojos sueltos y patitas naranjas, con bata y gorro de quirófano. Solo dibujo.
import { OUTLINE } from '../config.js';
import { drawHead } from './heads.js';

export const BICHO_YELLOW = '#ffd93b';
const SIZE = 1.28; // tamaño de todos; `s` lo ajusta en cada escena
const CAP = '#2bb3a3';

function blob(ctx, fill, path, line = 2.6) {
  ctx.beginPath();
  path();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = line;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
}

/**
 * Dibuja un bichito con los pies en (x, y). `step` mueve las patas (fase de carrera),
 * `arm` = down | front | salute, `face` = personaje cuya cara lleva (el recluta).
 */
export function drawBicho(ctx, {
  x = 0, y = 0, facing = 1, s = 1, step = null, arm = 'down', rot = 0, face = null, expr = 'idle', t = 0,
} = {}) {
  const swing = step === null ? 0 : Math.sin(step);
  const hop = step === null ? 0 : Math.abs(Math.cos(step)) * 4;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * s * SIZE, s * SIZE);
  if (rot) {
    ctx.translate(0, -30);
    ctx.rotate(rot);
    ctx.translate(0, 30);
  }
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // patitas
  for (const [px, k] of [[-9, -swing], [9, swing]]) {
    blob(ctx, '#ff8a2b', () => ctx.ellipse(px + k * 9 + 2, -4 - Math.max(0, k) * 6, 9, 5, 0, 0, Math.PI * 2));
  }
  ctx.translate(0, -hop);
  const limb = (pts) => {
    for (const [w, c] of [[9, OUTLINE], [4.5, BICHO_YELLOW]]) {
      ctx.lineWidth = w;
      ctx.strokeStyle = c;
      ctx.beginPath();
      pts.forEach(([px, py]) => ctx.lineTo(px, py));
      ctx.stroke();
    }
  };
  // brazo de atrás
  if (arm === 'front') limb([[-8, -15], [32, -17]]);
  else limb([[-20, -24], [-29, -13 + swing * 4]]);
  // cuerpo en forma de gota
  const body = () => {
    ctx.moveTo(0, -56);
    ctx.bezierCurveTo(17, -54, 25, -34, 24, -22);
    ctx.bezierCurveTo(23, -8, 12, -6, 0, -6);
    ctx.bezierCurveTo(-12, -6, -23, -8, -24, -22);
    ctx.bezierCurveTo(-25, -34, -17, -54, 0, -56);
  };
  blob(ctx, BICHO_YELLOW, body);
  // bata con cruz verde
  ctx.save();
  ctx.beginPath();
  body();
  ctx.clip();
  blob(ctx, '#f6f8fb', () => ctx.rect(-30, -24, 60, 22), 2);
  ctx.fillStyle = '#2fbf71';
  ctx.fillRect(7, -19, 4, 11);
  ctx.fillRect(3.5, -15.5, 11, 4);
  ctx.restore();
  ctx.beginPath();
  body();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  if (face) {
    // el recluta conserva su cara, ya amarilla
    const head = { ...face.head, size: 1, art: { ...face.head.art, skin: BICHO_YELLOW } };
    ctx.save();
    ctx.translate(0, -52);
    drawHead(ctx, { ...face, head }, 24, expr, t, 1);
    ctx.restore();
  } else {
    // ojos y boca
    for (const [px, r] of [[1, 7.5], [16, 6.5]]) {
      blob(ctx, '#fff', () => ctx.arc(px, -37, r, 0, Math.PI * 2), 2);
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.arc(px + 2, -36, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (expr === 'attack') blob(ctx, '#4a0f1e', () => ctx.ellipse(10, -25, 5, 4.5, 0, 0, Math.PI * 2), 2);
    else {
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(9, -29, 5, 0.25 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    }
  }
  // gorro de quirófano
  const cy = face ? -71 : -49;
  blob(ctx, CAP, () => {
    ctx.moveTo(-16, cy);
    ctx.bezierCurveTo(-19, cy - 18, 14, cy - 21, 17, cy - 2);
    ctx.quadraticCurveTo(0, cy - 7, -16, cy);
  });
  // brazo de delante
  if (arm === 'front') limb([[17, -18], [34, -26]]);
  else if (arm === 'salute') limb([[17, -24], [31, -36], [21, -48]]);
  else limb([[22, -20], [30, -10 - swing * 4]]);
  ctx.restore();
}
