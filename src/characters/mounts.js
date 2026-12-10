// Monturas y bandera dibujadas: el caballo de Santi (especial cavalry) y el toro de la entrada
// de Romy. Todo mira a +x con los cascos en y = 0.
import { OUTLINE } from '../config.js';
import { drawHead } from './heads.js';

/** Jinete invitado: caricatura de pelo corto y barba cerrada. */
export const SANTI = {
  id: 'santi',
  color: '#4a5d3a',
  head: {
    type: 'drawn',
    size: 1,
    art: {
      skin: '#e8b08a', hair: 'crop', hairColor: '#33241b', brows: '#2a1b12', eye: '#3a2a1a', eyeSize: 0.85, brow: 'soft',
      beardColor: '#3a2a20', mustacheColor: '#3a2a20', extra: ['thickBrows', 'beard', 'mustache'],
    },
  },
};

function blob(ctx, fill, path, line = 3) {
  ctx.beginPath();
  path();
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) {
    ctx.lineWidth = line;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
  }
}

/** Trazo grueso con contorno (patas, brazos, mástiles). */
function stick(ctx, pts, w, color) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [width, c] of [[w + 5, OUTLINE], [w, color]]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = c;
    ctx.beginPath();
    pts.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.stroke();
  }
}

/** Bandera roja, amarilla y roja que ondea hacia -x desde lo alto del mástil (x, y). */
export function drawFlag(ctx, x, y, w, h, t) {
  const wave = (k, dy) => [x - w * k, y + dy + Math.sin(t * 11 - k * 5) * h * 0.14 * k];
  const cloth = (from, to) => {
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) ctx.lineTo(...wave(i / 8, h * from));
    for (let i = 8; i >= 0; i--) ctx.lineTo(...wave(i / 8, h * to));
    ctx.closePath();
  };
  cloth(0, 1);
  ctx.fillStyle = '#c60b1e';
  ctx.fill();
  cloth(0.25, 0.75);
  ctx.fillStyle = '#ffc400';
  ctx.fill();
  cloth(0, 1);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
}

/** Las dos patas de un lado (`far` = las de detrás), al galope según `step`. */
function legs(ctx, step, far, color, hoof, hipY) {
  const ph = far ? 1.3 : 0;
  for (const [x, o] of [[-34, 0], [34, 2.4]]) {
    const s = step === null ? 0 : Math.sin(step + o + ph);
    const lift = step === null ? 0 : Math.max(0, Math.cos(step + o + ph)) * 14;
    const hx = x + (far ? 9 : -3);
    const foot = [hx + s * 24, -5 - lift];
    stick(ctx, [[hx, hipY], [hx + s * 8 + (x < 0 ? -7 : 5), hipY / 2 - lift * 0.5], foot], 10, color);
    blob(ctx, hoof, () => ctx.ellipse(foot[0] + 2, foot[1] + 1, 8, 5, 0, 0, Math.PI * 2), 2.5);
  }
}

/** Caballo castaño. `step` = fase del galope (null = parado). El lomo queda hacia y = -80. */
export function drawHorse(ctx, { step = null, t = 0 } = {}) {
  const coat = '#8b4a22';
  const dark = '#5e2f14';
  const mane = '#2a1710';
  const bob = step === null ? 0 : Math.sin(step * 2) * 3;
  ctx.save();
  ctx.lineJoin = 'round';
  legs(ctx, step, true, dark, '#1d130d', -42 + bob);
  ctx.translate(0, bob);
  // cola
  blob(ctx, mane, () => {
    ctx.moveTo(-48, -66);
    ctx.quadraticCurveTo(-90, -70 + Math.sin(t * 12) * 6, -94, -24);
    ctx.quadraticCurveTo(-72, -42, -50, -48);
  });
  blob(ctx, coat, () => ctx.ellipse(0, -55, 56, 27, 0, 0, Math.PI * 2));
  // cuello, cabeza y crin
  blob(ctx, coat, () => {
    ctx.moveTo(24, -70);
    ctx.quadraticCurveTo(46, -104, 66, -112);
    ctx.lineTo(86, -90);
    ctx.quadraticCurveTo(62, -72, 52, -46);
  });
  blob(ctx, coat, () => ctx.ellipse(84, -98, 25, 13, 0.55, 0, Math.PI * 2));
  blob(ctx, '#c98a62', () => ctx.ellipse(99, -88, 11, 9, 0.55, 0, Math.PI * 2), 2.5);
  blob(ctx, coat, () => {
    ctx.moveTo(62, -108);
    ctx.lineTo(66, -132);
    ctx.lineTo(77, -110);
  });
  blob(ctx, mane, () => {
    ctx.moveTo(68, -114);
    ctx.quadraticCurveTo(40, -112, 18, -72);
    ctx.quadraticCurveTo(36, -82, 38, -74);
    ctx.quadraticCurveTo(50, -100, 70, -106);
  }, 2.5);
  blob(ctx, '#fff', () => ctx.arc(80, -104, 4.5, 0, Math.PI * 2), 2);
  blob(ctx, OUTLINE, () => ctx.arc(81.5, -104, 2.2, 0, Math.PI * 2), 0);
  blob(ctx, OUTLINE, () => ctx.arc(102, -88, 2, 0, Math.PI * 2), 0);
  // riendas y manta de montar
  stick(ctx, [[94, -88], [58, -66], [30, -82]], 2, '#2b1a10');
  blob(ctx, '#a4161a', () => {
    ctx.moveTo(-30, -80);
    ctx.lineTo(28, -80);
    ctx.lineTo(32, -52);
    ctx.lineTo(-34, -52);
  });
  stick(ctx, [[-32, -56], [30, -56]], 3, '#ffc400');
  ctx.translate(0, -bob);
  legs(ctx, step, false, coat, '#1d130d', -42 + bob);
  ctx.restore();
}

