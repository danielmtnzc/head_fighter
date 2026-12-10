// ESCENARIO: "La Feria" — noche de fiestas: noria, fuegos artificiales, farolillos y casetas.
import { FONT, OUTLINE } from '../config.js';
import { rng, mod, sky, layer, circle, polygon, makeCrowd, drawCrowd, ground, posts } from './common.js';
import { tr } from '../i18n/index.js';

const r = rng(58);
const STARS = Array.from({ length: 80 }, () => ({ x: -900 + r() * 1800, y: -420 + r() * 300, s: 1 + r() * 2 }));
const CROWD = makeCrowd(73, ['#14213d', '#1d3557', '#22223b', '#3d2645']);
const COLORS = ['#ef476f', '#ffd23f', '#06d6a0', '#4cc9f0'];
const STALLS = ['TÓMBOLA', 'CHURROS', 'EL BUITRE', 'TIRO AL PATO', 'ALGODÓN'];

function fireworks(ctx, t) {
  for (let i = 0; i < 3; i++) {
    const period = 2.6 + i * 0.7;
    const clock = t + i * 1.1;
    const k = mod(clock, period) / 1.4; // 0 a 1 mientras estalla
    if (k > 1) continue;
    const n = Math.floor(clock / period);
    const x = mod(n * 397 + i * 521, 1100) - 550;
    const y = -330 + mod(n * 83 + i * 47, 120);
    const rad = 100 * (1 - (1 - k) ** 3);
    ctx.globalAlpha = 1 - k;
    for (let j = 0; j < 16; j++) {
      const a = (j / 16) * Math.PI * 2;
      for (const d of [1, 0.6]) {
        circle(ctx, x + Math.cos(a) * rad * d, y + Math.sin(a) * rad * d + k * k * 40, 4 * d, COLORS[mod(n + i, 4)]);
      }
    }
  }
  ctx.globalAlpha = 1;
}

function wheel(ctx, x, y, rad, t) {
  ctx.strokeStyle = '#3f4a7a';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(x - 90, 0);
  ctx.lineTo(x, y);
  ctx.lineTo(x + 90, 0);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, rad, 0, Math.PI * 2);
  ctx.moveTo(x + rad * 0.65, y);
  ctx.arc(x, y, rad * 0.65, 0, Math.PI * 2);
  const spin = t * 0.22;
  for (let i = 0; i < 12; i++) {
    const a = spin + (i / 12) * Math.PI * 2;
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = spin + (i / 12) * Math.PI * 2;
    const cx = x + Math.cos(a) * rad;
    const cy = y + Math.sin(a) * rad;
    polygon(ctx, COLORS[i % 4], [[cx - 18, cy + 6], [cx + 18, cy + 6], [cx + 12, cy + 28], [cx - 12, cy + 28]]);
    circle(ctx, cx, cy, 5, '#fff3b0');
  }
  circle(ctx, x, y, 16, '#ffd23f');
}

export default {
  id: 'feria',
  name: tr('datos.escenario.feria'),

  drawBackground(ctx, view, cam, t) {
    sky(ctx, view, [[0, '#03071e'], [0.6, '#14285a'], [1, '#6a3d7a']]);

    layer(ctx, view, cam, 0.03, () => {
      for (const s of STARS) {
        ctx.fillStyle = Math.sin(t * 2 + s.x) > 0.6 ? '#fff' : 'rgba(255,255,255,0.5)';
        ctx.fillRect(s.x, s.y, s.s, s.s);
      }
      circle(ctx, -280, -330, 34, '#f1f5ff');
      circle(ctx, -266, -340, 30, '#0a1334');
    });

    layer(ctx, view, cam, 0.1, () => fireworks(ctx, t));
    layer(ctx, view, cam, 0.22, () => wheel(ctx, 300, -190, 165, t));

    // casetas con toldo a rayas
    layer(ctx, view, cam, 0.5, () => {
      for (let x = -1300, i = 0; x <= 1100; x += 330, i++) {
        const color = COLORS[i % 4];
        ctx.fillStyle = '#2b1d3f';
        ctx.fillRect(x, -150, 250, 150);
        ctx.fillStyle = '#ffdf8a';
        ctx.fillRect(x + 22, -112, 206, 62);
        for (let k = 0; k < 8; k++) {
          const sx = x - 15 + k * 35;
          polygon(ctx, k % 2 ? '#f8f9fa' : color, [[x + 125, -216], [sx, -148], [sx + 35, -148]]);
          circle(ctx, sx + 17.5, -148, 17.5, k % 2 ? '#f8f9fa' : color);
        }
        ctx.fillStyle = '#1a0f2b';
        ctx.font = `24px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(STALLS[mod(i, STALLS.length)], x + 125, -92, 196);
      }
      // guirnalda de farolillos
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2;
      for (let x = -1400; x < 1400; x += 240) {
        ctx.beginPath();
        ctx.moveTo(x, -262);
        ctx.quadraticCurveTo(x + 120, -204, x + 240, -262);
        ctx.stroke();
        for (let i = 1; i < 5; i++) {
          const k = i / 5;
          const lx = x + 240 * k;
          const ly = -262 + 116 * k * (1 - k) + 12 + Math.sin(t * 2.5 + lx) * 2;
          const color = COLORS[mod(i + x / 240, 4) | 0];
          ctx.globalAlpha = 0.25;
          circle(ctx, lx, ly, 17, color);
          ctx.globalAlpha = 1;
          circle(ctx, lx, ly, 9, color);
        }
      }
    });

    // gente tras la valla
    layer(ctx, view, cam, 0.78, () => {
      drawCrowd(ctx, CROWD, t * 0.7, -52);
      ctx.fillStyle = '#e9ecef';
      for (let x = -1700; x < 1700; x += 36) ctx.fillRect(x, -58, 9, 68);
      ctx.fillRect(-1700, -48, 3400, 7);
      ctx.fillRect(-1700, -20, 3400, 7);
    });
  },

  drawFloor(ctx) {
    ground(ctx, [[0, '#8a5a44'], [0.2, '#5e3b34'], [1, '#1d1016']], '#ffd23f');
    // adoquines en falsa perspectiva
    ctx.strokeStyle = 'rgba(255,225,180,0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const rows = [4, 26, 54, 94, 150, 230, 300];
    for (let j = 0; j < rows.length - 1; j++) {
      ctx.moveTo(-2400, rows[j + 1]);
      ctx.lineTo(2400, rows[j + 1]);
      for (let x = -2000 + (j % 2) * 55; x <= 2000; x += 110) {
        ctx.moveTo(x * (1 + (rows[j] / 300) * 0.35), rows[j]);
        ctx.lineTo(x * (1 + (rows[j + 1] / 300) * 0.35), rows[j + 1]);
      }
    }
    ctx.stroke();
    posts(ctx, '#ffd23f', 'rgba(255,210,63,0.2)', '#2b1d3f');
  },
};
