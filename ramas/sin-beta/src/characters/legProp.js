// La pierna arrancada de Doble V como objeto suelto (remate penalty): un
// pantalón corto, la rodillera, la media con su vuelta y la bota con tacos. Solo dibujo.
import { OUTLINE } from '../config.js';

export const LEG_LENGTH = 78;

/** Dibuja la pierna tumbada en el origen, con la cadera hacia -x y el pie hacia +x. */
export function drawLegProp(ctx, body) {
  const L = LEG_LENGTH;
  const w = 17;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const bar = (x0, x1, fill, line = 3) => {
    ctx.beginPath();
    ctx.roundRect(x0, -w / 2, x1 - x0, w, 7);
    ctx.fillStyle = fill;
    ctx.fill();
    if (line) {
      ctx.lineWidth = line;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
    }
  };
  // la media y su vuelta, el muslo con el pantalón
  bar(-4, L / 2 - 6, body.socks || body.skin);
  ctx.fillStyle = body.sockTrim || body.socks || body.skin;
  ctx.fillRect(2, -w / 2 + 1, 9, w - 2);
  bar(-L / 2, -2, body.shorts);
  // rodillera
  ctx.beginPath();
  ctx.arc(-4, 0, w * 0.68, 0, Math.PI * 2);
  ctx.fillStyle = body.kneeBrace || '#3a4256';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-4, 0, w * 0.3, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // lado de la cadera, con el corte limpio
  ctx.beginPath();
  ctx.ellipse(-L / 2, 0, 4.5, w / 2 - 1, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#f7e9d4';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-L / 2, 0, 2.4, 0, Math.PI * 2);
  ctx.fillStyle = '#c9ad85';
  ctx.fill();
  // bota con tacos
  ctx.beginPath();
  ctx.ellipse(L / 2 + 2, 2, 17, 10.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = body.shoes;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#f4f6f8';
  for (const x of [L / 2 - 4, L / 2 + 8, L / 2 + 17]) ctx.fillRect(x - 1.5, 9, 3, 5);
  ctx.beginPath();
  ctx.moveTo(L / 2 - 6, -3);
  ctx.lineTo(L / 2 + 8, -3);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.stroke();
  ctx.restore();
}
