// REMATE DE DOBLE V: «Penalti decisivo». Final en un estadio de noche, minuto 90+4: se arranca
// la pierna entera y la planta en el punto de penalti a modo de balón; el rival hace de portero.
// Carrerilla a la pata coja, plano corto en cámara lenta (REPETICIÓN) del chut con la pierna que
// le queda, la pierna entra girando y el portero acaba dentro de la portería, enredado en la
// red. Marcador y ¡GOOOL!
import { Scene, scene, OUTLINE, lerp, rand, clamp, prog, ramp, backOut, window01, text, label, circle, rect, poly, sfx } from './scene.js';
import { tr } from '../../i18n/index.js';
import { drawLegProp } from '../../characters/legProp.js';
import { tone, noise } from '../../engine/audio.js';

const POP = 2.35; // se saca la rótula
const PLANT = 3.05; // ya está en el punto
const WHISTLE = 3.75;
const RUN = [3.95, 4.7];
const KICK = 4.75;
const NET = 0.55; // lo que tarda el portero en llegar al fondo de la red

class Penalty extends Scene {
  static timing = { hitAt: 5.6, winAt: 7.3 };
  static outro = 1.9;
  static spread = [215, 175];

  slowmo(t) {
    if (t > KICK - 0.1 && t < KICK + 0.32) return 0.2; // el golpeo, en plano corto
    return t >= KICK + 0.32 && t < this.hitAt ? 0.45 : 1;
  }

  /** x del punto de penalti. */
  get spot() {
    return this.mid - this.dir * 70;
  }

  camera(t) {
    if (t >= KICK - 0.1 && t < KICK + 0.32) return { x: this.spot - this.dir * 30, zoom: 2.0, y: 60, speed: 14 };
    if (t >= POP - 0.2 && t < WHISTLE - 0.3) return { x: this.spot - this.dir * 40, zoom: 1.75 };
    if (t >= WHISTLE - 0.3 && t < KICK) return { x: this.mid, zoom: 1.18 };
    if (t >= KICK && t < this.hitAt) return { x: this.ballAt(t).x, zoom: 1.5, speed: 9 };
    if (t >= this.hitAt && t < this.winAt) return { x: this.to.l + this.dir * 40, zoom: 1.4 };
    if (t >= this.winAt) return { x: this.mid, zoom: 1.1 };
    return null;
  }

  /** Posición de la pierna-balón: en la mano, plantada, volando y botando en la red. */
  ballAt(t) {
    const { dir, spot } = this;
    const ground = -11;
    if (t < KICK) {
      const k = ramp(t, PLANT - 0.45, PLANT);
      return { x: lerp(this.w.x + dir * 34, spot, k), y: lerp(-48, ground, k) };
    }
    const end = this.to.l - dir * 8;
    if (t < this.hitAt) {
      const k = prog(t, KICK, this.hitAt);
      return { x: lerp(spot, end, k), y: ground - k * 70 - Math.sin(k * Math.PI) * 55 };
    }
    const k = ramp(t, this.hitAt, this.hitAt + NET);
    const fall = prog(t, this.hitAt + NET, this.hitAt + NET + 0.5);
    return { x: end + dir * k * 108, y: lerp(ground - 70, -95, k) + (95 - 17) * fall * fall };
  }

