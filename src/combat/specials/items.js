// Objetos dibujados que pueden lanzar los proyectiles (params.item).
// draw(ctx): centrado en el origen y de pie, unos 56 de alto.
// grip: distancia del centro al punto de agarre (arriba).
// shards: colores de los trozos al romperse.
import { OUTLINE } from '../../config.js';

export const ITEMS = {
  kneecap: {
    grip: 0,
    shards: ['#f4ead2', '#d9c9a0', '#ffffff'],
    draw(ctx) {
      // rótula: hueso redondeado y algo picudo, con costuras de balón
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.lineWidth = 3;
      ctx.strokeStyle = OUTLINE;
      ctx.beginPath();
      ctx.moveTo(0, -19);
      ctx.bezierCurveTo(14, -22, 23, -9, 19, 4);
      ctx.quadraticCurveTo(14, 17, 0, 21);
      ctx.quadraticCurveTo(-14, 17, -19, 4);
      ctx.bezierCurveTo(-23, -9, -14, -22, 0, -19);
      ctx.fillStyle = '#f4ead2';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.lineTo(Math.cos(a) * 7, Math.sin(a) * 7);
      }
      ctx.closePath();
      ctx.fillStyle = '#3a3142';
      ctx.fill();
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 7, Math.sin(a) * 7);
        ctx.lineTo(Math.cos(a) * 16, Math.sin(a) * 16);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.ellipse(-9, -10, 4.5, 2.5, -0.7, 0, Math.PI * 2);
      ctx.fill();
    },
  },
  bottle: {
    grip: 20,
    shards: ['#1f6b35', '#3f9b4f', '#5a3214', '#c8f0d0'],
    draw(ctx) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = OUTLINE;
      // vidrio
      ctx.beginPath();
      [[-4, -24], [4, -24], [4, -12], [13, -4], [13, 28], [-13, 28], [-13, -4], [-4, -12]].forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.closePath();
      ctx.fillStyle = '#1f6b35';
      ctx.fill();
      ctx.stroke();
      // tapón y etiqueta
      for (const [c, x, y, w, h] of [['#d9a441', -5, -29, 10, 8], ['#f08a24', -13, 2, 26, 19]]) {
        ctx.fillStyle = c;
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x, y, w, h);
      }
      ctx.fillStyle = '#3a1d08';
      ctx.font = "900 8px 'Arial Black', sans-serif";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('JAGER', 0, 12, 22);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(-9, -3, 3, 4);
      ctx.fillRect(-2, -18, 2, 8);
    },
  },
};