/** Jinete sentado en (x, seat): pierna, tronco y cabeza de `cfg`. `hand` = dónde agarra. */
function rider(ctx, cfg, { x, seat, r, torso, shirt, pants, shoes, skin, hand, t }) {
  const sx = x + 4;
  const sy = seat - torso;
  stick(ctx, [[x, seat], [x + 20, seat + 20], [x + 10, seat + 42]], 11, pants);
  blob(ctx, shoes, () => ctx.ellipse(x + 15, seat + 45, 11, 6, 0.1, 0, Math.PI * 2), 2.5);
  stick(ctx, [[x, seat - 4], [sx, sy]], 24, shirt);
  ctx.save();
  ctx.translate(sx + 4, sy - r * 0.82);
  drawHead(ctx, cfg, r, 'attack', t, 1);
  ctx.restore();
  stick(ctx, [[sx, sy + 5], [(sx + hand[0]) / 2 + 4, (sy + hand[1]) / 2 + 12], hand], 8, shirt);
  blob(ctx, skin, () => ctx.arc(hand[0], hand[1], 7, 0, Math.PI * 2), 2.5);
}

/** El caballo con Santi y, si va montado (`owner`), Romy detrás sujetando la bandera. */
export function drawCavalry(ctx, { step = null, t = 0, owner = null } = {}) {
  const bob = step === null ? 0 : Math.sin(step * 2) * 3;
  drawHorse(ctx, { step, t });
  ctx.save();
  ctx.translate(0, bob);
  ctx.lineJoin = 'round';
  // el mástil: lo lleva Romy; si Santi va solo, sujeto a la silla
  const pole = owner ? [[-52, -108], [-70, -232]] : [[-30, -66], [-52, -190]];
  stick(ctx, pole, 5, '#c9a36a');
  drawFlag(ctx, pole[1][0], pole[1][1], 92, 56, t);
  if (owner) {
    const b = owner.body;
    rider(ctx, owner, {
      x: -34, seat: -82, r: 36, torso: 46, shirt: b.shirt, pants: b.shorts, shoes: b.shoes, skin: b.skin, hand: [-55, -118], t,
    });
  }
  rider(ctx, SANTI, {
    x: 12, seat: -78, r: 28, torso: 28, shirt: '#4a5d3a', pants: '#2f3542', shoes: '#241812', skin: SANTI.head.art.skin,
    hand: [50, -76], t,
  });
  ctx.restore();
}

/** Toro bravo negro. El lomo queda hacia y = -86. */
export function drawBull(ctx, { step = null, t = 0 } = {}) {
  const coat = '#23202a';
  ctx.save();
  ctx.lineJoin = 'round';
  legs(ctx, step, true, '#141219', '#0b0a0d', -44);
  // rabo con borla
  const tail = [-92 - Math.sin(t * 14) * 8, -62 + Math.cos(t * 11) * 14];
  stick(ctx, [[-52, -72], [-76, -88], tail], 4, coat);
  blob(ctx, coat, () => ctx.ellipse(tail[0], tail[1] + 5, 6, 11, 0.4, 0, Math.PI * 2), 2);
  blob(ctx, coat, () => {
    ctx.moveTo(-58, -64);
    ctx.bezierCurveTo(-56, -90, -10, -80, 6, -90);
    ctx.bezierCurveTo(30, -106, 66, -92, 64, -62);
    ctx.bezierCurveTo(62, -28, 20, -30, 0, -34);
    ctx.bezierCurveTo(-30, -28, -60, -34, -58, -64);
  });
  // cabeza gacha con cuernos
  stick(ctx, [[66, -76], [58, -98], [76, -106]], 5, '#d8c9a0');
  blob(ctx, coat, () => ctx.ellipse(74, -56, 25, 23, 0.3, 0, Math.PI * 2));
  stick(ctx, [[84, -74], [104, -86], [102, -108]], 5, '#f2e6c4');
  blob(ctx, '#8a6a62', () => ctx.ellipse(90, -45, 13, 11, 0.3, 0, Math.PI * 2), 2.5);
  blob(ctx, OUTLINE, () => ctx.arc(94, -46, 2.4, 0, Math.PI * 2), 0);
  blob(ctx, '#e8d9c0', () => ctx.arc(94, -37, 6, 0, Math.PI * 2), 2); // la anilla
  blob(ctx, coat, () => ctx.arc(94, -37, 2.6, 0, Math.PI * 2), 0);
  blob(ctx, '#fff', () => ctx.arc(76, -63, 5, 0, Math.PI * 2), 2);
  blob(ctx, '#c1121f', () => ctx.arc(77.5, -62, 2.4, 0, Math.PI * 2), 0);
  stick(ctx, [[68, -72], [84, -65]], 2.5, '#141219');
  legs(ctx, step, false, coat, '#0b0a0d', -44);
  ctx.restore();
}
