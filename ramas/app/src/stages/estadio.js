// ESCENARIO: "El Estadio" — campo de fútbol de noche, gradas llenas y focos.
import { FONT } from '../config.js';
import { rng, mod, sky, layer, circle, polygon, gradient, ground, posts } from './common.js';
import { tr } from '../i18n/index.js';

const FANS = ['#e9ecef', '#ffd23f', '#4895ef', '#ef476f', '#8d99ae'];
const r = rng(31);
// un grupo por color: así se pinta cada color de una vez
const STANDS = FANS.map(() => []);
for (let row = 0; row < 7; row++) {
  for (let x = -1500 + (row % 2) * 11; x < 1500; x += 23) {
    STANDS[Math.floor(r() * FANS.length)].push({ x: x + r() * 6, y: -92 - row * 24, ph: r() * 6 });
  }
}
const FLASHES = Array.from({ length: 24 }, () => ({ x: -1300 + r() * 2600, y: -100 - r() * 150, ph: r() * 9 }));

export default {
  id: 'estadio',
  name: tr('datos.escenario.estadio'),

  drawBackground(ctx, view, cam, t) {
    sky(ctx, view, [[0, '#050b1f'], [0.6, '#122a5c'], [1, '#2b5a9e']]);

    // torres de focos
    layer(ctx, view, cam, 0.2, () => {
      for (const x of [-760, -300, 300, 760]) {
        polygon(ctx, 'rgba(200,230,255,0.07)', [[x - 50, -340], [x + 50, -340], [x + 190, 0], [x - 190, 0]]);
        ctx.fillStyle = '#0b1330';
        ctx.fillRect(x - 6, -340, 12, 340);
        ctx.fillRect(x - 56, -382, 112, 46);
        for (let i = 0; i < 4; i++) {
          for (let j = 0; j < 2; j++) circle(ctx, x - 39 + i * 26, -370 + j * 22, 8, '#f4fbff');
        }
      }
    });

    // gradas
    layer(ctx, view, cam, 0.5, () => {
      ctx.fillStyle = '#101a3d';
      ctx.fillRect(-1700, -250, 3400, 260);
      ctx.fillStyle = '#1b2a5c';
      for (let y = -78; y >= -222; y -= 24) ctx.fillRect(-1700, y, 3400, 4);
      ctx.globalAlpha = 0.75;
      // solo se dibuja a quien cae dentro de la pantalla: son muchos
      const mid = cam.x * 0.5;
      const half = view.w / 2 / (1 + (cam.zoom - 1) * 0.5) + 30;
      STANDS.forEach((fans, i) => {
        ctx.fillStyle = FANS[i];
        ctx.beginPath();
        for (const f of fans) {
          if (Math.abs(f.x - mid) > half) continue;
          const y = f.y - Math.max(0, Math.sin(t * 5 - f.x / 190 + f.ph * 0.2)) * 7;
          ctx.moveTo(f.x + 7, y);
          ctx.arc(f.x, y, 7, 0, Math.PI * 2);
          ctx.rect(f.x - 5, y + 6, 10, 9);
        }
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      // flashes de las cámaras
      for (const f of FLASHES) if (mod(t * 1.7 + f.ph, 9) < 0.12) circle(ctx, f.x, f.y, 6, '#fff');
      // visera
      ctx.fillStyle = '#080f27';
      ctx.fillRect(-1700, -272, 3400, 24);
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(-1700, -250, 3400, 3);
    });

    // vallas de publicidad que corren
    layer(ctx, view, cam, 0.78, () => {
      ctx.fillStyle = '#06122b';
      ctx.fillRect(-1700, -66, 3400, 76);
      ctx.fillStyle = '#7df9ff';
      ctx.fillRect(-1700, -66, 3400, 4);
      ctx.font = `30px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const shift = mod(t * 60, 840);
      for (let x = -1680 + shift, i = 0; x <= 1700; x += 420, i++) {
        const n = mod(i - Math.floor((t * 60) / 840) * 2, 2);
        ctx.fillStyle = n ? '#ffd23f' : '#fff';
        ctx.fillText(n ? tr('datos.cartel.gol') : '★ LA QUINTA DEL BUITRE ★', x, -30);
      }
    });
  },

  drawFloor(ctx) {
    ground(ctx, [[0, '#2f9e44'], [0.4, '#237a34'], [1, '#0b3318']], '#d8f3dc');
    // franjas de césped en falsa perspectiva
    for (let x = -2000; x < 2000; x += 320) {
      polygon(ctx, 'rgba(255,255,255,0.06)', [[x, 4], [x + 160, 4], [(x + 160) * 1.35, 300], [x * 1.35, 300]]);
    }
    ctx.strokeStyle = gradient(ctx, 0, 150, [[0, 'rgba(255,255,255,0.75)'], [1, 'rgba(255,255,255,0.35)']]);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(0, 300);
    ctx.moveTo(190, 46);
    ctx.ellipse(0, 46, 190, 30, 0, 0, Math.PI * 2);
    ctx.moveTo(-2400, 112);
    ctx.lineTo(2400, 112);
    ctx.stroke();
    posts(ctx, '#ffd23f', 'rgba(255,210,63,0.2)', '#06122b');
  },
};
