// ESCENARIO: "La Sierra Nevada" — montañas con aurora, pinos, refugio, muñeco de nieve y nevada.
import { FONT, OUTLINE } from '../config.js';
import { rng, mod, sky, layer, circle, polygon, ground, posts } from './common.js';
import { tr } from '../i18n/index.js';

const r = rng(83);

function range(minH, maxH, step) {
  const out = [];
  for (let x = -1700; x < 1700; x += step * (0.7 + r() * 0.6)) {
    out.push({ x, h: minH + r() * (maxH - minH), w: step * (1 + r() * 0.5) });
  }
  return out;
}
const FAR = range(170, 330, 300);
const NEAR = range(100, 210, 250);
const PINES = [];
for (let x = -1600; x < 1600; x += 55 + r() * 80) PINES.push({ x, h: 80 + r() * 100 });
const FLAKES = Array.from({ length: 110 }, () => ({ x: r() * 1800, y: r() * 520, s: 1.5 + r() * 3, ph: r() * 6 }));
const SPARKS = Array.from({ length: 130 }, () => ({ x: -1500 + r() * 3000, y: 14 + r() * 160 }));

function mountains(ctx, list, color) {
  for (const m of list) {
    polygon(ctx, color, [[m.x - m.w, 4], [m.x, -m.h], [m.x + m.w, 4]]);
    // cumbre nevada: el 30 % de arriba
    const [w, y] = [m.w * 0.3, -m.h * 0.7];
    polygon(ctx, '#e8f1ff', [[m.x, -m.h], [m.x + w, y], [m.x + w * 0.4, y - 14], [m.x, y + 6], [m.x - w * 0.5, y - 12], [m.x - w, y]]);
  }
}

function pine(ctx, x, h) {
  ctx.fillStyle = '#3d2b1f';
  ctx.fillRect(x - 5, -h * 0.2, 10, h * 0.2);
  for (let i = 0; i < 3; i++) {
    const top = -h + i * h * 0.24;
    const w = h * (0.18 + i * 0.07);
    polygon(ctx, '#14453d', [[x, top], [x + w, top + h * 0.4], [x - w, top + h * 0.4]]);
    polygon(ctx, '#dcebff', [[x, top], [x + w * 0.4, top + h * 0.16], [x - w * 0.4, top + h * 0.16]]);
  }
}

function snow(ctx, view, t) {
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  for (const f of FLAKES) {
    const x = mod(f.x + Math.sin(t * 1.1 + f.ph) * 30, view.w + 20) - 10;
    const y = mod(f.y + t * (14 + f.s * 12), view.groundY + 20) - 10;
    ctx.moveTo(x + f.s, y);
    ctx.arc(x, y, f.s, 0, Math.PI * 2);
  }
  ctx.fill();
}

export default {
  id: 'nevada',
  name: tr('datos.escenario.nevada'),

  drawBackground(ctx, view, cam, t) {
    sky(ctx, view, [[0, '#071333'], [0.55, '#1d4e89'], [1, '#a9d6f5']]);

    // aurora y luna
    layer(ctx, view, cam, 0.03, () => {
      for (const [color, base, ph] of [['#52ffb8', -330, 0], ['#9d7bff', -285, 2]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 34;
        ctx.globalAlpha = 0.16;
        ctx.beginPath();
        for (let x = -900; x <= 900; x += 60) {
          const y = base + Math.sin(x / 170 + t * 0.5 + ph) * 34;
          if (x === -900) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      circle(ctx, 270, -330, 38, '#f4f9ff');
    });

    layer(ctx, view, cam, 0.12, () => mountains(ctx, FAR, '#35558c'));
    layer(ctx, view, cam, 0.26, () => mountains(ctx, NEAR, '#223c6b'));

    // pinos y refugio
    layer(ctx, view, cam, 0.52, () => {
      ctx.fillStyle = '#b9d3ee';
      ctx.fillRect(-1700, -34, 3400, 44);
      for (const p of PINES) if (Math.abs(p.x - 10) > 190) pine(ctx, p.x, p.h);
      ctx.fillStyle = '#6f4518';
      ctx.fillRect(-120, -140, 240, 140);
      ctx.fillStyle = '#5c3a1a';
      for (let y = -124; y < -20; y += 24) ctx.fillRect(-120, y, 240, 4);
      ctx.fillStyle = '#3d2b1f';
      ctx.fillRect(56, -222, 26, 60);
      // humo de la chimenea
      for (let i = 0; i < 4; i++) {
        const k = mod(t * 0.35 + i / 4, 1);
        ctx.globalAlpha = 0.5 * (1 - k);
        circle(ctx, 69 + k * 40, -228 - k * 90, 10 + k * 18, '#e8f1ff');
      }
      ctx.globalAlpha = 1;
      polygon(ctx, '#f4f9ff', [[-148, -136], [0, -208], [148, -136]]);
      ctx.fillStyle = '#ffcf5c';
      ctx.fillRect(-88, -92, 44, 40);
      ctx.fillRect(44, -92, 44, 40);
      ctx.fillStyle = '#3d2b1f';
      ctx.fillRect(-22, -80, 44, 80);
      ctx.fillStyle = '#fff3b0';
      ctx.font = `24px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('REFUGIO', 0, -112);
    });

    // montones de nieve, muñecos y copos
    layer(ctx, view, cam, 0.78, () => {
      for (let x = -1600; x <= 1600; x += 150) {
        ctx.fillStyle = '#dcebff';
        ctx.beginPath();
        ctx.ellipse(x, 6, 110, 34 + mod(x / 150, 3) * 9, 0, Math.PI, Math.PI * 2);
        ctx.fill();
      }
      for (const x of [-430, 460]) {
        circle(ctx, x, -48, 40, '#fff');
        circle(ctx, x, -104, 27, '#fff');
        circle(ctx, x - 9, -110, 4, OUTLINE);
        circle(ctx, x + 9, -110, 4, OUTLINE);
        polygon(ctx, '#ff8c1a', [[x, -102], [x + (x < 0 ? 30 : -30), -97], [x, -94]]);
        ctx.fillStyle = '#ef476f';
        ctx.fillRect(x - 24, -83, 48, 10);
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(x - 28, -132, 56, 8);
        ctx.fillRect(x - 17, -158, 34, 28);
      }
    });
    snow(ctx, view, t);
  },

  drawFloor(ctx) {
    ground(ctx, [[0, '#eef6ff'], [0.3, '#b3cdee'], [1, '#41598a']], '#fff');
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const s of SPARKS) ctx.fillRect(s.x, s.y, 5, 3);
    ctx.strokeStyle = 'rgba(53,85,140,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 46, 190, 30, 0, 0, Math.PI * 2);
    ctx.stroke();
    posts(ctx, '#ef476f', 'rgba(239,71,111,0.2)', '#223c6b');
  },
};
