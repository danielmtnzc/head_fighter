// REMATE DE ÑAÑI: «La caseta de feria». De noche en la feria: entrada de la caseta, la
// caseta sale del suelo detrás del rival, tres tapones, un taponazo gigante a cámara lenta
// que lo manda a las estrellas, y el peluche de premio bajo el letrero de bombillas.
import { Scene, scene, CONFETTI, OUTLINE, clamp, lerp, rand, ease, prog, ramp, backOut, text, label, shape, circle, rect, star, face, sfx } from './scene.js';
import { tr, pj } from '../../i18n/index.js';
import shotgun from '../specials/shotgun.js';

const SHOTS = [3.35, 3.85, 4.35]; // disparos rápidos
const FLIGHT = 0.16; // lo que tarda un tapón en llegar
const BIG_FIRE = 5.05; // taponazo final
const BULBS = ['#fff6c2', '#ffd23f', '#ff5d8f', '#7df9ff'];
const TARGET = ['#ffffff', '#e63946', '#ffffff', '#e63946'];

class ShootingGallery extends Scene {
  static timing = { hitAt: 5.85, winAt: 6.95 };

  // cámara lenta mientras vuela el tapón gigante
  slowmo(t) {
    return t > BIG_FIRE + 0.1 && t < this.hitAt ? 0.5 : 1;
  }

  camera(t) {
    // acompaña al tapón gigante y luego mira al cielo
    if (t >= BIG_FIRE && t < this.hitAt) return { x: lerp(this.w.x, this.l.x, ramp(t, BIG_FIRE, this.hitAt)), zoom: 1.4 };
    if (t >= this.hitAt && t < this.winAt) return { x: this.mid + this.dir * 40, zoom: 1.05 };
    return null;
  }

  act(t) {
    const { l, fx, match } = this;
    if (this.cue('ticket', 0.9)) sfx.select();
    if (this.cue('booth', 2.15)) {
      sfx.boom();
      match.camera.shake(12);
      for (let i = -3; i <= 3; i++) fx.dust(l.x + i * 45, 0, 5);
    }
    if (this.cue('gun', 2.75)) sfx.swing();
    if (t >= 2.75 && t < this.winAt) {
      const recoil = [...SHOTS, BIG_FIRE].some((at) => t >= at && t < at + 0.16);
      this.hold(t < 3 ? 'gunDraw' : recoil ? 'gunRecoil' : 'gunAim', { prop: shotgun.prop, s: { fired: t >= BIG_FIRE } });
    }
    SHOTS.forEach((at, i) => {
      if (this.cue(`fire${i}`, at)) this.muzzle(1);
      if (this.cue(`hit${i}`, at + FLIGHT)) {
        const y = this.headY() + [20, -14, 4][i];
        this.bonk({ y, color: CONFETTI[i], word: [tr('remate.shootingGallery.pum'), tr('remate.shootingGallery.paf'), tr('remate.shootingGallery.crac')][i], freeze: 0.09 });
        for (const c of CONFETTI) fx.debris(l.x, y, 3, c, 460);
        sfx.beep();
      }
    });
    if (this.cue('charge', 4.65)) sfx.inhale();
    if (this.cue('bigFire', BIG_FIRE)) {
      this.muzzle(2.2);
      fx.flash('#ffd23f', 0.6);
    }
    if (this.cue('bigHit', this.hitAt)) {
      const y = this.headY();
      fx.impact(l.x, y, 3, '#ff9f45');
      fx.ring(l.x, y, '#fff', 260, 0.5);
      for (const c of [...CONFETTI, '#e63946', '#a85f2e']) fx.debris(l.x, y, 12, c, 880);
      this.slam({ freeze: 0.55 });
      sfx.shotgun();
    }
    this.launch(this.hitAt);
    if (this.cue('twinkle', this.hitAt + 1.15)) sfx.beep();
    if (t >= this.winAt && t < this.end) this.confetti();
  }