  act(t) {
    const { w, l, fx, dir, spot } = this;
    // la pierna entera
    if (t >= POP - 0.25 && t < PLANT) this.hold('legGrab');
    if (this.cue('pop', POP)) {
      this.hold('legGrab', { form: { ...w.cfg, body: { ...w.cfg.body, legGone: true } } });
      fx.text(w.x + dir * 40, -165, tr('remate.penalty.clac'), '#fff3c4', 46, 0.8);
      fx.flash('#fff', 0.4);
      sfx.hit(3);
    }
    if (t >= POP && t < PLANT) w.x = lerp(this.to.w, spot - dir * 52, ramp(t, POP + 0.15, PLANT));
    if (this.cue('plant', PLANT)) {
      fx.dust(spot, 0, 8);
      sfx.land();
    }
    // coge carrerilla
    if (t >= PLANT && t < WHISTLE) {
      w.x = lerp(spot - dir * 52, spot - dir * 190, ramp(t, PLANT + 0.1, WHISTLE - 0.1));
      this.hold('legHop');
    }
    if (this.cue('whistle', WHISTLE)) {
      sfx.whistle();
      fx.text(this.mid, -215, tr('remate.penalty.pii'), '#ffffff', 34, 0.6);
    }
    if (t >= WHISTLE && t < RUN[0]) this.hold('legWind');
    if (t >= RUN[0] && t < RUN[1]) {
      const k = prog(t, RUN[0], RUN[1]);
      w.x = lerp(spot - dir * 190, spot - dir * 52, k * k);
      w.walkPhase += 0.45;
      this.hold('headRun');
    }
    if (t >= RUN[1] && t < KICK) this.hold('legWind');
    this.each('drum', WHISTLE + 0.25, KICK - 0.15, 0.2, () => tone({ type: 'sine', f: 95, f2: 55, dur: 0.12, vol: 0.3 }));
    if (this.cue('kick', KICK)) {
      fx.impact(spot, -20, 2, '#fff3c4');
      fx.dust(spot, 0, 12);
      this.match.camera.shake(12);
      sfx.shotgun();
    }
    if (t >= KICK && t < this.winAt) this.hold('legKick');
    if (t >= KICK && t < this.hitAt) {
      const b = this.ballAt(t);
      fx.glow(b.x - dir * 18, b.y + rand(-8, 8), '#d9a21b', rand(10, 20), 0.3);
      fx.speedLines(dir, 2);
    }

    // el portero: se coloca, da saltitos de lado a lado y acaba en la red
    if (t >= POP && t < this.hitAt) {
      this.mode = 'idle';
      const ready = t >= WHISTLE - 0.4 && t < KICK + 0.35;
      this.fate.dx = ready ? Math.sin(t * 11) * 16 : 0;
      this.fate.dy = ready ? -Math.abs(Math.sin(t * 11)) * 9 : 0;
    }
    if (this.cue('goal', this.hitAt)) {
      const b = this.ballAt(t);
      fx.impact(b.x, b.y, 3, '#ffd23f');
      this.slam({ freeze: 0.35 });
    }
    if (t >= this.hitAt) {
      const k = ramp(t, this.hitAt, this.hitAt + NET);
      const sag = prog(t, this.hitAt + NET, this.hitAt + NET + 0.5);
      this.mode = t < this.hitAt + NET ? 'air' : 'hurt';
      this.fate.dx = dir * k * 105;
      this.fate.dy = -Math.sin(k * Math.PI * 0.5) * 55 + sag * sag * 42;
      this.fate.rot = dir * (k * 1.5);
    }
    if (this.cue('roar', this.hitAt + 0.15)) {
      noise({ dur: 2.6, vol: 0.35, freq: 900, type: 'bandpass', loop: true, attack: 0.4 });
      fx.text(this.to.l, -200, tr('remate.penalty.aLaRed'), '#ffffff', 40, 0.9);
    }
    if (t >= this.winAt) this.confetti(w.x, ['#d9a21b', '#ffffff', '#a4163a'], 0.8);
  }

  onWin() {
    // celebra a la pata coja, con los brazos en alto; la pierna se queda dentro de la red
    this.hold('win', { form: { ...this.w.cfg, body: { ...this.w.cfg.body, legGone: true } } });
    sfx.win();
  }

