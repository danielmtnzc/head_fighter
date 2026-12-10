// Presentación antes del combate: entra el luchador de la izquierda con su número y su rótulo,
// luego el de la derecha, y un cara a cara breve con «VS» que acaba justo en el encuadre de la
// cuenta atrás. Es solo imagen: tiene su propio reloj y sus marionetas, y no toca el combate
// (ni luchadores, ni fase, ni tiempo, ni azar), así que se ve igual en local, online y contra el bot.
import { Camera } from '../engine/camera.js';
import { Effects } from '../engine/effects.js';
import { OUTLINE, lerp } from '../config.js';
import { Puppet, SEG, paintPuppet, prog, ramp, backOut, write, tone, noise, loadFonts } from './base.js';
import { entranceFor } from './index.js';

const FACE = 0.6; // cara a cara
export const INTRO_TIME = SEG * 2 + FACE;
const SKIP_AFTER = 0.3; // antes no se puede saltar (un doble toque en «¡A PELEAR!» no la salta)

export class Intro {
  /**
   * @param match  combate que va a empezar (solo se lee)
   * @param view   vista actual (se actualiza en cada draw)
   * @param onDone se llama una vez, al acabar o al saltarla
   */
  constructor(match, view, onDone) {
    this.match = match;
    this.view = view;
    this.onDone = onDone;
    this.t = 0;
    this.done = false;
    this.fx = new Effects();
    this.cam = new Camera();
    this.puppets = match.fighters.map((f) => {
      const p = new Puppet(f.cfg, f.side);
      p.x = p.home = f.x;
      return p;
    });
    this.parts = match.fighters.map((f, i) => {
      const Kind = entranceFor(f.cfg);
      loadFonts(Kind.fonts || []);
      return new Kind(this, i);
    });
    this.parts.forEach((e) => (e.state = 'wait'));
    this.vsCue = false;
    this.finalCam = null;
    this.camFrom = null;
    this.moveCamera(0);
  }

  /** Saltar con un toque o una tecla. */
  skip() {
    if (this.t >= SKIP_AFTER) this.finish();
  }

  finish() {
    if (this.done) return;
    this.done = true;
    this.onDone?.();
  }

  /** Entrada que lleva el turno (o null en el cara a cara). */
  get active() {
    return this.parts.find((e) => e.state === 'on') || null;
  }

  /** Depuración: avanza hasta `t` y se queda congelada ahí (HF.intro.seek(1.2)). */
  seek(t) {
    this.frozen = false;
    while (this.t < t && !this.done) this.update(1 / 60);
    this.frozen = true;
  }

  update(dt) {
    if (this.done || this.frozen) return;
    dt = Math.min(dt, 0.1);
    this.t += dt;
    const t = this.t;
    this.parts.forEach((e, i) => {
      const start = i * SEG;
      if (e.state === 'wait' && t >= start) {
        e.state = 'on';
        e.t = 0;
        e.begin();
      }
      if (e.state !== 'on') return;
      e.t = Math.min(SEG, t - start);
      e.act(e.t, dt);
      if (t - start >= SEG) {
        e.state = 'off';
        e.p.rest();
      }
    });
    // cara a cara
    const face = SEG * 2;
    if (t >= face) {
      for (const p of this.puppets) if (p.anim !== 'intro' && p.anim !== 'rest') p.rest();
      if (!this.vsCue && t >= face + 0.05) {
        this.vsCue = true;
        vsSound();
        this.cam.shake(9);
      }
      // al final, la pose neutra con la que empieza el combate
      if (t >= INTRO_TIME - 0.22) for (const p of this.puppets) if (p.anim !== 'rest') p.set('rest', { expr: 'idle', rate: 18 });
    }
    for (const p of this.puppets) p.step(dt);
    this.fx.update(dt);
    this.moveCamera(dt);
    if (t >= INTRO_TIME) this.finish();
  }

  /** El encuadre con el que empieza la cuenta atrás (el mismo que calcula el combate). */
  endCamera() {
    const v = this.view;
    const id = `${v.w}x${v.h}x${v.groundY}`;
    if (this.finalCam?.id !== id) {
      const c = new Camera();
      c.snap(this.match.fighters, v);
      this.finalCam = { id, x: c.x, y: c.y, zoom: c.zoom };
    }
    return this.finalCam;
  }

  moveCamera(dt) {
    const c = this.cam;
    const e = this.active;
    if (e) {
      const target = e.camera?.(e.t) || e.focus();
      if (dt === 0 || this.t <= dt) {
        Object.assign(c, { x: target.x, y: target.y || 0, zoom: target.zoom });
      } else {
        // barrido rápido al cambiar de luchador; dentro de cada entrada, lo que pida
        const k = Math.min(1, dt * (target.speed || 9));
        c.x += (target.x - c.x) * k;
        c.y += ((target.y || 0) - c.y) * k;
        c.zoom += (target.zoom - c.zoom) * k;
      }
      this.camFrom = null;
    } else {
      // cara a cara: de donde esté al encuadre de la cuenta atrás, y ahí se queda
      this.camFrom ||= { x: c.x, y: c.y, zoom: c.zoom };
      const to = this.endCamera();
      const k = ramp(this.t, SEG * 2, INTRO_TIME - 0.12);
      c.x = lerp(this.camFrom.x, to.x, k);
      c.y = lerp(this.camFrom.y, to.y, k);
      c.zoom = lerp(this.camFrom.zoom, to.zoom, k);
    }
    c.shakeStep(dt);
    if (this.t >= INTRO_TIME - 0.12) c.sx = c.sy = 0;
  }

