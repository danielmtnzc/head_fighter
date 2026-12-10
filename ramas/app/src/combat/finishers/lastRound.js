// REMATE DE ESCU: «La última ronda». Dentro del bar El Carmen, todo escrito a tiza: Escu
// pide ronda tras ronda, llueven pollos asados sobre el rival y la cuenta se llena de
// palotes. Luego, «¡invita él!»: lo pone boca abajo y lo sacude hasta vaciarle los bolsillos
// (monedas, billetes y la cartera) y lo deja caer de cabeza. Escu brinda con su caña.
import { Scene, scene, OUTLINE, FONT, lerp, rand, prog, ramp, backOut, pick, text, label, circle, oval, rect, face, sfx } from './scene.js';
import { tr, pj } from '../../i18n/index.js';

const RAIN = 2.6;
const RAIN_END = 4.2;
const WALK = 4.4;
const GRAB = 5.0;
const SHAKE_END = 6.4;
const CHALK = '#f4f1e6';
const BOARD = '#24382e';

function chicken(ctx, s) {
  ctx.save();
  ctx.scale(s, s);
  for (const side of [-1, 1]) {
    oval(ctx, '#b86a22', side * 20, 10, 15, 9, side * 0.7);
    rect(ctx, '#f6ead2', side * 31 - 3, 13, 6, 13, 3, 2);
  }
  oval(ctx, '#d4842c', 0, 0, 27, 20);
  oval(ctx, '#eaa94a', -7, -7, 12, 7, -0.4, 0);
  ctx.restore();
}

/** Texto a tiza: un poco tembloroso y con polvillo. */
function chalk(ctx, str, x, y, size, color = CHALK, maxW = 0, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.globalAlpha *= 0.45;
  ctx.fillStyle = color;
  if (maxW) ctx.fillText(str, 1.5, 1.5, maxW);
  else ctx.fillText(str, 1.5, 1.5);
  ctx.globalAlpha /= 0.45;
  ctx.globalAlpha *= 0.92;
  if (maxW) ctx.fillText(str, 0, 0, maxW);
  else ctx.fillText(str, 0, 0);
  ctx.restore();
}

function board(ctx, x, y, w, h) {
  rect(ctx, '#8a5a32', x - 10, y - 10, w + 20, h + 20, 6, 4);
  rect(ctx, BOARD, x, y, w, h, 2, 2);
  ctx.fillStyle = 'rgba(244,241,230,0.06)';
  ctx.fillRect(x + w * 0.1, y + h * 0.2, w * 0.5, h * 0.15);
}

class LastRound extends Scene {
  static timing = { hitAt: GRAB, winAt: 7.15 };
  static bars = false;

  constructor(match, side) {
    super(match, side);
    this.chickens = [];
    this.coins = 0;
    this.tally = 0;
  }

  camera(t) {
    if (t >= RAIN && t < WALK) return { x: this.mid + this.dir * 30, zoom: 1.12 };
    if (t >= WALK && t < this.winAt) return { x: this.l.x - this.dir * 30, zoom: 1.35, y: -30 };
    if (t >= this.winAt) return { x: lerp(this.w.x, this.l.x, 0.4), zoom: 1.3 };
    return null;
  }

