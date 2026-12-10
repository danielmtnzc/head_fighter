// ESCENARIO: "La Playa" — mediodía con mar, velero, gaviotas, palmeras y sombrillas.
import { FONT, OUTLINE } from '../config.js';
import { rng, mod, sky, layer, circle, polygon, ground, posts } from './common.js';
import { tr } from '../i18n/index.js';

const r = rng(12);
const CLOUDS = Array.from({ length: 9 }, (_, i) => ({ x: i * 390 + r() * 150, y: -250 - r() * 130, s: 0.6 + r() * 0.7 }));
const WAVES = Array.from({ length: 90 }, () => ({ x: -1700 + r() * 3400, y: -118 + r() * 66, ph: r() * 6 }));
const GRAINS = Array.from({ length: 220 }, () => ({ x: -1500 + r() * 3000, y: 12 + r() * 170 }));
const PARASOLS = ['#ef476f', '#ffd23f', '#06d6a0', '#4895ef'];

function palm(ctx, x, h, lean, t) {
  const tx = x + lean;
  ctx.strokeStyle = '#7f4f24';
  ctx.lineWidth = 20;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.quadraticCurveTo(x, -h * 0.6, tx, -h);
  ctx.stroke();
  const sway = Math.sin(t * 1.3 + x) * 6;
  for (const [dx, dy] of [[-105, 30], [-80, -40], [0, -65], [82, -38], [108, 34]]) {
    ctx.fillStyle = dy < 0 ? '#2d9a47' : '#1f7a36';
    ctx.beginPath();
    ctx.moveTo(tx, -h);
    ctx.quadraticCurveTo(tx + dx * 0.5, -h + dy - 34, tx + dx + sway, -h + dy);
    ctx.quadraticCurveTo(tx + dx * 0.45, -h + dy * 0.3, tx, -h);
    ctx.fill();
  }
  circle(ctx, tx - 9, -h + 8, 10, '#5c3a1a');
  circle(ctx, tx + 9, -h + 10, 10, '#6f4518');
}

export default {
  id: 'playa',
  name: tr('datos.escenario.playa'),

  drawBackground(ctx, view, cam, t) {
    sky(ctx, view, [[0, '#1565c0'], [0.55, '#56b4f0'], [1, '#d8f3ff']]);

    layer(ctx, view, cam, 0.04, () => {
      circle(ctx, 250, -300, 74, 'rgba(255,243,176,0.4)');
      circle(ctx, 250, -300, 54, '#fff3b0');
    });

    layer(ctx, view, cam, 0.1, () => {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (const c of CLOUDS) {
        const x = mod(c.x + t * 9, 3400) - 1700;
        ctx.beginPath();
        for (const [dx, dy, rr] of [[-50, 0, 28], [-12, -16, 40], [34, -6, 32], [66, 4, 22]]) {
          ctx.moveTo(x + (dx + rr) * c.s, c.y + dy * c.s);
          ctx.arc(x + dx * c.s, c.y + dy * c.s, rr * c.s, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      // gaviotas
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const x = mod(i * 610 + t * 38, 2400) - 1200;
        const y = -210 - (i % 2) * 50 + Math.sin(t * 2 + i) * 10;
        const f = Math.sin(t * 7 + i * 2) * 7;
        ctx.beginPath();
        ctx.moveTo(x - 16, y - f);
        ctx.quadraticCurveTo(x - 7, y - 9, x, y);
        ctx.quadraticCurveTo(x + 7, y - 9, x + 16, y - f);
        ctx.stroke();
      }
    });

    // mar, isla y velero
    layer(ctx, view, cam, 0.25, () => {
      ctx.fillStyle = '#2a9d8f';
      ctx.beginPath();
      ctx.ellipse(-420, -124, 190, 54, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0a6ea8';
      ctx.fillRect(-1700, -126, 3400, 140);
      const bx = mod(t * 14 + 1500, 2600) - 1300;
      const by = -108 + Math.sin(t * 1.8) * 3;
      polygon(ctx, '#fff', [[bx, by - 90], [bx, by - 14], [bx + 52, by - 14]]);
      polygon(ctx, '#ef476f', [[bx - 6, by - 74], [bx - 6, by - 14], [bx - 40, by - 14]]);
      polygon(ctx, '#432818', [[bx - 52, by - 9], [bx + 62, by - 9], [bx + 40, by + 10], [bx - 34, by + 10]]);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      for (const w of WAVES) ctx.fillRect(w.x + Math.sin(t * 1.5 + w.ph) * 14, w.y, 26, 3);
    });

    // arena con palmeras
    layer(ctx, view, cam, 0.5, () => {
      ctx.fillStyle = '#e9c46a';
      ctx.fillRect(-1700, -52, 3400, 62);
      ctx.fillStyle = '#fff';
      for (let x = -1700; x < 1700; x += 60) circle(ctx, x + Math.sin(t * 1.6 + x) * 8, -52, 7, '#f1faff');
      for (const [x, h, lean] of [[-690, 270, 50], [-330, 190, -36], [480, 230, 44], [820, 290, -52]]) palm(ctx, x, h, lean, t);
    });

    // sombrillas y chiringuito
    layer(ctx, view, cam, 0.78, () => {
      ctx.fillStyle = '#d4a752';
      ctx.fillRect(-1700, -16, 3400, 26);
      for (let x = -1180, i = 0; x < 1200; x += 290, i++) {
        if (Math.abs(x) < 220) continue;
        ctx.fillStyle = '#6c757d';
        ctx.fillRect(x - 3, -96, 6, 96);
        for (let k = 0; k < 4; k++) {
          ctx.fillStyle = k % 2 ? '#fff' : PARASOLS[i % 4];
          ctx.beginPath();
          ctx.moveTo(x, -96);
          ctx.arc(x, -82, 62, Math.PI + (k * Math.PI) / 4, Math.PI + ((k + 1) * Math.PI) / 4);
          ctx.fill();
        }
      }
      // cartel
      ctx.fillStyle = '#7f4f24';
      ctx.fillRect(-168, -86, 10, 86);
      ctx.fillRect(158, -86, 10, 86);
      ctx.fillStyle = '#9c6b3b';
      ctx.fillRect(-190, -112, 380, 54);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 4;
      ctx.strokeRect(-190, -112, 380, 54);
      ctx.fillStyle = '#fff3b0';
      ctx.font = `28px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CHIRINGUITO EL BUITRE', 0, -84, 350);
    });
  },

  drawFloor(ctx) {
    ground(ctx, [[0, '#f4d58d'], [0.35, '#e0b45c'], [1, '#8a5a24']], '#fff3d0');
    ctx.fillStyle = 'rgba(127,79,36,0.35)';
    for (const g of GRAINS) ctx.fillRect(g.x, g.y, 5, 3);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 46, 190, 30, 0, 0, Math.PI * 2);
    ctx.stroke();
    posts(ctx, '#ef476f', 'rgba(239,71,111,0.2)', '#5c3a1a');
  },
};
