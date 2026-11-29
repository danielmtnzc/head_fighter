// REMATE DE ÑAÑI: «La caseta de feria». Primer plano, la caseta sale del suelo detrás
// del rival, tres tapones seguidos, un taponazo gigante que lo manda a las estrellas
// (con la pantalla rota) y el peluche de premio.
//
// Es solo espectáculo: el combate ya está decidido cuando empieza.
import { FONT, OUTLINE, STAGE, clamp, lerp, rand } from '../../config.js';
import { drawFighter, drawShadow } from '../../characters/fighterRenderer.js';
import { drawHead } from '../../characters/heads.js';
import { sfx } from '../../engine/audio.js';
import shotgun from '../specials/shotgun.js';

const END = 8.4;
const SHOTS = [3.35, 3.85, 4.35]; // disparos rápidos
const FLIGHT = 0.16; // lo que tarda un tapón en llegar
const BIG_FIRE = 5.05; // taponazo final
const BIG_HIT = 5.85;
const GONE = 1.15; // segundos que tarda el rival en perderse en el cielo
const PRIZE = 6.9;
const CONFETTI = ['#ff3d5a', '#ffd23f', '#7df9ff', '#2fbf71', '#ffffff'];

const ease = (k) => k * k * (3 - 2 * k);
/** 0 antes de `from`, 1 después de `to`, suave entre medias. */
const ramp = (t, from, to) => ease(clamp((t - from) / (to - from), 0, 1));
const backOut = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;

function text(ctx, str, x, y, size, color, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.2;
  ctx.strokeStyle = OUTLINE;
  ctx.strokeText(str, 0, 0);
  ctx.fillStyle = color;
  ctx.fillText(str, 0, 0);
  ctx.restore();
}

function shape(ctx, fill, draw, line = 3) {
  ctx.beginPath();
  draw();
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) {
    ctx.lineWidth = line;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
  }
}

const circle = (ctx, fill, x, y, r, line = 3) => shape(ctx, fill, () => ctx.arc(x, y, r, 0, Math.PI * 2), line);

function star(ctx, x, y, outer, inner, points, fill, rot = 0) {
  shape(ctx, fill, () => {
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 ? inner : outer;
      const a = (i / (points * 2)) * Math.PI * 2 + rot;
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
  });
}

class ShootingGallery {
  constructor(match, side) {
    this.match = match;
    this.winner = match.fighters[side];
    this.loser = match.fighters[1 - side];
    this.t = 0;
    this.freeze = 0;
    this.cues = new Set();
    this.wobble = 0; // sacudida del rival tras cada tapón
    this.crack = null;

    const w = this.winner;
    const l = this.loser;
    this.dir = l.x >= w.x ? 1 : -1;
    const mid = clamp((w.x + l.x) / 2, STAGE.left + 210, STAGE.right - 210);
    this.from = { w: w.x, l: l.x };
    this.to = { w: mid - this.dir * 175, l: mid + this.dir * 150 };
    this.mid = mid;
    this.cam = { x: match.camera.x, y: match.camera.y, zoom: match.camera.zoom };

    w.endAction();
    w.facing = this.dir;
    l.facing = -this.dir;
    for (const f of match.fighters) {
      f.y = 0;
      f.vx = f.vy = 0;
      f.onGround = true;
    }
    match.entities = [];
    match.fx.texts = [];
    match.fx.flash('#fff', 0.9);
    sfx.special();
  }

  headY(f) {
    const b = f.cfg.body;
    return -(88 + ((b.legs || 1) - 1) * 21) * (b.scale || 1);
  }

  /** true la primera vez que el reloj pasa por `at`. */
  cue(name, at) {
    if (this.t < at || this.cues.has(name)) return false;
    this.cues.add(name);
    return true;
  }