  act(t) {
    const { w, l, fx, dir } = this;
    if (this.cue('chalk', 0.9)) sfx.swing();
    if (t >= 2.25 && t < WALK) this.hold(Math.floor(t * 3) % 2 ? 'callWind' : 'callGo');
    if (this.cue('order', 2.3)) {
      sfx.whistle();
      fx.text(w.x, this.headY(w) - 80, tr('remate.lastRound.otraRonda'), '#f6c445', 38, 1.2);
    }
    this.each('drop', RAIN, RAIN_END, 0.12, (i) => {
      this.chickens.push({ at: this.t, x: this.to.l + (i % 3 === 2 ? rand(-200, 200) : rand(-45, 45)), spin: rand(-7, 7), s: rand(0.8, 1.3), done: false, rest: false });
    });
    for (const c of this.chickens) {
      if (c.done || t < c.at + 0.5) continue;
      c.done = true;
      this.tally++;
      const onHead = Math.abs(c.x - l.x) < 60;
      c.rest = !onHead;
      if (onHead) this.bonk({ x: c.x, y: this.headY() - 20, color: '#eaa94a', word: pick([tr('remate.lastRound.coc'), tr('remate.lastRound.plof'), '', '']), freeze: 0, power: 1, flash: 0 });
      else {
        fx.dust(c.x, 0, 3);
        sfx.land();
      }
    }
    // va a por él
    if (t >= WALK && t < GRAB) {
      const k = ramp(t, WALK, GRAB - 0.05);
      w.x = lerp(this.to.w, l.x - dir * 48, k);
      w.walkPhase += 0.35;
      this.hold('headRun');
    }
    if (this.cue('invite', WALK)) fx.text(w.x + dir * 40, this.headY(w) - 90, tr('remate.lastRound.invitaEl'), '#ffffff', 40, 1.1);
    if (this.cue('grab', GRAB)) {
      fx.impact(l.x, -60, 2, '#f6c445');
      this.slam({ freeze: 0.25, shake: 16, flashA: 0.5 });
    }
    // boca abajo y a sacudir
    if (t >= GRAB && t < this.winAt) {
      w.x = l.x - dir * 48;
      w.facing = dir;
      this.hold(t < SHAKE_END ? 'slamUp' : 'callGo');
    }
    if (t >= GRAB && t < SHAKE_END) {
      const k = ramp(t, GRAB, GRAB + 0.25);
      this.mode = 'air';
      this.fate.rot = dir * Math.PI * k;
      this.fate.dy = -45 * k + (t > GRAB + 0.3 ? Math.sin(t * 38) * 22 : 0);
      this.fate.dx = dir * 8;
    }
    this.each('coin', GRAB + 0.35, SHAKE_END - 0.15, 0.11, (i) => {
      const x = l.x + rand(-30, 30);
      if (i % 4 === 3) {
        fx.add({ type: 'chunk', x, y: -40, vx: rand(-120, 120), vy: rand(-200, -60), rot: rand(6), vr: rand(-8, 8), life: 0.9, max: 0.9, size: 16, color: '#58b368', grav: 900 });
      } else {
        fx.add({ type: 'drop', x, y: -40, vx: rand(-160, 160), vy: rand(-260, -80), life: 0.6, max: 0.6, size: rand(5, 8), color: '#ffd23f', grav: 1400 });
      }
      this.coins++;
      sfx.coin();
      if (i % 3 === 0) fx.text(x + rand(-40, 40), -170, pick([tr('remate.lastRound.clink'), tr('remate.lastRound.clonk'), tr('remate.lastRound.tilin')]), '#ffd23f', 32, 0.5);
    });
    if (this.cue('wallet', GRAB + 0.9)) {
      fx.add({ type: 'chunk', x: l.x, y: -50, vx: dir * -80, vy: -260, rot: 0, vr: 6, life: 1, max: 1, size: 22, color: '#6b3a1f', grav: 1200 });
      fx.text(l.x, -230, tr('remate.lastRound.cartera'), '#ffffff', 40, 0.9);
    }
    if (this.cue('drop', SHAKE_END)) {
      sfx.hit(3);
      this.match.camera.shake(18);
      fx.dust(l.x, 0, 12);
      fx.text(l.x, -140, tr('remate.lastRound.pum'), '#ff3d5a', 54, 0.8);
    }
    if (t >= SHAKE_END) {
      this.mode = 'ko';
      Object.assign(this.fate, { rot: 0, dy: 0, dx: 0 });
    }
  }

  onWin() {
    this.hold('itemWind', { prop: mug });
    sfx.glass();
    sfx.win();
  }