  /** Manda al rival volando al cielo hasta quedar en un destello. */
  launch(from, dur = 1.15, dx = 80, top = -300) {
    if (this.t < from) return;
    const k = prog(this.t, from, from + dur);
    this.mode = 'air';
    const s = lerp(1.15, 0.08, k);
    Object.assign(this.fate, {
      dx: this.dir * k * dx, rot: this.dir * k * Math.PI * 7, sx: s, sy: s,
      // se escala desde los pies, así que se compensa para que el centro siga la trayectoria
      dy: lerp(0, top - this.headY() * 0.7 * 0.1, 1 - (1 - k) ** 2),
      alpha: k < 1 ? 1 : 0,
    });
    if (k >= 1) this.twinkle = { x: this.l.x + this.dir * dx, y: top, at: from + dur };
  }

  muzzle(size) {
    const { match, w, dir } = this;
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

  // ------------------------------------------------------------ feria de noche
  drawBackdrop(ctx, view) {
    const { t, dir } = this;
    ctx.fillStyle = this.cached('sky', view, () => {
      const g = ctx.createLinearGradient(0, 0, 0, view.groundY);
      g.addColorStop(0, '#0b0a26');
      g.addColorStop(1, '#43205e');
      return g;
    });
    ctx.fillRect(0, 0, view.w, view.h);
    // estrellas fijas
    ctx.fillStyle = '#fff6c2';
    for (let i = 0; i < 28; i++) {
      const x = (i * 197) % view.w;
      const y = (i * 61) % (view.groundY * 0.55);
      const s = (i + Math.floor(t * 2)) % 5 ? 1.5 : 3;
      ctx.fillRect(x, y, s, s);
    }
    // noria al fondo, en el lado de Ñañi
    this.layer(ctx, view, 0.25, () => {
      const cx = -dir * 300;
      const cy = -265;
      const R = 175;
      ctx.strokeStyle = '#6a4a9e';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(cx - 110, 0);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + 110, 0);
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.moveTo(cx + R * 0.55, cy);
      ctx.arc(cx, cy, R * 0.55, 0, Math.PI * 2);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + t * 0.25;
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      }
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + t * 0.25;
        const x = cx + Math.cos(a) * R;
        const y = cy + Math.sin(a) * R;
        ctx.fillStyle = ['#5a2d7a', '#7b2f5e', '#2f4a7a'][i % 3];
        ctx.fillRect(x - 13, y + 4, 26, 20);
      }
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2 + t * 0.25;
        ctx.fillStyle = (i + Math.floor(t * 6)) % 3 ? '#ffd23f' : '#ff5d8f';
        ctx.fillRect(cx + Math.cos(a) * R - 4, cy + Math.sin(a) * R - 4, 8, 8);
      }
    });
    // tenderetes lejanos
    this.layer(ctx, view, 0.5, () => {
      for (let i = -6; i <= 6; i++) {
        const x = i * 170;
        ctx.fillStyle = i % 2 ? '#2b1640' : '#331a4d';
        ctx.fillRect(x - 70, -90, 140, 90);
        ctx.beginPath();
        ctx.moveTo(x - 82, -88);
        ctx.lineTo(x, -150);
        ctx.lineTo(x + 82, -88);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,214,120,0.35)';
        ctx.fillRect(x - 50, -70, 100, 40);
      }
    });
    // guirnaldas de bombillas
    this.layer(ctx, view, 0.75, () => {
      for (let i = -4; i < 4; i++) {
        const x0 = i * 260;
        ctx.strokeStyle = '#1a1026';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x0, -340);
        ctx.quadraticCurveTo(x0 + 130, -270, x0 + 260, -340);
        ctx.stroke();
        for (let j = 1; j < 8; j++) {
          const k = j / 8;
          const x = x0 + 260 * k;
          const y = -340 + 140 * k * (1 - k);
          circle(ctx, BULBS[(i + j + Math.floor(t * 4)) % 4], x, y + 6, 5, 1.5);
        }
      }
    });
    // suelo de serrín
    this.layer(ctx, view, 1, () => {
      ctx.fillStyle = '#6b4426';
      ctx.fillRect(-1500, 0, 3000, 400);
      ctx.fillStyle = '#5a381e';
      for (let i = -12; i < 12; i++) ctx.fillRect(i * 120 + 30, 14 + (i % 3) * 18, 70, 5);
      ctx.fillStyle = '#1a1026';
      ctx.fillRect(-1500, 0, 3000, 4);
    });
  }

  /** La caseta que sale del suelo y revienta con el taponazo. */
  drawBack(ctx) {
    const { t, dir } = this;
    if (t < 2.1) return;
    const up = backOut(prog(t, 2.1, 2.6));
    const fall = prog(t, this.hitAt, this.hitAt + 0.7);
    if (fall >= 1) return;
    ctx.save();
    ctx.translate(this.to.l, (1 - up) * 330 + fall * fall * 380);
    ctx.rotate(fall * 0.5 * dir);
    shape(ctx, '#5b3418', () => ctx.rect(-150, -240, 300, 240), 5);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let x = -150; x < 150; x += 38) ctx.fillRect(x, -240, 4, 240);
    // dianas girando
    for (const [x, y] of [[-100, -178], [100, -178], [-108, -70], [108, -70]]) {
      const s = 0.75 + Math.abs(Math.sin(t * 3 + x + y)) * 0.25;
      TARGET.forEach((c, i) => circle(ctx, c, x, y, (28 - i * 7) * s, i ? 0 : 3));
    }
    // patos que desfilan
    for (let i = 0; i < 5; i++) {
      const x = ((((t * 90 + i * 62) % 310) + 310) % 310) - 155;
      if (Math.abs(x) > 130) continue;
      const y = -124 + Math.sin(t * 9 + i) * 4;
      circle(ctx, '#ffd23f', x, y, 14);
      circle(ctx, '#ffd23f', x - 10 * dir, y - 15, 9);
      shape(ctx, '#ff8a3d', () => {
        ctx.moveTo(x - 17 * dir, y - 18);
        ctx.lineTo(x - 29 * dir, y - 13);
        ctx.lineTo(x - 17 * dir, y - 10);
      }, 2);
      circle(ctx, OUTLINE, x - 12 * dir, y - 17, 2, 0);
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
    text(ctx, tr('remate.shootingGallery.tiroAlPato'),0, -276, 28, '#ffffff');
    for (let i = 0; i < 11; i++) circle(ctx, (Math.floor(t * 7) + i) % 2 ? '#fff6c2' : '#7df9ff', -150 + i * 30, -262, 5, 2);
    ctx.restore();
  }

  drawFront(ctx) {
    const { w, l, t, dir } = this;
    const hy = this.headY();
    // diana pintada en la frente
    const d = ramp(t, 2.6, 2.95) * (t < SHOTS[0] + FLIGHT ? 1 : 0);
    if (d > 0) {
      ctx.save();
      ctx.translate(l.x, hy - 8);
      ctx.scale(d * (2 - d), d * (2 - d));
      TARGET.forEach((c, i) => circle(ctx, c, 0, 0, 24 - i * 6, i ? 0 : 2.5));
      ctx.restore();
    }
    const x0 = w.x + dir * 100;
    SHOTS.forEach((at, i) => {
      const k = (t - at) / FLIGHT;
      if (k >= 0 && k < 1) this.cork(ctx, lerp(x0, l.x, k), lerp(-57, hy + [20, -14, 4][i], k), 15);
    });
    if (t >= BIG_FIRE && t < this.hitAt + 0.001) {
      const k = clamp((t - BIG_FIRE) / (this.hitAt - BIG_FIRE), 0, 1);
      this.cork(ctx, lerp(x0, l.x - dir * 30, k), lerp(-57, hy, k), lerp(20, 74, ease(k)));
    }
    if (this.twinkle) {
      const k = prog(t, this.twinkle.at, this.twinkle.at + 0.7);
      if (k < 1) {
        const r = Math.sin(k * Math.PI) * 42;
        star(ctx, this.twinkle.x, this.twinkle.y, r, r * 0.18, 4, '#ffffff', k * 2);
      }
    }
    if (t >= this.winAt) this.drawBear(ctx);
  }

  cork(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(this.dir, 1);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineCap = 'round';
    ctx.lineWidth = r * 0.22;
    for (const o of [-0.6, 0, 0.6]) {
      ctx.beginPath();
      ctx.moveTo(-r * 1.3, r * o);
      ctx.lineTo(-r * (3 - Math.abs(o)), r * o);
      ctx.stroke();
    }
    ctx.rotate(Math.sin(this.t * 40) * 0.12);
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
  }

  /** El peluche de premio, que cae junto al ganador. */
  drawBear(ctx) {
    const since = this.t - this.winAt;
    const k = clamp(since / 0.45, 0, 1);
    const bounce = k < 1 ? (1 - k * k) * -340 : -Math.abs(Math.sin((since - 0.45) * 9)) * 30 * Math.max(0, 1 - (since - 0.45) * 1.6);
    ctx.save();
    ctx.translate(this.w.x - this.dir * 105, bounce);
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

  /** La entrada de la caseta, que cruza la pantalla. */
  drawIntro(ctx, view) {
    const t = this.t;
    if (t < 0.85 || t > ACT_OUT) return;
    const k = 1 - backOut(prog(t, 0.85, 1.2));
    const out = ramp(t, ACT_OUT - 0.25, ACT_OUT);
    const W = Math.min(600, view.w * 0.76);
    const H = 210;
    ctx.save();
    ctx.translate(view.w / 2 - k * view.w + out * view.w, view.h * 0.47);
    ctx.rotate(-0.06 + k * 0.4);
    // papel con muescas
    shape(ctx, '#ffb347', () => {
      ctx.moveTo(-W / 2, -H / 2);
      ctx.lineTo(W / 2, -H / 2);
      ctx.arc(W / 2, 0, 26, -Math.PI / 2, Math.PI / 2, true);
      ctx.lineTo(-W / 2, H / 2);
      ctx.arc(-W / 2, 0, 26, Math.PI / 2, -Math.PI / 2, true);
      ctx.closePath();
    }, 6);
    rect(ctx, '#e8702a', -W / 2 + 34, -H / 2 + 14, W - 68, H - 28, 10, 0);
    const cut = -W / 2 + W * 0.3;
    ctx.setLineDash([10, 9]);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cut, -H / 2 + 6);
    ctx.lineTo(cut, H / 2 - 6);
    ctx.stroke();
    ctx.setLineDash([]);
    const fx = (-W / 2 + cut) / 2 + 6;
    circle(ctx, '#fff3d0', fx, 0, 66, 5);
    face(ctx, this.w.cfg, fx, 4, 58, 'attack', t, 1);
    const rx = (cut + W / 2) / 2;
    text(ctx, tr('remate.shootingGallery.tiroAlPatoTitulo'),rx, -36, 58, '#ffffff', -0.04, W * 0.62);
    text(ctx, pj(this.w.cfg, 'finisher.name').toUpperCase(), rx, 22, 32, '#ffd23f', -0.04, W * 0.6);
    label(ctx, tr('remate.shootingGallery.admite'),rx, 66, 20, OUTLINE, { maxW: W * 0.6 });
    ctx.restore();
  }

  /** Letrero de feria con bombillas que corren. */
  drawTitle(ctx, view, pop) {
    const W = Math.min(460, view.w * 0.6);
    const H = 118;
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.21);
    ctx.scale(pop, pop);
    ctx.rotate(-0.04);
    rect(ctx, '#b3122e', -W / 2, -H / 2, W, H, 26, 6);
    rect(ctx, '#ffd23f', -W / 2 + 12, -H / 2 + 12, W - 24, H - 24, 18, 0);
    rect(ctx, '#d62246', -W / 2 + 20, -H / 2 + 20, W - 40, H - 40, 14, 3);
    const n = 22;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      // reparte las bombillas por el borde
      const per = 2 * (W + H);
      let d = k * per;
      let x;
      let y;
      if (d < W) [x, y] = [-W / 2 + d, -H / 2];
      else if ((d -= W) < H) [x, y] = [W / 2, -H / 2 + d];
      else if ((d -= H) < W) [x, y] = [W / 2 - d, H / 2];
      else [x, y] = [-W / 2, H / 2 - (d - W)];
      circle(ctx, (i + Math.floor(this.t * 8)) % 3 ? '#fff6c2' : '#ff5d8f', x, y, 6, 2);
    }
    text(ctx, tr('remate.shootingGallery.premio'),0, 4, 78, '#ffffff', 0, W - 60);
    ctx.restore();
  }
}

const ACT_OUT = 2.2;

export default scene(ShootingGallery);