  update(dt) {
    const { match, winner: w, loser: l, dir } = this;
    const fx = match.fx;
    if (this.freeze > 0) {
      // fotograma congelado: solo tiembla la cámara
      this.freeze -= dt;
      match.camera.shakeStep(dt);
      fx.update(dt * 0.15);
      return false;
    }
    // cámara lenta mientras vuela el tapón gigante
    const slow = this.t > BIG_FIRE + 0.1 && this.t < BIG_HIT ? 0.5 : 1;
    this.t += dt * slow;
    const t = this.t;
    this.wobble = Math.max(0, this.wobble - dt * 3.5);

    const k = ramp(t, 0, 0.8);
    w.x = lerp(this.from.w, this.to.w, k);
    l.x = lerp(this.from.l, this.to.l, k);

    this.moveCamera(dt);
    this.poses();

    if (this.cue('call', 0.95)) sfx.whistle();
    if (this.cue('booth', 2.15)) {
      sfx.boom();
      match.camera.shake(12);
      for (let i = -3; i <= 3; i++) fx.dust(l.x + i * 45, 0, 5);
    }
    if (this.cue('gun', 2.75)) sfx.swing();

    SHOTS.forEach((at, i) => {
      if (this.cue(`fire${i}`, at)) this.muzzle(1);
      if (this.cue(`hit${i}`, at + FLIGHT)) {
        const y = this.headY(l) + [20, -14, 4][i];
        fx.impact(l.x, y, 2, CONFETTI[i]);
        for (const c of CONFETTI) fx.debris(l.x, y, 3, c, 460);
        fx.text(l.x + [-55, 60, -10][i], y - 75, ['¡PUM!', '¡PAF!', '¡CRAC!'][i], CONFETTI[i], 46);
        fx.flash('#fff', 0.35);
        l.flashT = 0.12;
        l.state = 'hurt';
        this.wobble = 1;
        this.freeze = 0.09;
        match.camera.shake(12);
        sfx.hit(3);
      }
    });

    if (this.cue('charge', 4.65)) sfx.inhale();
    if (this.cue('bigFire', BIG_FIRE)) {
      this.muzzle(2.2);
      fx.flash('#ffd23f', 0.6);
    }
    if (this.cue('bigHit', BIG_HIT)) {
      const y = this.headY(l);
      fx.impact(l.x, y, 3, '#ff9f45');
      fx.ring(l.x, y, '#fff', 260, 0.5);
      for (const c of CONFETTI) fx.debris(l.x, y, 14, c, 900);
      for (const c of ['#e63946', '#a85f2e', '#ffffff']) fx.debris(l.x + dir * 40, -120, 16, c, 760);
      fx.flash('#fff', 1);
      this.freeze = 0.55;
      this.crack = makeCrack();
      match.camera.shake(30);
      sfx.shotgun();
      sfx.glass();
      sfx.boom();
    }
    if (this.cue('twinkle', BIG_HIT + GONE)) sfx.beep();
    if (this.cue('prize', PRIZE)) {
      w.endAction();
      w.state = 'win';
      sfx.win();
    }
    if (t > PRIZE && t < END && Math.random() < 0.5) {
      fx.debris(w.x + rand(-130, 130), rand(-290, -220), 2, CONFETTI[Math.floor(rand(CONFETTI.length))], 120);
    }

    for (const f of match.fighters) {
      f.animT += dt;
      f.flashT = Math.max(0, f.flashT - dt);
      f.animate(dt);
    }
    fx.update(dt * slow);
    match.camera.shakeStep(dt);
    return t >= END;
  }

  moveCamera(dt) {
    const { match, winner: w, loser: l, t } = this;
    let x = this.mid;
    let y = 0;
    let zoom = 1.2; // más cerca, las bandas de cine cortan el cartel de la caseta
    if (t < 2.1) {
      x = w.x;
      zoom = 1.75;
    } else if (t >= BIG_FIRE && t < BIG_HIT) {
      // acompaña al tapón gigante
      x = lerp(w.x, l.x, ramp(t, BIG_FIRE, BIG_HIT));
      zoom = 1.4;
    } else if (t >= PRIZE) {
      x = w.x - this.dir * 25;
      zoom = 1.55;
    }
    const k = Math.min(1, dt * 5);
    const c = this.cam;
    c.x += (x - c.x) * k;
    c.y += (y - c.y) * k;
    c.zoom += (zoom - c.zoom) * k;
    Object.assign(match.camera, c);
  }