  // ------------------------------------------------------------ bar El Carmen
  drawBackdrop(ctx, view) {
    const t = this.t;
    ctx.fillStyle = '#f0dcb4';
    ctx.fillRect(0, 0, view.w, view.h);
    this.layer(ctx, view, 0.6, () => {
      // azulejos
      for (let y = -140; y < 0; y += 28) {
        for (let x = -1400; x < 1400; x += 28) {
          ctx.fillStyle = ((x + y) / 28) % 2 ? '#6fb48c' : '#f4efe0';
          ctx.fillRect(x, y, 28, 28);
        }
      }
      rect(ctx, '#8a5a32', -1400, -152, 2800, 14, 0, 3);
      // estanterías con botellas
      for (const sx of [-1, 1]) {
        const x0 = sx * 470 - 160;
        for (const y of [-330, -250]) {
          rect(ctx, '#8a5a32', x0, y, 320, 10, 2, 3);
          for (let i = 0; i < 8; i++) {
            const bx = x0 + 18 + i * 38;
            rect(ctx, ['#3f9b4f', '#7a2a1a', '#e8b23a', '#2a4a7a'][(i + (y === -330 ? 1 : 0)) % 4], bx, y - 46, 16, 46, 4, 2);
            rect(ctx, '#f4f1e6', bx + 2, y - 30, 12, 12, 2, 0);
          }
        }
      }
      // pizarra del menú
      board(ctx, -130, -420, 260, 190);
      chalk(ctx, tr('remate.lastRound.hoy'), 0, -390, 30);
      chalk(ctx, tr('remate.lastRound.pollosAsaos'), 0, -350, 30, '#ffe45c', 230);
      chalk(ctx, tr('remate.lastRound.cana'), 0, -305, 24, CHALK, 230);
      chalk(ctx, tr('remate.lastRound.bravas'), 0, -270, 24, CHALK, 230);
      // asador de pollos
      const ax = this.dir * -330;
      rect(ctx, '#b9c0c9', ax - 80, -240, 160, 150, 8, 4);
      rect(ctx, 'rgba(255,170,80,0.55)', ax - 68, -228, 136, 126, 4, 2);
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.translate(ax, -205 + i * 40);
        ctx.rotate(t * 3 + i);
        chicken(ctx, 0.55);
        ctx.restore();
      }
      label(ctx, 'EL CARMEN', 0, -470, 40, '#c9184a');
    });
    this.layer(ctx, view, 1, () => {
      for (let x = -1500; x < 1500; x += 60) {
        for (let y = 0; y < 400; y += 60) {
          ctx.fillStyle = ((x + y) / 60) % 2 ? '#6a5a50' : '#d8cfbf';
          ctx.fillRect(x, y, 60, 60);
        }
      }
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(-1500, 0, 3000, 4);
    });
  }

  drawBack(ctx) {
    // montoncito de monedas en el suelo
    const n = Math.min(14, this.coins);
    for (let i = 0; i < n; i++) {
      const x = this.l.x + ((i * 37) % 70) - 35 + (i % 2) * 6;
      oval(ctx, '#ffd23f', x, -3 - Math.floor(i / 5) * 5, 10, 4, 0, 2);
    }
  }

  drawFront(ctx) {
    const { t } = this;
    for (const c of this.chickens) {
      if (c.done && !c.rest) continue;
      const k = prog(t, c.at, c.at + 0.5);
      const fade = 1 - prog(t, c.at + 1.3, c.at + 1.6);
      if (fade <= 0) continue;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(c.x, c.done ? -14 : lerp(-460, -14, k * k));
      ctx.rotate(c.done ? 0.2 : (t - c.at) * c.spin);
      chicken(ctx, c.s);
      ctx.restore();
    }
  }

  /** La cuenta, que se llena de palotes. */
  drawScreen(ctx, view) {
    const t = this.t;
    if (t < RAIN - 0.2 || t >= this.winAt) return;
    const k = backOut(prog(t, RAIN - 0.2, RAIN + 0.1));
    ctx.save();
    ctx.translate(30, 26);
    ctx.scale(k, k);
    ctx.rotate(-0.03);
    board(ctx, 0, 0, 230, 140);
    chalk(ctx, tr('remate.lastRound.cuenta'),115, 24, 28, '#ffe45c');
    // palotes de cinco en cinco
    ctx.strokeStyle = CHALK;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const n = Math.min(this.tally, 25);
    for (let i = 0; i < n; i++) {
      const g = Math.floor(i / 5);
      const j = i % 5;
      const gx = 18 + (g % 5) * 42;
      const gy = 56;
      ctx.beginPath();
      if (j < 4) {
        ctx.moveTo(gx + j * 8, gy);
        ctx.lineTo(gx + j * 8 + 2, gy + 30);
      } else {
        ctx.moveTo(gx - 4, gy + 26);
        ctx.lineTo(gx + 32, gy + 4);
      }
      ctx.stroke();
    }
    chalk(ctx, t >= WALK ? tr('remate.lastRound.paga', { nombre: this.l.cfg.name.toUpperCase() }) : tr('remate.lastRound.pollos', { n: this.tally }),115, 116, 24, t >= WALK ? '#ff8a7a' : CHALK, 200);
    ctx.restore();
  }

  /** La pizarra de la presentación. */
  drawIntro(ctx, view) {
    const t = this.t;
    if (t < 0.85 || t > 2.25) return;
    const k = 1 - backOut(prog(t, 0.85, 1.2));
    const out = ramp(t, 2.0, 2.25);
    const W = Math.min(640, view.w * 0.8);
    const H = 300;
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.5 - (k + out) * view.h);
    ctx.rotate(0.02);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-W * 0.3, -H / 2);
    ctx.lineTo(0, -H / 2 - 70);
    ctx.lineTo(W * 0.3, -H / 2);
    ctx.stroke();
    board(ctx, -W / 2, -H / 2, W, H);
    const fx = -W / 2 + 110;
    ctx.save();
    ctx.globalAlpha = 0.9;
    face(ctx, this.w.cfg, fx, 0, 70, 'attack', t, 1);
    ctx.restore();
    ctx.strokeStyle = CHALK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(fx, 0, 88, 0, Math.PI * 2);
    ctx.stroke();
    const tx = fx + 110 + (W / 2 - fx - 110) / 2;
    const tw = W / 2 - fx - 130;
    chalk(ctx, tr('remate.lastRound.cervezaEn'), tx, -60, 52, CHALK, tw, -0.03);
    chalk(ctx, 'EL CARMEN!', tx, 0, 52, CHALK, tw, -0.03);
    chalk(ctx, pj(this.w.cfg, 'finisher.name').toUpperCase(), tx, 70, 34, '#ffe45c', tw, -0.03);
    ctx.restore();
  }

  /** Pizarra colgada con la cuenta saldada. */
  drawTitle(ctx, view, pop) {
    const W = Math.min(500, view.w * 0.66);
    const H = 130;
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.2);
    ctx.scale(pop, pop);
    ctx.rotate(Math.sin(this.t * 3) * 0.03);
    board(ctx, -W / 2, -H / 2, W, H);
    chalk(ctx, tr('remate.lastRound.cuentaTitulo'),0, -14, 72, CHALK, W - 40);
    chalk(ctx, tr('remate.lastRound.pagaCheck', { nombre: this.l.cfg.name.toUpperCase() }),0, 40, 26, '#ffe45c', W - 40);
    ctx.restore();
  }
}

/** Jarra de cerveza en la mano. */
function mug(ctx) {
  ctx.rotate(-Math.PI / 2);
  rect(ctx, 'rgba(255,200,60,0.9)', -10, -34, 20, 30, 3, 2.5);
  rect(ctx, '#ffffff', -12, -40, 24, 9, 4, 2);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(12, -20, 7, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
}

export default scene(LastRound);
