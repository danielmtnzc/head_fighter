// ENTRADA GENÉRICA (de reserva, para quien no tenga la suya): se apagan las luces, un foco cae
// sobre su sitio, llega andando, saluda y sale su nombre en grande.
import { Entrance, SEG, OUTLINE, lerp, ramp, window01, write, badges, sfx, tone } from './base.js';
import { pj } from '../i18n/index.js';

class Spotlight extends Entrance {
  static fonts = ['bangers'];

  begin() {
    const p = this.p;
    p.rest('walk');
    p.x = this.home - this.dir * 260;
    p.vx = this.dir * 200;
    tone({ type: 'sine', f: 90, f2: 70, dur: 0.5, vol: 0.2 });
  }

  act(t) {
    const p = this.p;
    if (t < 0.7) {
      p.x = lerp(this.home - this.dir * 260, this.home, ramp(t, 0, 0.7));
      p.walkPhase += 0.32;
    } else if (this.cue('stop', 0.7)) {
      p.x = this.home;
      p.vx = 0;
      p.set('win', { expr: 'win' });
      sfx.special();
    }
    if (this.cue('relax', 1.3)) p.set('idle', { expr: 'idle' });
  }

  dark() {
    return window01(this.t, 0, SEG, 0.2, 0.3) * 0.6;
  }

  drawBackdrop(ctx, view) {
    ctx.fillStyle = `rgba(8,4,20,${this.dark()})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }

  drawBack(ctx) {
    const a = this.dark() / 0.6;
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a * 0.28;
    ctx.fillStyle = '#fff6c8';
    ctx.beginPath();
    ctx.moveTo(this.home - 30, -420);
    ctx.lineTo(this.home + 30, -420);
    ctx.lineTo(this.home + 110, 0);
    ctx.lineTo(this.home - 110, 0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(this.home, 0, 110, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawCard(ctx, view) {
    const c = this.card(0.75);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const y = view.h * 0.3;
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(x, y);
    ctx.scale(c.pop, c.pop);
    write(ctx, this.cfg.name.toUpperCase(), 0, 0, { size: 78, color: this.cfg.color, stroke: OUTLINE, line: 12, maxW: w, rot: -0.04 });
    write(ctx, pj(this.cfg, 'tagline') || '', 0, 52, { size: 28, color: '#fff', stroke: OUTLINE, line: 6, maxW: w });
    badges(ctx, this.cfg, 0, 92, { align: 'center', size: 20 });
    ctx.restore();
  }
}

export default Spotlight;
