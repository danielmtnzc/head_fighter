// REMATE DE JD: «Mini Peka gigante». Se transforma, crece hasta hacerse enorme, arranca
// a la carrera y de un cabezazo estampa al rival contra la pantalla.
import { Scene, scene, lerp, rand, prog, ramp, circle, sfx } from './scene.js';
import { drawFighter } from '../../characters/fighterRenderer.js';

const MORPH = 2.5;
const GROW = 3.0;
const RUN = 4.5;
const BIG = 2.1; // cuánto crece

class GiantKnight extends Scene {
  static timing = { hitAt: 5.25, winAt: 7.5 };
  static shout = '¡CABEZA DE HIERRO!';
  static title = '¡CABEZAZO!';
  static colors = ['#3b2a78', '#1f7a3c'];
  static spread = [210, 130];

  camera(t) {
    if (t >= GROW && t < RUN) return { x: this.w.x + this.dir * 90, zoom: 1.05 };
    return { x: this.mid, zoom: 1.1 };
  }

  act(t) {
    const { w, l, fx, dir } = this;
    const sp = w.cfg.special.params;
    if (this.cue('morph', MORPH)) {
      const form = { ...w.cfg, head: sp.form.head, body: { ...w.cfg.body, ...sp.form.body } };
      this.hold('transform', { form });
      fx.flash('#8dff6a', 0.7);
      fx.ring(w.x, -60, '#8dff6a', 150, 0.4);
      for (let i = 0; i < 16; i++) fx.glow(w.x, -55, i % 2 ? '#8b5cf6' : '#8dff6a', rand(9, 20), 0.5, rand(-260, 260), rand(-260, 200));
      sfx.boom();
    }
    this.size = lerp(1, BIG, ramp(t, GROW, GROW + 0.9));
    this.each('stomp', GROW + 0.2, GROW + 0.9, 0.23, () => {
      sfx.hit(2);
      this.match.camera.shake(9);
      fx.dust(w.x, 0, 8);
    });
    if (t >= 3.95 && t < RUN) {
      this.hold('dashCharge');
      if (Math.random() < 0.6) fx.glow(w.x + rand(-80, 80), rand(-220, -10), '#8dff6a', rand(8, 15), 0.3, 0, -90);
    }
    if (this.cue('growl', 4.0)) sfx.inhale();
    if (t >= RUN && t < this.winAt) {
      const k = prog(t, RUN, this.hitAt);
      w.x = lerp(this.to.w, this.to.l - dir * 110, k * k);
      w.walkPhase += 0.55;
      this.hold(k < 1 ? 'headRun' : 'headbutt');
      if (k < 1) {
        fx.speedLines(dir, 3);
        fx.dust(w.x - dir * 50, 0, 2, -dir);
      }
    }
    if (this.cue('run', RUN)) sfx.shoot();
    if (this.cue('butt', this.hitAt)) {
      this.blast({ color: '#8dff6a', debris: ['#8dff6a', '#8794a3', '#ffffff'], freeze: 0.5, crack: false });
      sfx.shotgun();
    }
    // sale despedido hacia la pantalla (se dibuja aparte) y no vuelve
    if (t >= this.hitAt) this.fate.alpha = 0;
    if (this.cue('splat', this.hitAt + 0.45)) {
      this.blast({ y: -150, freeze: 0.35 });
      this.fx.parts.length = 0;
      this.crack.x = 0.62;
    }
    if (t >= this.winAt && this.cue('back', this.winAt)) w.x = this.to.w + dir * 60;
  }

  drawBack(ctx) {
    // el gigante se dibuja ampliado desde sus pies
    if (this.size > 1.001 && this.t < this.winAt) {
      const { w } = this;
      this.hideWinner = true;
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.scale(this.size, this.size);
      ctx.translate(-w.x, -w.y);
      drawFighter(ctx, w);
      ctx.restore();
    } else this.hideWinner = false;
  }

  /** El rival estampado contra el cristal, resbalando hacia abajo. */
  drawScreen(ctx, view) {
    const since = this.t - this.hitAt;
    if (since < 0 || this.t >= this.winAt) return;
    const { l } = this;
    const fly = prog(since, 0, 0.45);
    const slide = ramp(this.t, this.hitAt + 0.75, this.winAt);
    const s = lerp(1.2, 3.6, fly * fly);
    const x = view.w * lerp(0.55, 0.62, fly);
    const y = view.h * lerp(0.7, 0.98, fly) + slide * view.h * 0.75;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.dir * (1 - fly) * Math.PI * 3);
    ctx.scale(s * (fly >= 1 ? 1.12 : 1), s * (fly >= 1 ? 0.92 : 1));
    ctx.translate(-l.x, -l.y);
    drawFighter(ctx, l);
    ctx.restore();
    // rastro que deja al resbalar
    if (slide > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        ctx.lineWidth = 12 - Math.abs(i) * 3;
        ctx.beginPath();
        ctx.moveTo(x + i * 55, view.h * 0.35 + Math.abs(i) * 20);
        ctx.lineTo(x + i * 55, y - view.h * 0.45);
        ctx.stroke();
      }
    }
  }
}

export default scene(GiantKnight);
