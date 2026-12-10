// ESCENARIO: "La Discoteca" — bola de espejos, focos de colores, altavoces y pista de baile.
import { FONT, OUTLINE } from '../config.js';
import { mod, sky, layer, circle, polygon, makeCrowd, drawCrowd, ground, posts } from './common.js';
import { tr } from '../i18n/index.js';

const CROWD = makeCrowd(47, ['#10002b', '#240046', '#3c096c', '#1b0a3a']);
const NEON = ['#ff2e93', '#7df9ff', '#ffd23f', '#9dff5c'];
const BEAT = 2; // golpes de música por segundo

function speaker(ctx, x, t) {
  const pump = 1 + Math.max(0, Math.sin(t * Math.PI * 2 * BEAT)) * 0.08;
  ctx.fillStyle = '#0b0614';
  ctx.fillRect(x - 55, -230, 110, 230);
  ctx.strokeStyle = '#5a189a';
  ctx.lineWidth = 4;
  ctx.strokeRect(x - 55, -230, 110, 230);
  for (const [y, rr] of [[-182, 28], [-96, 42]]) {
    circle(ctx, x, y, rr * pump, '#2b2140');
    circle(ctx, x, y, rr * 0.5 * pump, '#12091f');
    circle(ctx, x, y, rr * 0.16, '#8d7bb5');
  }
}

export default {
  id: 'discoteca',
  name: tr('datos.escenario.discoteca'),

  drawBackground(ctx, view, cam, t) {
    sky(ctx, view, [[0, '#07010f'], [0.65, '#1c0638'], [1, '#3a0f5c']]);
    const beat = Math.floor(t * BEAT);

    // pared de paneles que cambian al ritmo
    layer(ctx, view, cam, 0.15, () => {
      for (let i = -14; i < 14; i++) {
        for (let j = 0; j < 4; j++) {
          ctx.globalAlpha = mod(i * 3 + j * 5 + beat, 7) === 0 ? 0.4 : 0.09;
          ctx.fillStyle = NEON[mod(i + j, 4)];
          ctx.fillRect(i * 84, -330 + j * 66, 76, 58);
        }
      }
      ctx.globalAlpha = 1;
    });

    // focos que barren y bola de espejos
    layer(ctx, view, cam, 0.3, () => {
      for (let i = 0; i < 4; i++) {
        const x = -540 + i * 360;
        const end = x + Math.sin(t * (0.7 + i * 0.17) + i * 2) * 260;
        ctx.globalAlpha = 0.13;
        polygon(ctx, NEON[i], [[x - 8, -420], [x + 8, -420], [end + 90, 0], [end - 90, 0]]);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#6c5b8f';
      ctx.fillRect(-2, -460, 4, 150);
      circle(ctx, 0, -270, 48, '#8f9bc4');
      for (let i = -2; i <= 2; i++) {
        for (let j = -2; j <= 2; j++) {
          if (i * i + j * j > 6) continue;
          ctx.fillStyle = mod(i * 5 + j * 3 + Math.floor(t * 6), 6) ? '#c3d0f0' : '#fff';
          ctx.fillRect(i * 17 - 7, -270 + j * 17 - 7, 13, 13);
        }
      }
      // reflejos que giran
      for (let i = 0; i < 26; i++) {
        const x = mod(i * 137 + t * 90, 1900) - 950;
        const y = -330 + mod(i * 83, 280);
        ctx.globalAlpha = 0.35;
        circle(ctx, x, y, 4 + (i % 3), '#fff');
      }
      ctx.globalAlpha = 1;
    });

    // rótulo de neón y altavoces
    layer(ctx, view, cam, 0.55, () => {
      speaker(ctx, -620, t);
      speaker(ctx, 620, t);
      speaker(ctx, -1180, t);
      speaker(ctx, 1180, t);
      ctx.font = `52px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(255,46,147,0.35)';
      ctx.lineWidth = 14;
      ctx.strokeText('DISCOTECA MINAYA', 0, -180);
      ctx.fillStyle = mod(t, 5) < 0.12 ? '#7a2c58' : '#ffd6ec';
      ctx.fillText('DISCOTECA MINAYA', 0, -180);
    });

    // gente bailando tras la barra
    layer(ctx, view, cam, 0.78, () => {
      drawCrowd(ctx, CROWD, t * 1.4);
      ctx.fillStyle = '#0b0214';
      ctx.fillRect(-1700, -60, 3400, 70);
      ctx.fillStyle = NEON[mod(beat, 4)];
      ctx.fillRect(-1700, -60, 3400, 5);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 3;
      for (let x = -1600; x < 1600; x += 90) ctx.strokeRect(x, -46, 78, 40);
    });
  },

  drawFloor(ctx) {
    ground(ctx, [[0, '#2a0a4a'], [1, '#07010f']], '#ff2e93');
    // baldosas luminosas en falsa perspectiva
    const rows = [4, 30, 66, 118, 196, 300];
    const k = (y) => 1 + (y / 300) * 0.35;
    for (let j = 0; j < rows.length - 1; j++) {
      const [a, b] = [rows[j], rows[j + 1]];
      for (let i = -14; i < 14; i++) {
        const v = mod(i * 7 + j * 3, 11);
        if (v > 3) continue;
        ctx.globalAlpha = 0.26;
        polygon(ctx, NEON[v], [[i * 150 * k(a), a], [(i + 1) * 150 * k(a), a], [(i + 1) * 150 * k(b), b], [i * 150 * k(b), b]]);
      }
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = -2100; x <= 2100; x += 150) {
      ctx.moveTo(x, 4);
      ctx.lineTo(x * 1.35, 300);
    }
    for (const y of rows.slice(1)) {
      ctx.moveTo(-2400, y);
      ctx.lineTo(2400, y);
    }
    ctx.stroke();
    posts(ctx, '#ff2e93', 'rgba(255,46,147,0.22)');
  },
};
