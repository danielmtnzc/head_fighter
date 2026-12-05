// Dibuja un luchador por piezas (cabeza, torso, brazos, piernas) a partir de su pose.
// La cabeza se delega en heads.js, así puede ser un dibujo o una fotografía.
import { OUTLINE } from '../config.js';
import { drawHead } from './heads.js';
import { buildOf } from './builds.js';

// Esqueleto base (unidades lógicas, origen en los pies, mirando a +x)
const SK = {
  shoulderF: [7, -45], shoulderB: [-7, -46],
  hipF: [6, -24], hipB: [-6, -24],
  upper: 13, fore: 12, thigh: 11, shin: 10,
  head: [3, -88], headR: 40,
};

/** Desplaza un hombro o cadera hacia fuera según la complexión. */
const spread = (pt, d) => [pt[0] + Math.sign(pt[0]) * d, pt[1]];

function limb(o, a1, a2, l1, l2, st) {
  const jx = o[0] + Math.sin(a1) * l1 * st;
  const jy = o[1] + Math.cos(a1) * l1 * st;
  return [jx, jy, jx + Math.sin(a1 + a2) * l2 * st, jy + Math.cos(a1 + a2) * l2 * st];
}

function strokeLimb(ctx, o, pts, w, c1, c2) {
  const [jx, jy, ex, ey] = pts;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = w + 5;
  ctx.beginPath();
  ctx.moveTo(o[0], o[1]);
  ctx.lineTo(jx, jy);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.lineWidth = w;
  ctx.strokeStyle = c2;
  ctx.beginPath();
  ctx.moveTo(jx, jy);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.strokeStyle = c1;
  ctx.beginPath();
  ctx.moveTo(o[0], o[1]);
  ctx.lineTo(jx, jy);
  ctx.stroke();
}

/** Las tres franjas del chándal (body.tracksuit = su color) a lo largo de una manga o pernera. */
function drawStripes(ctx, o, [jx, jy, ex, ey], w, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = w * 0.11;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  for (const k of [-0.27, 0, 0.27]) {
    // cada franja, desplazada de lado respecto a cada tramo
    const side = (x0, y0, x1, y1) => {
      const len = Math.hypot(x1 - x0, y1 - y0) || 1;
      return [(-(y1 - y0) / len) * w * k, ((x1 - x0) / len) * w * k];
    };
    const [ax, ay] = side(o[0], o[1], jx, jy);
    const [bx, by] = side(jx, jy, ex, ey);
    ctx.beginPath();
    ctx.moveTo(o[0] + ax, o[1] + ay);
    ctx.lineTo(jx + (ax + bx) / 2, jy + (ay + by) / 2);
    ctx.lineTo(ex + bx, ey + by);
    ctx.stroke();
  }
  ctx.restore();
}

