// Animación de arranque, tras el splash del logo: dos cabezas se dan un cabezazo, explota y se
// desvela el inicio. Es un canvas propio por encima de todo; el juego ya corre debajo.
// Un toque o una tecla la saltan; con «reducir movimiento» no sale.
import { drawHead } from '../characters/heads.js';
import { tr } from '../i18n/index.js';

const BG = '#160a35'; // el mismo fondo que el splash nativo
const INK = '#1a1026';
// tiempos (s)
const LLEGAN = 0.65; // entran desde los lados
const CARGAN = 1.0; // se echan atrás
const CHOQUE = 1.2; // cabezazo
const CUBRE = 1.85; // la explosión llena la pantalla
const FIN = 2.45; // fundido terminado

const easeOut = (x) => 1 - (1 - x) ** 3;
const easeIn = (x) => x * x * x;
const clamp = (x) => Math.max(0, Math.min(1, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));

/** Espera a que carguen las fotos (como mucho `ms`); si no, se dibuja la cabeza de respaldo. */
function cargar(cfgs, ms) {
  const fotos = cfgs.filter((c) => c.head?.type === 'image').map((c) => new Promise((ok) => {
    const img = new Image();
    img.onload = img.onerror = ok;
    img.src = c.head.src;
  }));
  const letra = document.fonts?.load('4rem Bangers').catch(() => {}) || Promise.resolve();
  return Promise.race([Promise.all([...fotos, letra]), new Promise((ok) => setTimeout(ok, ms))]);
}