  poses() {
    const { winner: w, loser: l, t } = this;
    if (t >= BIG_HIT) {
      l.state = 'hurt';
      l.onGround = false;
    } else if (this.wobble < 0.3) {
      l.state = 'dazed';
    }
    l.dizzyT = t < SHOTS[0] ? 1 : 0;

    if (t >= 2.75 && t < PRIZE) {
      if (!w.action) {
        const handler = {
          prop: shotgun.prop,
          pose: () => {
            if (this.t < 3.0) return 'gunDraw';
            const recoil = [...SHOTS, BIG_FIRE].some((at) => this.t >= at && this.t < at + 0.16);
            return recoil ? 'gunRecoil' : 'gunAim';
          },
        };
        w.action = { kind: 'special', sp: w.cfg.special, handler, t: 0, s: { fired: false } };
      }
      w.action.t = t - 2.75;
      w.action.s.fired = t >= BIG_FIRE;
    }
  }

  muzzle(size) {
    const { match, winner: w, dir } = this;
    const x = w.x + dir * 98;
    match.fx.add({ type: 'burst', x, y: -57, life: 0.18, max: 0.18, size: 46 * size, rot: rand(Math.PI), color: '#ff9f45' });
    for (let i = 0; i < 8 * size; i++) {
      match.fx.add({
        type: 'dust', x, y: -57, vx: dir * rand(40, 280) * size, vy: rand(-110, 60),
        life: rand(0.3, 0.6), max: 0.6, size: rand(7, 14) * size, color: 'rgba(255,245,225,0.7)', grav: -60,
      });
    }
    match.camera.shake(8 * size);
    sfx.shotgun();
  }

  // ------------------------------------------------------------ dibujo
  draw(ctx, view) {
    const { match, winner: w, loser: l, t } = this;
    const cam = match.camera;
    match.stage.drawBackground(ctx, view, cam, match.elapsed + t);
    ctx.save();
    cam.apply(ctx, view);
    match.stage.drawFloor(ctx, view, cam);
    ctx.restore();
    this.drawRays(ctx, view);

    ctx.save();
    cam.apply(ctx, view);
    this.drawBooth(ctx);
    drawShadow(ctx, w);
    drawFighter(ctx, w);
    this.drawLoser(ctx);
    this.drawCorks(ctx);
    if (t >= PRIZE) this.drawBear(ctx);
    match.fx.draw(ctx);
    ctx.restore();

    match.fx.drawScreen(ctx, view);
    this.drawCloseUp(ctx, view);
    this.drawCrack(ctx, view);
    this.drawBars(ctx, view);
  }

