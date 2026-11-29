// REMATE DE LISA: «Cien burpees». Se pone la gorra de sargento y pita; el rival hace
// burpees cada vez más rápido en un charco de sudor hasta que se derrite.
import { Scene, scene, lerp, rand, prog, ramp, backOut, pick, circle, oval, rect, text, sfx } from './scene.js';
import burpees from '../specials/burpees.js';

const START = 2.75;
const END_REPS = 5.5;

class BootCamp extends Scene {
  static timing = { hitAt: 5.9, winAt: 7.3 };
  static shout = '¡CIEN BURPEES, YA!';
  static title = '¡SIN LLORAR!';
  static colors = ['#0f7f70', '#a83c14'];

  reps() {
    return Math.round(100 * prog(this.t, START, END_REPS) ** 1.7);
  }

  act(t) {
    const { w, l, fx } = this;
    const sp = { params: { startup: 99 } }; // para que el silbato se vea en la mano
    if (this.cue('cap', 2.3)) {
      const head = { ...w.cfg.head, art: { ...w.cfg.head.art, extra: [...(w.cfg.head.art.extra || []), 'drillCap'] } };
      this.hold('callWind', { form: { ...w.cfg, head }, prop: this.whistle ||= (ctx, f, a) => burpees.prop(ctx, f, a, sp) });
      fx.ring(w.x, this.headY(w), '#14c9b0', 120, 0.35);
      sfx.whistle();
    }
    if (t >= START && t < END_REPS) {
      const k = prog(t, START, END_REPS);
      this.mode = 'burpee';
      l.animT += k * 0.06; // cada vez más rápido
      w.x = this.to.w + Math.sin(t * 2.4) * 45;
      this.hold(Math.floor(t * (3 + k * 5)) % 2 ? 'callGo' : 'callWind', { prop: this.whistle });
      if (Math.random() < 0.25 + k * 0.6) {
        fx.add({ type: 'drop', x: l.x + rand(-30, 30), y: this.headY() + rand(-20, 30), vx: rand(-220, 220), vy: rand(-300, -80), life: 0.55, max: 0.55, size: rand(3, 7), color: '#8fdcff', grav: 900 });
      }
      this.fate.tint = k > 0.35 ? `rgba(230,40,30,${(k - 0.35) * 0.5})` : null;
    }
    this.each('yell', START + 0.1, END_REPS - 0.3, 0.45, (i) => {
      sfx.whistle();
      fx.text(w.x + rand(-40, 40), -215 - (i % 2) * 30, pick(['¡ABAJO!', '¡ARRIBA!', '¡MÁS!', '¡NO PARES!', '¡VENGA!']), '#fff3a8', 40);
      this.match.camera.shake(5);
    });
    // ya no puede más
    if (t >= END_REPS && t < this.hitAt) {
      this.mode = 'dazed';
      l.paleT = 1;
      this.fate.tint = 'rgba(230,40,30,0.3)';
      this.fate.dx = rand(-4, 4);
      w.x = this.to.w;
      this.hold('callWind', { prop: this.whistle });
    }
    if (this.cue('final', this.hitAt)) {
      this.blast({ color: '#14c9b0', debris: ['#8fdcff', '#14c9b0', '#ffffff'], freeze: 0.45 });
      sfx.whistle();
    }
    if (t >= this.hitAt) {
      const k = ramp(t, this.hitAt, this.hitAt + 0.5);
      this.mode = 'dazed';
      l.paleT = 0;
      this.fate.dx = 0;
      this.fate.tint = null;
      this.fate.sy = 1 - k * 0.7;
      this.fate.sx = 1 + k * 0.95;
      if (t < this.winAt) this.hold('callGo', { prop: this.whistle });
    }
  }

  drawBack(ctx) {
    const k = ramp(this.t, START + 0.5, this.hitAt + 0.5);
    if (k <= 0) return;
    // charco de sudor
    oval(ctx, '#63c4ee', this.to.l, 5, 190 * k, 20 * k);
    oval(ctx, '#bdeeff', this.to.l - 40 * k, 2, 55 * k, 6 * k, 0, 0);
  }

  drawScreen(ctx, view) {
    const { t } = this;
    if (t < START || t >= this.winAt) return;
    const n = this.reps();
    const full = n >= 100;
    ctx.save();
    // marcador de gimnasio en el lado de Lisa
    ctx.translate(view.w * (0.5 + this.dir * 0.31), view.h * 0.3);
    const s = full ? 1 + 0.25 * backOut(prog(t, END_REPS, END_REPS + 0.3)) : 1;
    ctx.scale(s, s);
    rect(ctx, '#10131a', -105, -66, 210, 132, 16, 6);
    text(ctx, 'BURPEES', 0, -38, 30, '#14c9b0');
    text(ctx, String(n).padStart(3, '0'), 0, 18, 72, full ? '#ff3d5a' : '#fff3a8');
    for (let i = 0; i < 10; i++) circle(ctx, i < n / 10 ? '#35e06a' : '#3a404c', -81 + i * 18, 52, 6, 0);
    ctx.restore();
  }
}

export default scene(BootCamp);