/** Lanza la animación con dos luchadores de `roster` al azar. `done` se llama al acabar. */
export function playIntroClash(roster, done = () => {}) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || roster.length < 2) return done();
  const con = roster.filter((c) => c.head?.type === 'image');
  const lista = con.length >= 2 ? con : roster;
  const a = lista[Math.floor(Math.random() * lista.length)];
  let b = a;
  while (b === a) b = lista[Math.floor(Math.random() * lista.length)];

  const cv = document.createElement('canvas');
  cv.className = 'intro-clash';
  cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  let W = 0;
  let H = 0;
  const medir = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.width = Math.round(innerWidth * dpr);
    H = cv.height = Math.round(innerHeight * dpr);
  };
  medir();
  addEventListener('resize', medir);
  // mientras cargan las fotos, el fondo del splash
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);

  let t = 0;
  let last = 0;
  const quieto = Number(new URLSearchParams(location.search).get('cabezazo') || -1);
  let saltar = -1; // instante en que se pidió saltar
  let acabado = false;
  let chispas = null;
  const salta = () => {
    if (saltar < 0) saltar = t;
  };
  cv.addEventListener('pointerdown', salta);
  addEventListener('keydown', salta);

  const terminar = () => {
    if (acabado) return;
    acabado = true;
    removeEventListener('resize', medir);
    removeEventListener('keydown', salta);
    cv.remove();
    done();
  };

  function explotar(cx, cy, u) {
    chispas = [];
    for (let i = 0; i < 70; i++) {
      const ang = Math.random() * Math.PI * 2;
      const v = u * (4 + Math.random() * 14);
      chispas.push({
        x: cx, y: cy, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - u * 2,
        s: u * (0.08 + Math.random() * 0.22),
        c: ['#fff6c2', '#ffd23f', '#ff9a2e', '#ff3d5a'][i % 4],
      });
    }
  }

  function cabeza(cfg, x, y, r, rot, lado) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    if (lado < 0) ctx.scale(-1, 1); // la de la derecha mira a la izquierda
    // sombra de contacto, para que no floten
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(r * 0.08, r * 0.12, r * 1.02, r * 1.08, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawHead(ctx, cfg, r, t > CHOQUE ? 'hurt' : 'attack', t, lado);
    ctx.restore();
  }

  function estrella(cx, cy, rIn, rOut, puntas, rot) {
    ctx.beginPath();
    for (let i = 0; i < puntas * 2; i++) {
      const rr = i % 2 ? rIn : rOut * (0.85 + 0.15 * ((i * 7) % 3));
      const ang = rot + (i * Math.PI) / puntas;
      ctx.lineTo(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr);
    }
    ctx.closePath();
  }

  function draw(dt) {
    const u = Math.min(W / 16, H / 9) / 10; // unidad: 1/10 de una franja 16:9
    const cx = W / 2;
    const cy = H * 0.5;
    const r = u * 20;
    const contacto = r * 0.82;

    // temblor tras el golpe
    const temblor = t > CHOQUE ? Math.max(0, 1 - (t - CHOQUE) / 0.5) * u * 2.2 : 0;
    ctx.setTransform(1, 0, 0, 1, (Math.random() - 0.5) * temblor, (Math.random() - 0.5) * temblor);

    // fondo: degradado y rayos que giran
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(W, H) / 2);
    g.addColorStop(0, '#3b1a78');
    g.addColorStop(1, BG);
    ctx.fillStyle = g;
    ctx.fillRect(-u * 5, -u * 5, W + u * 10, H + u * 10);
    ctx.save();
    ctx.globalAlpha = 0.12 + 0.25 * seg(t, CARGAN, CHOQUE);
    ctx.fillStyle = '#ffd23f';
    const rayos = 16;
    for (let i = 0; i < rayos; i++) {
      const a0 = t * 0.6 + (i * Math.PI * 2) / rayos;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, Math.hypot(W, H), a0, a0 + Math.PI / rayos / 1.6);
      ctx.fill();
    }
    ctx.restore();

    // posición de cada cabeza (distancia al centro) y su giro
    let d;
    let rot;
    if (t < LLEGAN) {
      d = W / 2 + r * 1.4 - (W / 2 + r * 1.4 - W * 0.27) * easeOut(seg(t, 0, LLEGAN));
      rot = 0.25 * (1 - seg(t, 0, LLEGAN));
    } else if (t < CARGAN) {
      const k = easeOut(seg(t, LLEGAN, CARGAN));
      d = W * 0.27 + r * 0.45 * k;
      rot = -0.38 * k;
    } else if (t < CHOQUE) {
      const k = easeIn(seg(t, CARGAN, CHOQUE));
      d = W * 0.27 + r * 0.45 - (W * 0.27 + r * 0.45 - contacto) * k;
      rot = -0.38 + 0.68 * k;
    } else {
      // rebotan hacia fuera girando
      const k = t - CHOQUE;
      d = contacto + u * 38 * k + u * 30 * k * k;
      rot = 0.3 - 5 * k;
    }
    const bote = t < CHOQUE ? Math.sin(t * 9) * u * 0.6 : -u * 30 * (t - CHOQUE) + u * 60 * (t - CHOQUE) ** 2;
    const esc = t > CHOQUE ? Math.max(0.2, 1 - (t - CHOQUE) * 0.7) : 1;

    // estela de velocidad en la carga
    if (t > CARGAN && t < CHOQUE) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = u * 0.6;
      ctx.lineCap = 'round';
      for (const lado of [1, -1]) {
        for (let i = 0; i < 4; i++) {
          const y = cy + (i - 1.5) * r * 0.5;
          const x = cx - lado * (d + r * 0.9);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - lado * u * (8 + i * 3), y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    cabeza(a, cx - d, cy + bote, r * esc, rot, 1);
    cabeza(b, cx + d, cy + bote, r * esc, -rot, -1);

    if (t >= CHOQUE) {
      if (!chispas) explotar(cx, cy, u);
      const k = t - CHOQUE;
      // bola de fuego en capas
      const crece = easeOut(seg(t, CHOQUE, CUBRE));
      const big = Math.hypot(W, H) * 0.62;
      const capas = [['#ff3d5a', 1], ['#ff9a2e', 0.8], ['#ffd23f', 0.6], ['#fff6c2', 0.38]];
      for (const [c, f] of capas) {
        ctx.fillStyle = c;
        estrella(cx, cy, big * f * crece * 0.86, big * f * crece, 14, k * 0.8);
        ctx.fill();
      }
      // onda expansiva
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - k / 0.45);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = u * 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, u * 6 + k * u * 140, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      // chispas
      for (const p of chispas) {
        p.x += p.vx * dt * 60;
        p.y += p.vy * dt * 60;
        p.vy += u * 0.35 * dt * 60;
        ctx.fillStyle = p.c;
        ctx.fillRect(p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
      }
      // rótulo de cómic
      const pop = k < 0.12 ? easeOut(k / 0.12) * 1.25 : 1.25 - 0.25 * seg(k, 0.12, 0.3);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.12);
      ctx.scale(pop, pop);
      ctx.font = `${Math.round(u * 24)}px Bangers, Impact, 'Arial Black', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = u * 3.6;
      ctx.strokeStyle = INK;
      ctx.strokeText(tr('combate.golpe.pum'), 0, 0);
      ctx.fillStyle = '#fff';
      ctx.fillText(tr('combate.golpe.pum'), 0, 0);
      ctx.restore();
      // destello blanco del golpe
      const flash = Math.max(0, 1 - k / 0.18);
      if (flash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${flash})`;
        ctx.fillRect(-u * 5, -u * 5, W + u * 10, H + u * 10);
      }
    }
  }

  function frame(now) {
    if (acabado) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    t += dt;
    // ?cabezazo=<s>: salta a ese instante y se queda quieta, para revisarla
    if (quieto >= 0) {
      t = quieto;
      if (!chispas && t >= CHOQUE) {
        draw(0);
        for (let s = CHOQUE; s < t; s += 1 / 60) draw(1 / 60);
      }
      draw(0);
      return requestAnimationFrame(frame);
    }
    draw(dt);
    // fundido final (o rápido si se ha saltado)
    const desde = saltar >= 0 ? Math.min(saltar, CUBRE) : CUBRE;
    const dura = saltar >= 0 ? 0.25 : FIN - CUBRE;
    const fuera = seg(t, desde, desde + dura);
    cv.style.opacity = String(1 - fuera);
    if (fuera >= 1) return terminar();
    requestAnimationFrame(frame);
  }

  cargar([a, b], 1200).then(() => requestAnimationFrame(frame));
}