/** Tatuajes sobre un brazo o una pierna (body.tattoos = color de la tinta). */
function inkLimb(ctx, o, pts, w, ink, skipUpper = false) {
  const [jx, jy, ex, ey] = pts;
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineCap = 'round';
  const segs = skipUpper ? [[jx, jy, ex, ey]] : [[o[0], o[1], jx, jy], [jx, jy, ex, ey]];
  for (const [x0, y0, x1, y1] of segs) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * w * 0.42;
    const ny = (dx / len) * w * 0.42;
    // bandas y un rombo en medio
    ctx.lineWidth = 1.4;
    for (const k of [0.22, 0.78]) {
      const cx = x0 + dx * k;
      const cy = y0 + dy * k;
      ctx.beginPath();
      ctx.moveTo(cx - nx, cy - ny);
      ctx.lineTo(cx + nx, cy + ny);
      ctx.stroke();
    }
    const mx = x0 + dx * 0.5;
    const my = y0 + dy * 0.5;
    const ux = (dx / len) * w * 0.3;
    const uy = (dy / len) * w * 0.3;
    ctx.beginPath();
    ctx.moveTo(mx - ux, my - uy);
    ctx.lineTo(mx + nx * 0.7, my + ny * 0.7);
    ctx.lineTo(mx + ux, my + uy);
    ctx.lineTo(mx - nx * 0.7, my - ny * 0.7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawArm(ctx, o, a, st, body) {
  const pts = limb(o, a[0], a[1], SK.upper, SK.fore, st);
  const { arm } = buildOf(body);
  // sin mangas: la camiseta de baloncesto o body.sleeveless
  const sleeve = body.detail === 'basket' || body.sleeveless ? body.skin : body.shirt;
  strokeLimb(ctx, o, pts, 9 * arm, sleeve, body.tracksuit ? body.shirt : body.skin);
  if (body.tracksuit) drawStripes(ctx, o, pts, 9 * arm, body.tracksuit);
  if (body.tattoos) inkLimb(ctx, o, pts, 9 * arm, body.tattoos);
  const r = 9.5 * (1 + (arm - 1) * 0.35) * (1 + (st - 1) * 0.3);
  ctx.beginPath();
  ctx.arc(pts[2], pts[3], r, 0, Math.PI * 2);
  ctx.fillStyle = body.gloves;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pts[2] - r * 0.3, pts[3] - r * 0.35, r * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fill();
}

/** Alargamiento extra de las piernas (body.legs: 1 = normal). */
const legExtra = (body) => (body.legs || 1) - 1;

/** Media de fútbol (body.socks) desde media espinilla, con su vuelta (body.sockTrim). */
function drawSock(ctx, [jx, jy, ex, ey], w, body) {
  const at = (k) => [jx + (ex - jx) * k, jy + (ey - jy) * k];
  ctx.lineCap = 'butt';
  for (const [from, to, c] of [[0.34, 1, body.socks], [0.34, 0.5, body.sockTrim || body.socks]]) {
    ctx.lineWidth = w;
    ctx.strokeStyle = c;
    ctx.beginPath();
    ctx.moveTo(...at(from));
    ctx.lineTo(...at(to));
    ctx.stroke();
  }
  ctx.lineCap = 'round';
}

/** Rodillera (body.kneeBrace = color) o, si se ha quitado la rótula (body.kneeGone), el hueco. */
function drawKnee(ctx, [jx, jy], w, body) {
  ctx.lineWidth = 2;
  ctx.strokeStyle = OUTLINE;
  ctx.beginPath();
  ctx.arc(jx, jy, w * 0.72, 0, Math.PI * 2);
  ctx.fillStyle = body.kneeGone ? '#2b1020' : body.kneeBrace;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  if (body.kneeGone) {
    // aspa de esparadrapo sobre el hueco
    for (const s of [-1, 1]) {
      ctx.moveTo(jx - w * 0.5, jy - s * w * 0.5);
      ctx.lineTo(jx + w * 0.5, jy + s * w * 0.5);
    }
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#f4e3c8';
  } else {
    ctx.arc(jx, jy, w * 0.32, 0, Math.PI * 2);
    ctx.lineWidth = 1.4;
  }
  ctx.stroke();
}

/** Muñón de la pierna arrancada (body.legGone): un tocón con la costura de la rodilla de goma. */
function drawStump(ctx, o, w, body) {
  ctx.lineCap = 'round';
  for (const [lw, c] of [[w + 5, OUTLINE], [w, body.shorts]]) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = c;
    ctx.beginPath();
    ctx.moveTo(o[0], o[1]);
    ctx.lineTo(o[0] - 1, o[1] + 6);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(o[0] - 1, o[1] + 9, w * 0.46, w * 0.3, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#f7e9d4';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(o[0] - 1, o[1] + 9, w * 0.13, 0, Math.PI * 2);
  ctx.fillStyle = '#c9ad85';
  ctx.fill();
}

function drawLeg(ctx, o, a, st, body, steel = false, front = false) {
  const pts = limb(o, a[0], a[1], SK.thigh, SK.shin, st + legExtra(body));
  strokeLimb(ctx, o, pts, 10 * buildOf(body).leg, body.shorts, body.tracksuit ? body.shorts : body.skin);
  if (body.tracksuit) drawStripes(ctx, o, pts, 10 * buildOf(body).leg, body.tracksuit);
  if (body.tattoos) inkLimb(ctx, o, pts, 10 * buildOf(body).leg, body.tattoos, true);
  if (body.socks) drawSock(ctx, pts, 10 * buildOf(body).leg, body);
  if (front && (body.kneeBrace || body.kneeGone)) drawKnee(ctx, pts, 10 * buildOf(body).leg, body);
  if (steel) {
    // rodillera de acero, con brillo
    ctx.lineCap = 'round';
    for (const [w, c] of [[20, OUTLINE], [15, '#8794a3']]) {
      ctx.lineWidth = w;
      ctx.strokeStyle = c;
      ctx.beginPath();
      ctx.moveTo((o[0] + pts[0]) / 2, (o[1] + pts[1]) / 2);
      ctx.lineTo(pts[0], pts[1]);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(pts[0], pts[1], 15, 0, Math.PI * 2);
    ctx.fillStyle = '#c3ced9';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(pts[0] - 4, pts[1] - 6, 6, 3.2, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
  }
  const k = 1 + (st - 1) * 0.16;
  ctx.save();
  ctx.translate(pts[2], pts[3]);
  ctx.rotate(-(a[0] + a[1]));
  ctx.scale(k, k);
  ctx.beginPath();
  ctx.ellipse(4, 2, 12, 7.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = body.shoes;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-5, 6.5);
  ctx.lineTo(13, 6.5);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Contorno de la camiseta: pecho arriba, cintura abajo y barriga hacia delante. */
function shirtPath(ctx, hw, ww, belly) {
  const top = -58;
  const bot = -28 + belly * 0.4;
  const r = 9;
  ctx.beginPath();
  ctx.moveTo(-hw + r, top);
  ctx.lineTo(hw - r, top);
  ctx.quadraticCurveTo(hw, top, hw, top + r);
  if (belly) ctx.bezierCurveTo(hw + belly * 0.4, -48, ww + belly * 1.3, -36, ww, bot - 2);
  else ctx.lineTo(ww, bot - r);
  ctx.quadraticCurveTo(ww, bot, ww - r, bot);
  ctx.lineTo(-ww + r, bot);
  ctx.quadraticCurveTo(-ww, bot, -ww, bot - (belly ? 4 : r));
  if (belly) ctx.bezierCurveTo(-ww - belly * 0.5, -38, -hw, -48, -hw, top + r);
  else ctx.lineTo(-hw, top + r);
  ctx.quadraticCurveTo(-hw, top, -hw + r, top);
  ctx.closePath();
}

function drawTorso(ctx, body, facing = 1) {
  const b = buildOf(body);
  const w = 18 * (body.width || 1);
  const hw = w * b.chest; // pecho
  const ww = w * b.waist; // cintura
  const full = Math.max(hw, ww) + b.belly; // anchura que cubre todo el torso
  ctx.lineWidth = 3;
  ctx.strokeStyle = OUTLINE;
  roundRect(ctx, -ww, -36, ww * 2, 16, 6);
  ctx.fillStyle = body.shorts;
  ctx.fill();
  ctx.stroke();
  shirtPath(ctx, hw + 1, ww + 1, b.belly);
  ctx.fillStyle = body.shirt;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // detalle del pecho
  ctx.fillStyle = body.detailColor || 'rgba(255,255,255,0.85)';
  switch (body.detail) {
    case 'stripe':
      ctx.fillRect(-full, -42, full * 2, 5);
      break;
    case 'bolt':
      ctx.beginPath();
      [[4, -53], [-3, -43], [2, -43], [-2, -33], [8, -46], [3, -46]].forEach(([x, y]) => ctx.lineTo(x + 2, y + 1));
      ctx.closePath();
      ctx.fill();
      break;
    case 'star':
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 3.2 : 7.5;
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        ctx.lineTo(3 + Math.cos(a) * r, -42 + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      break;
    case 'flame':
      ctx.beginPath();
      ctx.moveTo(3, -52);
      ctx.quadraticCurveTo(11, -42, 4, -34);
      ctx.quadraticCurveTo(-5, -38, -1, -45);
      ctx.quadraticCurveTo(2, -44, 3, -52);
      ctx.fill();
      break;
    case 'hoodie': {
      // sudadera con capucha: forro de color en el cuello, cordones y bolsillo canguro
      ctx.beginPath();
      ctx.moveTo(-9, -57);
      ctx.quadraticCurveTo(4, -44, 17, -57);
      ctx.lineTo(13, -57);
      ctx.quadraticCurveTo(4, -49, -5, -57);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = body.detailColor;
      ctx.lineWidth = 1.8;
      for (const x of [1, 7]) {
        ctx.beginPath();
        ctx.moveTo(x, -51);
        ctx.lineTo(x + (x < 4 ? -1 : 1), -40);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-ww + 3, -27);
      ctx.lineTo(-ww + 6, -35);
      ctx.lineTo(ww - 6, -35);
      ctx.lineTo(ww - 3, -27);
      ctx.stroke();
      break;
    }
    case 'trackJacket': {
      // chaqueta de chándal con cremallera, riñonera cruzada al pecho y cadenón (detailColor).
      // La cabezota tapa el cuello: todo va bajo para que se vea
      ctx.strokeStyle = body.tracksuit || '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(4, -52);
      ctx.lineTo(4, -27);
      ctx.stroke();
      ctx.lineCap = 'round';
      // correa desde el hombro de delante y la riñonera sobre las costillas de atrás
      for (const [width, color] of [[6, OUTLINE], [3.6, '#565b6b']]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(hw - 2, -52);
        ctx.lineTo(-hw, -30);
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(-6, -35);
      ctx.rotate(-0.5);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2;
      roundRect(ctx, -10, -6, 20, 12, 6);
      ctx.fillStyle = '#565b6b';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-6, -1.5);
      ctx.lineTo(6, -1.5);
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.restore();
      // cadena de oro con medallón, por encima de todo
      for (const [width, color] of [[5.8, OUTLINE], [3.4, body.detailColor]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(-4, -50);
        ctx.quadraticCurveTo(8, -13, 16, -50);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(7, -31.5, 3.8, 0, Math.PI * 2);
      ctx.fillStyle = body.detailColor;
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
      break;
    }
    case 'crew':
      // sudadera lisa de cuello redondo, con el ribete del cuello
      ctx.strokeStyle = body.detailColor || 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-8, -57);
      ctx.quadraticCurveTo(4, -45, 16, -57);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-full, -31);
      ctx.lineTo(full, -31);
      ctx.stroke();
      break;
    case 'straps':
      // jersey de punto y tirantes de mochila
      ctx.strokeStyle = 'rgba(255,255,255,0.13)';
      ctx.lineWidth = 1.5;
      for (const y of [-52, -47, -42, -37, -32]) {
        ctx.beginPath();
        ctx.moveTo(-full, y);
        ctx.lineTo(full, y);
        ctx.stroke();
      }
      ctx.fillStyle = body.detailColor;
      ctx.fillRect(-hw + 3, -57, 6, 28);
      ctx.fillRect(hw - 8, -57, 6, 28);
      break;
    case 'cross': {
      // americana, camisa blanca abierta y colgante de cruz
      const tri = (c, pts) => {
        ctx.beginPath();
        pts.forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.closePath();
        ctx.fillStyle = c;
        ctx.fill();
      };
      tri('#f4f7fb', [[-8, -57], [16, -57], [5, -30], [3, -30]]);
      tri(body.skin, [[-2, -57], [10, -57], [4, -40]]);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(1.5, -47, 5, 12);
      ctx.fillRect(-1, -44.5, 10, 5);
      ctx.fillStyle = body.detailColor;
      ctx.fillRect(2.8, -46, 2.4, 10);
      ctx.fillRect(0.2, -43.2, 7.6, 2.4);
      break;
    }
    case 'blazer': {
      // americana abierta y camisa blanca con el cuello desabrochado
      const tri = (c, pts) => {
        ctx.beginPath();
        pts.forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.closePath();
        ctx.fillStyle = c;
        ctx.fill();
      };
      tri('#f4f7fb', [[-8, -57], [16, -57], [8, -24], [0, -24]]);
      tri(body.skin, [[-1, -57], [9, -57], [4, -44]]);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(4, -44);
      ctx.lineTo(4, -24);
      ctx.stroke();
      if (body.detailColor) {
        tri(body.detailColor, [[-8, -57], [-3, -57], [2, -36], [-2, -40]]);
        tri(body.detailColor, [[16, -57], [11, -57], [6, -36], [10, -40]]);
      }
      break;
    }
    case 'beca': {
      // camisa, corbata y beca de graduación en V
      const tri = (c, pts) => {
        ctx.beginPath();
        pts.forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.closePath();
        ctx.fillStyle = c;
        ctx.fill();
      };
      tri('#ffffff', [[-5, -57], [13, -57], [4, -40]]);
      tri(body.tieColor || '#17131c', [[2, -57], [6, -57], [7, -43], [4, -38], [1, -43]]);
      tri(body.detailColor, [[-hw + 2, -57], [-5, -57], [4, -38], [13, -57], [hw - 2, -57], [4, -30]]);
      break;
    }
    case 'tattoos': {
      // sin camiseta: pectorales, abdominales y tatuajes por todo el torso
      const ink = body.tattoos || '#2b3340';
      ctx.strokeStyle = 'rgba(70,35,20,0.35)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-hw + 4, -46);
      ctx.quadraticCurveTo(-4, -42, 3, -47);
      ctx.quadraticCurveTo(10, -42, hw - 3, -46);
      ctx.moveTo(3, -45);
      ctx.lineTo(3, -30);
      ctx.moveTo(-3, -39);
      ctx.lineTo(9, -39);
      ctx.moveTo(-3, -34);
      ctx.lineTo(9, -34);
      ctx.stroke();
      ctx.strokeStyle = ink;
      ctx.fillStyle = ink;
      ctx.lineWidth = 1.6;
      // alas sobre el pecho
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(3 + s * 2, -54);
        ctx.quadraticCurveTo(3 + s * 10, -58, 3 + s * (hw - 1), -52);
        ctx.moveTo(3 + s * 3, -52);
        ctx.quadraticCurveTo(3 + s * 9, -54, 3 + s * (hw - 4), -49);
        ctx.moveTo(3 + s * 4, -50);
        ctx.quadraticCurveTo(3 + s * 8, -51, 3 + s * (hw - 8), -47);
        ctx.stroke();
      }
      // rosa en el costado y letras en la tripa
      ctx.beginPath();
      ctx.arc(-hw + 7, -38, 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-hw + 7, -38, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-hw + 7, -35);
      ctx.lineTo(-hw + 9, -30);
      ctx.stroke();
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let x = -ww + 5; x < ww - 4; x += 3.5) {
        ctx.moveTo(x, -31);
        ctx.lineTo(x + 1.5, -29);
      }
      ctx.stroke();
      // estrella en el hombro
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rr = i % 2 ? 1.4 : 3.2;
        const an = (i / 10) * Math.PI * 2 - Math.PI / 2;
        ctx.lineTo(hw - 5 + Math.cos(an) * rr, -40 + Math.sin(an) * rr);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'football': {
      // camiseta de fútbol: franjas en los costados, cuello, hombros rayados y dorsal
      const trim = body.detailColor || '#a4163a';
      ctx.fillStyle = trim;
      for (const s of [-1, 1]) ctx.fillRect(s > 0 ? hw - 5 : -hw, -60, 5, 38);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = trim;
      for (const s of [-1, 1]) {
        for (const d of [0, 3.5, 7]) {
          ctx.beginPath();
          ctx.moveTo(4 + s * (11 + d), -59);
          ctx.lineTo(4 + s * (20 + d), -48);
          ctx.stroke();
        }
      }
      ctx.beginPath();
      ctx.moveTo(-6, -59);
      ctx.quadraticCurveTo(4, -45, 14, -59);
      ctx.fillStyle = body.skin;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.fillStyle = trim;
      ctx.fillRect(-full, -31, full * 2, 2.5);
      if (body.number != null) {
        // el dorsal no se voltea al mirar a la izquierda
        ctx.save();
        ctx.translate(4, -38);
        ctx.scale(facing, 1);
        ctx.font = '900 12px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(body.number, 0, 0);
        ctx.restore();
      }
      break;
    }
    case 'basket': {
      // camiseta de tirantes: sisas y cuello en pico ribeteados, franja abajo y dorsal
      const trim = body.detailColor || '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = trim;
      ctx.fillStyle = body.skin;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(s * (hw + 3), -52, 8, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-6, -59);
      ctx.lineTo(4, -45);
      ctx.lineTo(14, -59);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = trim;
      ctx.fillRect(-full, -31, full * 2, 2);
      if (body.number != null) {
        // el dorsal no se voltea al mirar a la izquierda
        ctx.save();
        ctx.translate(4, -37);
        ctx.scale(facing, 1);
        ctx.font = '900 13px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = OUTLINE;
        ctx.strokeText(body.number, 0, 0);
        ctx.fillText(body.number, 0, 0);
        ctx.restore();
      }
      break;
    }
    case 'overalls': {
      // ropa de campo: camisa de cuadros y peto vaquero con tirantes
      ctx.lineWidth = 2;
      for (const [off, c] of [[0, 'rgba(0,0,0,0.3)'], [4, 'rgba(255,255,255,0.35)']]) {
        ctx.strokeStyle = c;
        ctx.beginPath();
        for (let x = -full - 2 + off; x < full; x += 8) {
          ctx.moveTo(x, -60);
          ctx.lineTo(x, -24);
        }
        for (let y = -56 + off; y < -26; y += 8) {
          ctx.moveTo(-full, y);
          ctx.lineTo(full, y);
        }
        ctx.stroke();
      }
      const denim = body.detailColor;
      ctx.fillStyle = denim;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.5;
      // tirantes, pechera y cintura
      for (const x of [-hw + 3, hw - 8]) {
        ctx.fillRect(x, -60, 5, 22);
        ctx.strokeRect(x, -60, 5, 22);
      }
      roundRect(ctx, -hw + 3, -43, hw * 2 - 6, 16, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-full, -33, full * 2, 12);
      // bolsillo y botones
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-3, -39, 12, 7);
      ctx.fillStyle = '#ffd23f';
      for (const x of [-hw + 5.5, hw - 5.5]) {
        ctx.beginPath();
        ctx.arc(x, -40, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'trap': {
      // cantante de trap: chaqueta acolchada abierta, camiseta debajo y cadenón con medallón
      const gold = body.detailColor || '#ffd23f';
      ctx.fillStyle = body.innerColor || '#f4f6f8';
      ctx.beginPath();
      ctx.moveTo(-7, -60);
      ctx.lineTo(15, -60);
      ctx.lineTo(9, -24);
      ctx.lineTo(-1, -24);
      ctx.fill();
      // costuras del acolchado
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.5;
      for (const y of [-47, -40, -33]) {
        ctx.beginPath();
        ctx.moveTo(-full, y);
        ctx.lineTo(-4, y + 1);
        ctx.moveTo(12, y + 1);
        ctx.lineTo(full, y);
        ctx.stroke();
      }
      for (const [w, c] of [[5, OUTLINE], [3, gold]]) {
        ctx.strokeStyle = c;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(-9, -57);
        ctx.quadraticCurveTo(-3, -34, 4, -35);
        ctx.quadraticCurveTo(11, -34, 17, -57);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(4, -34, 5, 0, Math.PI * 2);
      ctx.fillStyle = gold;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(4, -34, 1.8, 0, Math.PI * 2);
      ctx.fillStyle = '#fff6c2';
      ctx.fill();
      break;
    }
    case 'necklace': {
      // dos cadenas finas, la larga con una estrella
      ctx.strokeStyle = body.detailColor;
      ctx.lineWidth = 1.5;
      for (const [w, d] of [[9, -46], [12, -37]]) {
        ctx.beginPath();
        ctx.moveTo(4 - w, -58);
        ctx.quadraticCurveTo(4, d * 2 + 58, 4 + w, -58);
        ctx.stroke();
      }
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 1.7 : 4.2;
        const an = (i / 10) * Math.PI * 2 - Math.PI / 2;
        ctx.lineTo(4 + Math.cos(an) * r, -35 + Math.sin(an) * r);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'ringChain':
      // jersey de punto con cuello redondo y cadena dorada con un aro colgando
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-8, -57);
      ctx.quadraticCurveTo(4, -48, 16, -57);
      ctx.stroke();
      ctx.strokeStyle = body.detailColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-4, -57);
      ctx.quadraticCurveTo(4, -38, 12, -57);
      ctx.stroke();
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(4, -43, 4.2, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'pharmacyCoat':
      // bata de farmacia abierta sobre camisa (detailColor) y corbata, con la cruz verde
      ctx.beginPath();
      [[-8, -58], [16, -58], [8, -26], [1, -26]].forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = body.tieColor || '#151018';
      ctx.beginPath();
      [[2, -55], [7, -55], [6.5, -34], [4.5, -29], [2.5, -34]].forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1fae5b';
      ctx.fillRect(-12.5, -48, 4, 12);
      ctx.fillRect(-16.5, -44, 12, 4);
      break;
    case 'labcoat':
      // bata abierta sobre el pijama de hospital (detailColor) y fonendo al cuello
      ctx.beginPath();
      [[-8, -58], [16, -58], [8, -26], [1, -26]].forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = '#2b2f3a';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, -57);
      ctx.quadraticCurveTo(-6, -40, 2, -40);
      ctx.quadraticCurveTo(10, -40, 13, -57);
      ctx.moveTo(2, -40);
      ctx.quadraticCurveTo(1, -32, 9, -34);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(10, -34, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#d9dee6';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.stroke();
      break;
    case 'vest': {
      // chaleco acolchado abierto (detailColor) sobre camisa con el cuello desabrochado
      const side = (pts) => {
        ctx.beginPath();
        pts.forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.closePath();
        ctx.fillStyle = body.detailColor;
        ctx.fill();
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      };
      side([[-full - 2, -60], [-5, -60], [1, -44], [1, -22], [-full - 2, -22]]);
      side([[full + 2, -60], [13, -60], [7, -44], [7, -22], [full + 2, -22]]);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.3;
      for (const y of [-49, -42, -35]) {
        ctx.beginPath();
        ctx.moveTo(-full, y);
        ctx.lineTo(0, y);
        ctx.moveTo(8, y);
        ctx.lineTo(full, y);
        ctx.stroke();
      }
      ctx.fillStyle = body.skin;
      ctx.beginPath();
      [[0, -58], [8, -58], [4, -49]].forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.fill();
      break;
    }
    case 'heart':
      ctx.beginPath();
      ctx.moveTo(3, -36);
      ctx.bezierCurveTo(-8, -44, -3, -52, 3, -46);
      ctx.bezierCurveTo(9, -52, 14, -44, 3, -36);
      ctx.fill();
      break;
  }
  ctx.restore();
  shirtPath(ctx, hw + 1, ww + 1, b.belly);
  ctx.lineWidth = 3;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
}

/** Dibuja el cuerpo completo en el origen (pies en 0,0). */
function drawBody(ctx, f) {
  const p = f.pose;
  const body = f.look.body;
  const s = body.scale || 1;
  const build = buildOf(body);
  const shoulderF = spread(SK.shoulderF, build.shoulder);
  const shoulderB = spread(SK.shoulderB, build.shoulder);
  const hipF = spread(SK.hipF, build.hip);
  const hipB = spread(SK.hipB, build.hip);
  ctx.save();
  ctx.scale(f.facing * s * p.sx, s * p.sy);

  const legF = limb(hipF, p.lf[0], p.lf[1], SK.thigh, SK.shin, p.lsF + legExtra(body));
  const legB = limb(hipB, p.lb[0], p.lb[1], SK.thigh, SK.shin, p.lsB + legExtra(body));
  // El pie más bajo se apoya en el suelo (salvo en el aire o tumbado)
  let ground = f.onGround ? 0 : -legExtra(body) * (SK.thigh + SK.shin);
  if (f.onGround) {
    const lowest = Math.max(f.legStretchT > 0 ? -Infinity : legF[3], body.legGone ? -Infinity : legB[3]) + 6;
    ground = -lowest * Math.max(0, 1 - Math.abs(p.rot) * 1.2);
  }
  // a la pata coja: bota a cada paso
  const hop = body.legGone && f.onGround ? Math.abs(Math.sin(f.animT * 13)) * 6 : 0;
  ctx.translate(0, p.dy + ground - hop);
  ctx.translate(0, -24);
  ctx.rotate(p.rot);
  ctx.translate(0, 24);

  const torso = () => {
    ctx.translate(0, -24);
    ctx.rotate(p.lean);
    ctx.translate(0, 24);
  };

  ctx.save();
  torso();
  drawArm(ctx, shoulderB, p.ab, p.asB, body);
  ctx.restore();

  if (body.legGone) drawStump(ctx, hipB, 10 * buildOf(body).leg, body);
  else drawLeg(ctx, hipB, p.lb, p.lsB, body);
  // sin rótula mientras la tiene rodando por el campo (f.kneeOutT, lo refresca el especial)
  const frontBody = f.kneeOutT > 0 ? { ...body, kneeGone: true } : body;
  // con la pierna delantera estirada fuera (f.legStretchT, lo refresca el especial) no se dibuja
  if (f.legStretchT <= 0) drawLeg(ctx, hipF, p.lf, p.lsF, frontBody, body.steelKnee, true);

  ctx.save();
  torso();
  drawTorso(ctx, body, f.facing);
  ctx.save();
  ctx.translate(SK.head[0] + p.headX, SK.head[1] + p.headY);
  ctx.rotate(p.headTilt);
  drawHead(ctx, f.look, SK.headR, f.expression(), f.animT, f.facing);
  ctx.restore();
  const a = f.action;
  if (a?.handler?.prop) {
    const hand = limb(shoulderF, p.af[0], p.af[1], SK.upper, SK.fore, p.asF);
    ctx.save();
    ctx.translate(hand[2], hand[3]);
    ctx.rotate(Math.PI / 2 - p.af[0] - p.af[1]);
    a.handler.prop(ctx, f, a, a.sp);
    ctx.restore();
  }
  drawArm(ctx, shoulderF, p.af, p.asF, body);
  ctx.restore();

  ctx.restore();
}

// Lienzo auxiliar para el destello blanco al recibir un golpe
let off = null;
let octx = null;
const OFF = { size: 380, ox: 190, oy: 300, res: 2 };

function drawFlashed(ctx, f, color = 'rgba(255,255,255,0.9)') {
  if (!off) {
    off = document.createElement('canvas');
    off.width = off.height = OFF.size * OFF.res;
    octx = off.getContext('2d');
  }
  octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.globalCompositeOperation = 'source-over';
  octx.clearRect(0, 0, off.width, off.height);
  octx.setTransform(OFF.res, 0, 0, OFF.res, OFF.ox * OFF.res, OFF.oy * OFF.res);
  drawBody(octx, f);
  octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.globalCompositeOperation = 'source-atop';
  octx.fillStyle = color;
  octx.fillRect(0, 0, off.width, off.height);
  ctx.drawImage(off, -OFF.ox, -OFF.oy, OFF.size, OFF.size);
}

/** El luchador cubierto de un color (chamuscado, verde de pringue, silueta...). */
export function drawFighterTinted(ctx, f, color) {
  ctx.save();
  ctx.translate(f.x, f.y);
  drawFlashed(ctx, f, f.flashT > 0 ? undefined : color);
  ctx.restore();
}

export function drawFighter(ctx, f) {
  if (f.ridingT > 0 && f.state !== 'ko') return; // lo pinta su montura
  ctx.save();
  ctx.translate(f.x, f.y);
  if (f.flashT > 0) drawFlashed(ctx, f);
  else drawBody(ctx, f);
  ctx.restore();

  // blancazo: espiral verdosa que gira despacio sobre la cabeza
  if (f.paleT > 0 && f.state !== 'ko') {
    const b = f.cfg.body;
    const top = (88 + 40 * (f.cfg.head.size || 1) + ((b.legs || 1) - 1) * 21) * (b.scale || 1);
    ctx.save();
    ctx.translate(f.x, f.y - top - 18);
    ctx.rotate(-f.animT * 3);
    ctx.globalAlpha = Math.min(1, f.paleT * 3);
    ctx.lineCap = 'round';
    for (const [w, c] of [[6, OUTLINE], [3, '#d9f5c4']]) {
      ctx.lineWidth = w;
      ctx.strokeStyle = c;
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * Math.PI * 4;
        const rr = 2 + i * 0.4;
        ctx.lineTo(Math.cos(a) * rr * 1.5, Math.sin(a) * rr * 0.6);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // estrellitas de K.O. (tumbado) o de mareo (girando sobre la cabeza)
  const ko = f.state === 'ko' && f.onGround;
  const dizzy = f.dizzyT > 0 && f.state !== 'ko';
  if (ko || dizzy) {
    const b = f.cfg.body;
    const top = (88 + 40 * (f.cfg.head.size || 1) + ((b.legs || 1) - 1) * 21) * (b.scale || 1);
    const cx = ko ? f.x - f.facing * 66 : f.x;
    const cy = ko ? -96 : f.y - top - 22;
    for (let i = 0; i < 3; i++) {
      const a = f.animT * (ko ? 4 : 6) + (i * Math.PI * 2) / 3;
      const x = cx + Math.cos(a) * 30;
      const y = cy + Math.sin(a) * 8;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.beginPath();
      for (let j = 0; j < 10; j++) {
        const r = j % 2 ? 3 : 7;
        const b = (j / 10) * Math.PI * 2;
        ctx.lineTo(Math.cos(b) * r, Math.sin(b) * r);
      }
      ctx.closePath();
      ctx.fillStyle = '#ffd23f';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
      ctx.restore();
    }
  }
}

/** Sombra en el suelo y aura cuando el especial está cargado. */
export function drawShadow(ctx, f) {
  const k = Math.max(0.35, 1 - -f.y / 320);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(f.x, 3, 36 * k, 8 * k, 0, 0, Math.PI * 2);
  ctx.fill();
  if (f.energy >= 100 && f.state !== 'ko') {
    const pulse = 0.5 + Math.sin(f.animT * 8) * 0.25;
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = f.cfg.special.fx?.color || f.cfg.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(f.x, 3, 46, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

// Lienzo lógico en el que cabe cualquier luchador celebrando (salta y abre los brazos, con
// cualquier atuendo). Los pies van a 14 del borde inferior. El CSS usa estas mismas medidas.
export const POSE_BOX = { w: 352, h: 350 };

/** Dibuja un personaje posando (menús, retratos de cuerpo entero). */
export function drawFighterPreview(ctx, f, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  drawBody(ctx, f);
  ctx.restore();
}