  // ------------------------------------------------------------ dibujo
  draw(ctx, view) {
    this.view = view;
    const { match, cam } = this;
    const e = this.active;
    // el fondo sigue su ritmo y llega a la cuenta atrás en el mismo instante que el combate
    const bgT = match.elapsed - (INTRO_TIME - this.t);
    match.stage.drawBackground(ctx, view, cam, bgT);
    ctx.save();
    cam.apply(ctx, view);
    match.stage.drawFloor(ctx, view, cam);
    ctx.restore();

    e?.drawBackdrop?.(ctx, view);

    ctx.save();
    cam.apply(ctx, view);
    e?.drawBack?.(ctx);
    for (const p of this.puppets) {
      if (e && p === e.p) continue;
      // el que espera su turno no se ve; el que ya ha entrado, calentando en su sitio
      if (this.parts[p.side].state !== 'wait') paintPuppet(ctx, p);
    }
    e?.drawPuppet(ctx);
    e?.drawFront?.(ctx);
    this.fx.draw(ctx);
    ctx.restore();

    this.fx.drawScreen(ctx, view);
    e?.drawOverlay?.(ctx, view);
    e?.drawCard?.(ctx, view);
    if (!e) this.drawVersus(ctx, view);
    // entrada desde negro
    const fade = 1 - prog(this.t, 0, 0.18);
    if (fade > 0) {
      ctx.fillStyle = `rgba(10,4,24,${fade})`;
      ctx.fillRect(0, 0, view.w, view.h);
    }
  }

  /** Cara a cara: dos franjas con los colores de cada uno y un «VS» que entra de golpe. */
  drawVersus(ctx, view) {
    const t = this.t - SEG * 2;
    if (t < 0 || t > FACE) return;
    const inn = ramp(t, 0, 0.14);
    const out = 1 - ramp(t, FACE - 0.2, FACE - 0.03);
    if (out <= 0) return;
    const { w, h } = view;
    const cy = h * 0.2; // por encima de las cabezas
    const band = 46;
    ctx.save();
    ctx.globalAlpha = out;
    this.match.fighters.forEach((f, i) => {
      const s = i === 0 ? -1 : 1;
      const x0 = s < 0 ? lerp(-w * 0.6, 0, inn) : lerp(w * 1.6, w, inn);
      ctx.save();
      ctx.beginPath();
      // franja en diagonal desde su lado hasta el centro
      // se juntan en el centro por una diagonal
      ctx.moveTo(x0, cy - band);
      ctx.lineTo(w / 2 + 22, cy - band);
      ctx.lineTo(w / 2 - 22, cy + band);
      ctx.lineTo(x0, cy + band);
      ctx.closePath();
      ctx.fillStyle = f.cfg.color;
      ctx.globalAlpha = out * 0.9;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
      // rayas de velocidad dentro de la franja
      ctx.clip();
      ctx.globalAlpha = out * 0.25;
      ctx.fillStyle = '#fff';
      for (let k = 0; k < 4; k++) {
        const yy = cy - band + 12 + k * 22;
        const off = ((t * 900 + k * 137) % (w * 0.5)) * -s;
        ctx.fillRect(w / 2 + off - s * w * 0.1, yy, -s * w * 0.18, 4);
      }
      ctx.restore();
      // nombre en pequeño sobre su franja
      write(ctx, f.cfg.name.toUpperCase(), s < 0 ? lerp(-200, w * 0.25, inn) : lerp(w + 200, w * 0.75, inn), cy, {
        size: 46, color: '#fff', stroke: OUTLINE, line: 9, maxW: w * 0.3,
      });
    });
    const pop = backOut(prog(t, 0.04, 0.22));
    ctx.translate(w / 2, cy);
    ctx.rotate(-0.07);
    ctx.scale(lerp(2.4, 1, pop), lerp(2.4, 1, pop));
    write(ctx, 'VS', 0, 6, { size: 130, color: '#111', line: 0 });
    write(ctx, 'VS', 0, 0, { size: 130, color: '#fff', stroke: OUTLINE, line: 20 });
    write(ctx, 'VS', 0, 0, { size: 130, color: '#ffd23f' });
    ctx.restore();
  }
}

function vsSound() {
  noise({ dur: 0.35, vol: 0.45, freq: 520 });
  tone({ type: 'sawtooth', f: 110, f2: 55, dur: 0.4, vol: 0.28 });
  tone({ type: 'square', f: 440, f2: 660, dur: 0.12, vol: 0.1 });
  tone({ type: 'square', f: 660, f2: 990, dur: 0.18, vol: 0.08, delay: 0.06 });
}