  // ------------------------------------------------------------ estadio
  drawBackdrop(ctx, view) {
    const sky = this.cached('sky', view, () => {
      const g = ctx.createLinearGradient(0, 0, 0, view.h);
      g.addColorStop(0, '#050a1f');
      g.addColorStop(1, '#1c2f66');
      return g;
    });
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, view.w, view.h);
    const excited = this.t >= this.hitAt;
    this.layer(ctx, view, 0.4, () => {
      // grada: filas de cabezas que saltan con el gol
      ctx.fillStyle = '#141a38';
      ctx.fillRect(-1400, -260, 2800, 260);
      const colors = ['#d9a21b', '#f4f5f7', '#a4163a', '#6f7ba8'];
      for (let row = 0; row < 6; row++) {
        for (let i = 0; i < 70; i++) {
          const x = -1120 + i * 32 + (row % 2) * 16;
          const jump = excited ? Math.abs(Math.sin(this.t * 9 + i * 1.7 + row)) * 11 : Math.sin(this.t * 2 + i) * 1.5;
          ctx.fillStyle = colors[(i * 7 + row * 3) % colors.length];
          ctx.beginPath();
          ctx.arc(x, -232 + row * 34 - jump, 9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // torres de focos
      for (const x of [-520, 520]) {
        rect(ctx, '#39436b', x - 6, -400, 12, 150, 0, 3);
        rect(ctx, '#222a4a', x - 62, -440, 124, 52, 6, 4);
        for (let i = 0; i < 8; i++) circle(ctx, '#fffbe0', x - 42 + (i % 4) * 28, -427 + Math.floor(i / 4) * 25, 9, 2);
      }
    });
    this.layer(ctx, view, 1, () => {
      // valla publicitaria y césped
      rect(ctx, '#a4163a', -1500, -34, 3000, 30, 0, 3);
      for (let x = -1400; x < 1500; x += 330) label(ctx, tr('remate.penalty.valla'),x, -18, 20, '#ffffff', { maxW: 300 });
      ctx.fillStyle = '#2f8f4a';
      ctx.fillRect(-1500, -4, 3000, 400);
      ctx.fillStyle = '#287d40';
      for (let x = -1500; x < 1500; x += 180) ctx.fillRect(x, -4, 90, 400);
      ctx.fillStyle = '#eafff0';
      ctx.fillRect(-1500, 24, 3000, 4);
      ctx.beginPath();
      ctx.ellipse(this.spot - this.mid, 6, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  /** Portería vista de lado, con la red que se abomba con el golpe. */
  drawBack(ctx) {
    const { dir } = this;
    const front = this.to.l + dir * 26;
    const bulge = window01(this.t, this.hitAt + 0.2, this.hitAt + 1.7, 0.25, 1) * 48;
    const X = (d) => front + dir * d;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    // hilos horizontales (del larguero al fondo) y verticales
    for (let i = 0; i <= 8; i++) {
      const y = -190 + i * 23.7;
      ctx.moveTo(X(0), y);
      ctx.quadraticCurveTo(X(70 + bulge), y + 14, X(118 + i * 3), Math.min(0, y + 26));
    }
    for (let j = 1; j <= 6; j++) {
      const k = j / 6;
      ctx.moveTo(X(118 * k), -190 + 26 * k);
      ctx.quadraticCurveTo(X(118 * k + bulge * 1.5 * Math.sin(k * Math.PI * 0.8)), -90, X(142 * k), 0);
    }
    ctx.stroke();
    for (const [wd, c] of [[13, OUTLINE], [7, '#ffffff']]) {
      ctx.lineWidth = wd;
      ctx.strokeStyle = c;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(X(0), 0);
      ctx.lineTo(X(0), -192);
      ctx.lineTo(X(118), -164);
      ctx.lineTo(X(142), 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawFront(ctx) {
    const t = this.t;
    if (t < POP) return;
    const b = this.ballAt(t);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(this.dir, 1); // el pie hacia la portería
    if (t >= KICK) ctx.rotate((Math.min(t, this.hitAt + 1) - KICK) * 17);
    else if (t < PLANT) ctx.rotate(-0.5 * (1 - ramp(t, PLANT - 0.45, PLANT)));
    drawLegProp(ctx, this.w.cfg.body);
    ctx.restore();
  }

  /** Etiqueta de repetición durante el plano corto del chut. */
  drawScreen(ctx, view) {
    const a = window01(this.t, KICK - 0.1, KICK + 0.32, 0.05, 0.08);
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    for (let y = 0; y < view.h; y += 4) ctx.fillRect(0, y, view.w, 1.4);
    ctx.translate(view.w * 0.06, view.h * 0.3);
    rect(ctx, '#d7332c', 0, -20, 190, 40, 6, 3);
    circle(ctx, '#ffffff', 22, 0, 7, 0);
    label(ctx, tr('remate.penalty.repeticion'),106, 2, 22, '#ffffff', { maxW: 140 });
    label(ctx, tr('remate.penalty.camaraLenta'),0, 36, 16, '#ffffff', { align: 'left' });
    ctx.restore();
  }

  /** Rótulo de la tele antes del lanzamiento. */
  drawIntro(ctx, view) {
    const t = this.t;
    const a = window01(t, 0.7, POP - 0.15, 0.3, 0.25);
    if (a <= 0) return;
    const W = Math.min(520, view.w * 0.7);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(view.w / 2, view.h * 0.73 + (1 - a) * 40);
    rect(ctx, '#0c1230', -W / 2, -64, W, 128, 12, 5);
    rect(ctx, '#d9a21b', -W / 2 + 14, -52, 128, 34, 6, 3);
    label(ctx, tr('remate.penalty.min'),-W / 2 + 78, -34, 24, OUTLINE, { maxW: 112 });
    label(ctx, tr('remate.penalty.final'),W / 2 - 24, -34, 24, '#8fa0d8', { align: 'right' });
    text(ctx, tr('remate.penalty.penalti'),0, 14, 62, '#ffffff', -0.03, W - 40);
    label(ctx, tr('remate.penalty.lanza', { tirador: this.w.cfg.name.toUpperCase(), portero: this.l.cfg.name.toUpperCase() }),0, 50, 19, '#d9a21b', { maxW: W - 40 });
    ctx.restore();
  }

  /** Marcador gigante con el gol. */
  drawTitle(ctx, view, pop) {
    const W = Math.min(560, view.w * 0.74);
    const t = this.t;
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.2);
    ctx.scale(pop, pop);
    const word = tr('remate.penalty.gol');
    const gap = Math.min(66, (W - 40) / word.length);
    for (let i = 0; i < word.length; i++) {
      const x = (i - (word.length - 1) / 2) * gap;
      text(ctx, word[i], x, -18 + Math.sin(t * 11 - i * 0.8) * 9, 86, i % 2 ? '#ffffff' : '#d9a21b');
    }
    rect(ctx, '#0c1230', -W / 2, 32, W, 44, 8, 4);
    const k = clamp(backOut(prog(t, this.winAt + 0.5, this.winAt + 0.8)), 0, 1.2);
    label(ctx, this.w.cfg.name.toUpperCase(), -52, 55, 26, '#ffffff', { align: 'right', maxW: W / 2 - 70 });
    label(ctx, this.l.cfg.name.toUpperCase(), 52, 55, 26, '#8fa0d8', { align: 'left', maxW: W / 2 - 70 });
    poly(ctx, '#d9a21b', [[-40, 38], [40, 38], [34, 70], [-34, 70]], 2);
    label(ctx, k > 0.5 ? '1 - 0' : '0 - 0', 0, 55, 26, OUTLINE);
    ctx.restore();
  }
}

export default scene(Penalty);