  /** Fondo de rayos de feria girando, que tapa el escenario. */
  drawRays(ctx, view) {
    const a = ramp(this.t, 0, 0.35) * (1 - ramp(this.t, END - 0.6, END) * 0.35);
    const cx = view.w / 2;
    const cy = view.h * 0.55;
    const R = Math.hypot(view.w, view.h);
    ctx.save();
    ctx.globalAlpha = a * 0.92;
    ctx.fillStyle = '#2a0f4a';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.fillStyle = this.t >= BIG_HIT && this.t < PRIZE ? '#1c3f8f' : '#a8341f';
    for (let i = 0; i < 14; i++) {
      const a0 = (i / 14) * Math.PI * 2 + this.t * 0.35;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R, a0, a0 + Math.PI / 14);
      ctx.fill();
    }
    ctx.restore();
  }

  /** La caseta que sale del suelo y revienta con el taponazo. */
  drawBooth(ctx) {
    const { t, loser: l } = this;
    if (t < 2.1) return;
    const up = backOut(clamp((t - 2.1) / 0.5, 0, 1));
    const fall = clamp((t - BIG_HIT) / 0.7, 0, 1);
    if (fall >= 1) return;
    ctx.save();
    ctx.translate(l.x, (1 - up) * 330 + fall * fall * 380);
    ctx.rotate(fall * 0.5 * this.dir);
    ctx.lineJoin = 'round';
    shape(ctx, '#5b3418', () => ctx.rect(-150, -240, 300, 240), 5);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let x = -150; x < 150; x += 38) ctx.fillRect(x, -240, 4, 240);
    // dianas girando
    for (const [x, y] of [[-100, -178], [100, -178], [-108, -70], [108, -70]]) {
      const s = 0.75 + Math.abs(Math.sin(t * 3 + x + y)) * 0.25;
      ['#ffffff', '#e63946', '#ffffff', '#e63946'].forEach((c, i) => circle(ctx, c, x, y, (28 - i * 7) * s, i ? 0 : 3));
    }
    // patos que desfilan
    for (let i = 0; i < 5; i++) {
      const x = ((((t * 90 + i * 62) % 310) + 310) % 310) - 155;
      if (Math.abs(x) > 130) continue;
      const y = -124 + Math.sin(t * 9 + i) * 4;
      circle(ctx, '#ffd23f', x, y, 14);
      circle(ctx, '#ffd23f', x - 10 * this.dir, y - 15, 9);
      shape(ctx, '#ff8a3d', () => {
        ctx.moveTo(x - 17 * this.dir, y - 18);
        ctx.lineTo(x - 29 * this.dir, y - 13);
        ctx.lineTo(x - 17 * this.dir, y - 10);
      }, 2);
      circle(ctx, OUTLINE, x - 12 * this.dir, y - 17, 2, 0);
    }
    shape(ctx, '#8a4b23', () => ctx.rect(-160, -113, 320, 11));
    // toldo a rayas y cartel
    for (let i = 0; i < 8; i++) {
      const x = -168 + i * 42;
      shape(ctx, i % 2 ? '#ffffff' : '#e63946', () => {
        ctx.moveTo(x, -262);
        ctx.lineTo(x + 42, -262);
        ctx.lineTo(x + 42, -232);
        ctx.arc(x + 21, -232, 21, 0, Math.PI);
        ctx.closePath();
      });
    }
    shape(ctx, '#ffd23f', () => ctx.roundRect(-105, -298, 210, 40, 10), 4);
    text(ctx, 'TIRO AL PATO', 0, -276, 28, '#ffffff');
    for (let i = 0; i < 11; i++) {
      circle(ctx, (Math.floor(t * 7) + i) % 2 ? '#fff6c2' : '#7df9ff', -150 + i * 30, -262, 5, 2);
    }
    ctx.restore();
  }

  drawLoser(ctx) {
    const { loser: l, t, dir } = this;
    const hy = this.headY(l);
    if (t < BIG_HIT) {
      drawShadow(ctx, l);
      // cada tapón lo aplasta y lo hace temblar
      const wb = this.wobble;
      const sq = Math.sin(wb * 14) * wb * 0.32;
      ctx.save();
      ctx.translate(l.x + dir * wb * 22, 0);
      ctx.scale(1 + sq, 1 - sq);
      ctx.translate(-l.x, 0);
      drawFighter(ctx, l);
      ctx.restore();
      // diana pintada en la frente
      const d = ramp(t, 2.6, 2.95) * (t < SHOTS[0] + FLIGHT ? 1 : 0);
      if (d > 0) {
        ctx.save();
        ctx.translate(l.x, hy - 8);
        ctx.scale(d * (2 - d), d * (2 - d));
        ['#ffffff', '#e63946', '#ffffff', '#e63946'].forEach((c, i) => circle(ctx, c, 0, 0, 24 - i * 6, i ? 0 : 2.5));
        ctx.restore();
      }
      return;
    }
    // sale disparado hacia el cielo, girando y encogiendo
    const k = clamp((t - BIG_HIT) / GONE, 0, 1);
    const x = l.x + dir * k * 80;
    const y = lerp(hy, -262, 1 - (1 - k) ** 2);
    if (k < 1) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(dir * k * Math.PI * 7);
      const s = lerp(1.15, 0.08, k);
      ctx.scale(s, s);
      ctx.translate(-l.x, -hy);
      drawFighter(ctx, l);
      ctx.restore();
    } else {
      const tw = clamp((t - BIG_HIT - GONE) / 0.7, 0, 1);
      if (tw < 1) {
        const r = Math.sin(tw * Math.PI) * 38;
        star(ctx, x, y, r, r * 0.18, 4, '#ffffff', tw * 2);
      }
    }
  }

  drawCorks(ctx) {
    const { winner: w, loser: l, t, dir } = this;
    const hy = this.headY(l);
    const x0 = w.x + dir * 100;
    const cork = (x, y, r) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(dir, 1);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineCap = 'round';
      ctx.lineWidth = r * 0.22;
      for (const o of [-0.6, 0, 0.6]) {
        ctx.beginPath();
        ctx.moveTo(-r * 1.3, r * o);
        ctx.lineTo(-r * (3 - Math.abs(o)), r * o);
        ctx.stroke();
      }
      ctx.rotate(Math.sin(t * 40) * 0.12);
      shape(ctx, '#d9a066', () => {
        ctx.moveTo(-r, -r * 0.65);
        ctx.lineTo(r, -r * 0.9);
        ctx.lineTo(r, r * 0.9);
        ctx.lineTo(-r, r * 0.65);
        ctx.closePath();
      });
      ctx.fillStyle = '#9c6532';
      for (const [px, py] of [[-0.4, -0.2], [0.15, 0.35], [0.5, -0.35]]) ctx.fillRect(px * r, py * r, r * 0.2, r * 0.2);
      ctx.restore();
    };
    SHOTS.forEach((at, i) => {
      const k = (t - at) / FLIGHT;
      if (k >= 0 && k < 1) cork(lerp(x0, l.x, k), lerp(-57, hy + [20, -14, 4][i], k), 15);
    });
    if (t >= BIG_FIRE && t < BIG_HIT + 0.001) {
      const k = clamp((t - BIG_FIRE) / (BIG_HIT - BIG_FIRE), 0, 1);
      cork(lerp(x0, l.x - dir * 30, k), lerp(-57, hy, k), lerp(20, 74, ease(k)));
    }
  }

  /** El peluche de premio, que cae junto al ganador. */
  drawBear(ctx) {
    const k = clamp((this.t - PRIZE) / 0.45, 0, 1);
    const bounce = k < 1 ? (1 - k * k) * -340 : -Math.abs(Math.sin((this.t - PRIZE - 0.45) * 9)) * 30 * Math.max(0, 1 - (this.t - PRIZE - 0.45) * 1.6);
    ctx.save();
    ctx.translate(this.winner.x - this.dir * 105, bounce);
    const fur = '#c07a3d';
    for (const s of [-1, 1]) {
      circle(ctx, fur, s * 22, -10, 15);
      circle(ctx, fur, s * 31, -48, 12);
    }
    circle(ctx, fur, 0, -34, 30);
    circle(ctx, '#f0c79a', 0, -28, 17, 0);
    for (const s of [-1, 1]) {
      circle(ctx, fur, s * 25, -108, 13);
      circle(ctx, '#f0c79a', s * 25, -108, 6, 0);
    }
    circle(ctx, fur, 0, -82, 31);
    circle(ctx, '#f0c79a', 0, -72, 14, 2);
    for (const s of [-1, 1]) circle(ctx, OUTLINE, s * 12, -88, 4, 0);
    circle(ctx, OUTLINE, 0, -77, 5, 0);
    shape(ctx, '#e63946', () => {
      ctx.moveTo(0, -52);
      ctx.lineTo(-22, -64);
      ctx.lineTo(-22, -42);
      ctx.closePath();
      ctx.moveTo(0, -52);
      ctx.lineTo(22, -64);
      ctx.lineTo(22, -42);
      ctx.closePath();
    });
    ctx.restore();
  }

  /** Viñeta con la cara enorme del ganador. */
  drawCloseUp(ctx, view) {
    const t = this.t;
    if (t < 0.85 || t > 2.2) return;
    const inK = ramp(t, 0.85, 1.1);
    const outK = ramp(t, 2.0, 2.2);
    const off = (1 - inK) * -view.w + outK * view.w;
    const { cfg } = this.winner;
    ctx.save();
    ctx.translate(off, 0);
    shape(ctx, cfg.color, () => {
      ctx.moveTo(-20, view.h * 0.2);
      ctx.lineTo(view.w + 20, view.h * 0.12);
      ctx.lineTo(view.w + 20, view.h * 0.78);
      ctx.lineTo(-20, view.h * 0.86);
      ctx.closePath();
    }, 9);
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 5;
    for (let i = 0; i < 22; i++) {
      const y = view.h * (0.1 + ((i * 0.137) % 0.8));
      const x = view.w - ((t * 2400 + i * 370) % (view.w + 500));
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 120 + (i % 4) * 60, y);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(view.w * 0.27 + (t - 0.85) * 28, view.h * 0.55);
    drawHead(ctx, cfg, 170 + (t - 0.85) * 18, 'attack', t, 1);
    ctx.restore();
    ctx.restore();
    text(ctx, '¡TIRO AL PATO!', view.w * 0.68, view.h * 0.4, Math.min(80, view.w * 0.075), '#ffffff', -0.08);
    text(ctx, cfg.finisher.name.toUpperCase(), view.w * 0.68, view.h * 0.57, Math.min(42, view.w * 0.04), '#ffd23f', -0.08);
    ctx.restore();
  }

  drawCrack(ctx, view) {
    if (!this.crack) return;
    const a = 1 - ramp(this.t, PRIZE - 0.5, PRIZE);
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(view.w * (0.5 + this.dir * 0.12), view.h * 0.45);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'miter';
    for (const [width, color] of [[7, 'rgba(10,4,30,0.7)'], [2.5, '#ffffff']]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      for (const line of this.crack) {
        ctx.beginPath();
        for (const [x, y] of line) ctx.lineTo(x * view.h, y * view.h);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** Bandas de cine y rótulo final. */
  drawBars(ctx, view) {
    const t = this.t;
    const h = view.h * 0.11 * ramp(t, 0, 0.4);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, view.w, h);
    ctx.fillRect(0, view.h - h, view.w, h);
    // el rótulo se va antes de que salga la pantalla de resultado, que ocupa su sitio
    if (t >= PRIZE + 0.2 && t < END) {
      const k = backOut(clamp((t - PRIZE - 0.2) / 0.35, 0, 1));
      ctx.save();
      ctx.globalAlpha = 1 - ramp(t, END - 0.25, END);
      ctx.translate(view.w / 2, view.h * 0.2);
      ctx.scale(k, k);
      text(ctx, '¡PREMIO!', 0, 0, 110, '#ffd23f', -0.06);
      ctx.restore();
    }
  }
}

/** Grietas de cristal: radios quebrados y un par de anillos, en fracciones del alto. */
function makeCrack() {
  const n = 11;
  const rays = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + rand(-0.2, 0.2);
    return [0, 0.07, 0.19, 0.42, 1.2].map((r) => {
      const b = a + (r ? rand(-0.09, 0.09) : 0);
      return [Math.cos(b) * r, Math.sin(b) * r];
    });
  });
  const rings = [1, 2].map((j) => [...rays, rays[0]].map((ray) => ray[j]));
  return [...rays, ...rings];
}

export default (match, side) => new ShootingGallery(match, side);
