// ENTRADA DE ARA: «Pase de revista». Suena la corneta y tres bichitos entran a trompicones y
// forman en una fila torcida; Ara llega marcando el paso, con bata y fonendo, grita
// «¡FIIIRMES!», se cuadran, les toma el pulso uno a uno y se van marchando. Rótulo militar:
// nombre estarcido sobre una chapa de camuflaje y un sello de «APTA PARA EL COMBATE».
import { Entrance, OUTLINE, lerp, prog, ramp, backOut, variant, write, badges, rect, sfx, tone, noise } from './base.js';
import { drawBicho } from '../characters/bichos.js';
import { SpeechBubble } from '../combat/specials/bubble.js';

const ENTER = [0, 0.55];
const MARCH = [0.3, 0.95];
const SHOUT = 1.02;
const PULSE = [1.3, 1.45, 1.6]; // un latido por bichito
const LEAVE = 1.78;
const STAMP = 1.55;

class RollCall extends Entrance {
  static fonts = ['stencil'];

  begin() {
    const p = this.p;
    this.coat = variant(this.cfg, { body: { shirt: '#f6f8fb', detail: 'labcoat', detailColor: '#2bb3a3' } });
    p.hidden = false;
    p.x = this.home - this.dir * 330;
    p.set('walk', { form: this.coat, expr: 'attack' });
    // corneta
    [392, 523, 659, 523].forEach((f, i) => tone({ type: 'sawtooth', f, dur: 0.12, vol: 0.06, delay: i * 0.12 }));
  }

  camera() {
    return this.focus(1.5, -4, 95);
  }

  act(t, dt) {
    const { p, fx, home, dir } = this;
    if (t < MARCH[1]) {
      p.x = lerp(home - dir * 330, home, prog(t, MARCH[0], MARCH[1]));
      p.vx = dir * 200;
      p.walkPhase += dt * 17;
    }
    this.each('step', 0.4, 0.88, 0.16, () => noise({ dur: 0.06, vol: 0.28, freq: 300 }));
    if (this.cue('halt', MARCH[1])) {
      p.x = home;
      p.vx = 0;
      p.set('idle', { form: this.coat, expr: 'attack' });
      fx.dust(home, 0, 8);
    }
    if (this.cue('shout', SHOUT)) {
      p.set('callGo', { form: this.coat, expr: 'attack' });
      sfx.whistle();
      this.bubble = new SpeechBubble(p, '¡FIIIRMES!', 0.75);
      this.intro.cam.shake(10);
    }
    PULSE.forEach((at, i) => {
      if (this.cue(`pulse${i}`, at)) {
        p.set('punchHit', { form: this.coat, expr: 'idle' });
        tone({ type: 'sine', f: 1200, dur: 0.07, vol: 0.12 });
        fx.text(this.spot(i), -92, '♥', '#ff4f6d', 34, 0.35);
      }
    });
    if (this.cue('dismiss', LEAVE)) p.set('salute', { form: this.coat, expr: 'win' });
    if (this.cue('stamp', STAMP + 0.12)) {
      noise({ dur: 0.15, vol: 0.45, freq: 500 });
      this.intro.cam.shake(9);
    }
    if (this.cue('rest', 2.12)) {
      fx.flash('#fff', 0.35);
      p.rest();
    }
    if (this.bubble && !this.bubble.dead) this.bubble.update(dt);
  }

  /** Sitio de cada bichito en la fila, hacia el centro. */
  spot(i) {
    return this.home + this.dir * (75 + i * 58);
  }

  drawBack(ctx) {
    const { t, dir } = this;
    for (let i = 0; i < 3; i++) {
      const k = ramp(t, ENTER[0] + i * 0.07, ENTER[1] + i * 0.07);
      let x = lerp(this.spot(i) + dir * 420, this.spot(i), k);
      let facing = -dir;
      let step = k < 1 ? t * 24 + i : null;
      // fila torcida hasta la orden
      let rot = t < SHOUT ? [0.16, -0.2, 0.1][i] * k : 0;
      let arm = t >= SHOUT ? 'salute' : 'down';
      if (t >= LEAVE) {
        const out = prog(t, LEAVE + i * 0.04, 2.4);
        x = this.spot(i) + dir * out * 520;
        facing = dir;
        step = t * 22 + i;
        arm = 'down';
        rot = 0;
      }
      const jump = Math.sin(prog(t, SHOUT, SHOUT + 0.16) * Math.PI) * 16;
      ctx.save();
      ctx.globalAlpha = 1 - ramp(t, 2.2, 2.4);
      drawBicho(ctx, { x, y: -jump, facing, step, rot, arm, expr: t >= SHOUT && t < SHOUT + 0.3 ? 'attack' : 'idle' });
      ctx.restore();
    }
  }

  drawFront(ctx) {
    if (this.bubble && !this.bubble.dead) this.bubble.draw(ctx);
  }

  drawCard(ctx, view) {
    const c = this.card(1.12, 0.25);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const bw = Math.min(w, 400);
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(x, view.h * 0.2);
    ctx.save();
    ctx.scale(c.pop, c.pop);
    // chapa de camuflaje con remaches
    rect(ctx, '#56632f', -bw / 2, -52, bw, 104, 8, 5);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-bw / 2 + 3, -49, bw - 6, 98, 6);
    ctx.clip();
    for (const [px, py, rx, ry, col] of [[-0.36, -30, 55, 24, '#3e4a22'], [0.08, 34, 74, 22, '#7b7f45'], [0.38, -22, 50, 30, '#3e4a22'], [-0.14, 4, 36, 16, '#7b7f45'], [-0.46, 36, 40, 22, '#2f381b']]) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(px * bw, py, rx, ry, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#c9ccb0';
    for (const px of [-1, 1]) {
      for (const py of [-38, 38]) {
        ctx.beginPath();
        ctx.arc(px * (bw / 2 - 14), py, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    write(ctx, this.cfg.name.toUpperCase(), 0, 4, { font: 'stencil', size: 68, color: '#fff7d6', stroke: OUTLINE, line: 8, maxW: bw - 60, spacing: 8 });
    ctx.restore();
    if (this.t > 1.3) {
      ctx.globalAlpha = c.alpha * prog(this.t, 1.3, 1.42);
      write(ctx, (this.cfg.tagline || '').toUpperCase(), 0, 74, { font: 'stencil', size: 17, color: '#fff', stroke: OUTLINE, line: 5, maxW: bw });
      badges(ctx, this.cfg, 0, 104, { font: 'stencil', size: 14, align: 'center', short: true, padX: 10, h: 26, color: () => '#fff' });
    }
    if (this.t >= STAMP) {
      // sello que cae sobre la chapa
      const k = prog(this.t, STAMP, STAMP + 0.14);
      const s = backOut(k) * (1 + (1 - k) * 1.6);
      ctx.globalAlpha = c.alpha * Math.min(1, k * 2);
      ctx.translate(0, 146);
      ctx.rotate(-0.09);
      ctx.scale(s, s);
      rect(ctx, 'rgba(255,247,214,0.95)', -130, -21, 260, 42, 6, 0);
      ctx.strokeStyle = '#c1121f';
      ctx.lineWidth = 4;
      ctx.strokeRect(-124, -16, 248, 32);
      write(ctx, 'APTA PARA EL COMBATE', 0, 1, { font: 'stencil', size: 19, color: '#c1121f', maxW: 236 });
    }
    ctx.restore();
  }
}

export default RollCall;
