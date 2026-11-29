// REMATE DE HUESITO: «La familia entera». Sus colegas caen en plancha uno encima de otro
// hasta formar una torre sobre el rival y Huesito la corona saltando desde las alturas.
import { Scene, scene, lerp, prog, ramp, pick, oval, text, sfx } from './scene.js';

const FIRST = 2.7;
const EVERY = 0.22;
const FLY = 0.42;
const COUNT = 8;
const LEAP = FIRST + COUNT * EVERY + 0.35;
const LAYER = 22; // alto de cada uno en la torre

class HumanTower extends Scene {
  static timing = { hitAt: LEAP + 0.75, winAt: 7.6 };
  static shout = '¡PERRO SANXE!';
  static title = '¡AMEGO SEGARRO!';
  static colors = ['#9c1c22', '#146b3d'];

  camera(t) {
    if (t >= FIRST && t < this.winAt) return { x: this.l.x - this.dir * 60, zoom: 0.98 };
    return null;
  }

  act(t) {
    const { w, l, fx, dir } = this;
    const crew = w.cfg.special.params.crew;
    if (t >= 2.25 && t < LEAP) this.hold('callWind');
    if (this.cue('shout', 2.35)) {
      sfx.whistle();
      for (let i = 0; i < COUNT; i++) {
        const f = this.extra({ mod: crew[i % crew.length], x: -2000, y: -500, anim: 'slamDown' });
        f.i = i;
        f.from = i % 2 ? 1 : -1;
      }
    }
    let landed = 0;
    for (const f of this.extras) {
      const at = FIRST + f.i * EVERY;
      if (t < at) continue;
      const k = prog(t, at, at + FLY);
      const top = -(14 + f.i * LAYER);
      f.facing = -f.from;
      f.x = lerp(this.to.l + f.from * 520, this.to.l + ((f.i % 3) - 1) * 13, k);
      f.y = lerp(-420, top, k) - Math.sin(k * Math.PI) * 90;
      if (k >= 1) {
        // tumbado sobre el de abajo, tambaleándose
        landed++;
        f.anim = 'koDown';
        f.expr = 'win';
        f.x += Math.sin(t * 5 + f.i * 0.5) * f.i * 1.4;
        f.y = top + 6;
        if (this.cue(`land${f.i}`, at + FLY)) {
          this.bonk({ x: this.to.l, y: top - 10, color: pick(['#c1272d', '#1f9e5a', '#ffd23f']), word: f.i % 2 ? '¡PLAF!' : '¡PUM!', freeze: 0.03, power: 1 });
          fx.dust(this.to.l, 0, 6);
        }
      }
      f.onGround = k >= 1;
    }
    if (landed) {
      this.fate.sy = Math.max(0.3, 1 - landed * 0.2);
      this.fate.sx = 1 + Math.min(0.55, landed * 0.12);
    }
    // Huesito coge altura y remata la torre
    const peak = -(14 + COUNT * LAYER);
    if (t >= LEAP && t < this.winAt) {
      const k = prog(t, LEAP, this.hitAt);
      w.onGround = k >= 1;
      w.x = lerp(this.to.w, this.to.l, ramp(t, LEAP, this.hitAt));
      w.y = k < 1 ? lerp(0, peak, k) - Math.sin(k * Math.PI) * 120 : peak + 10;
      this.hold(k >= 1 ? 'win' : k < 0.5 ? 'jumpUp' : 'slamDown');
    }
    if (this.cue('leap', LEAP)) sfx.jump();
    if (this.cue('crown', this.hitAt)) {
      this.blast({ y: peak, color: '#c1272d', debris: ['#c1272d', '#1f9e5a', '#ffffff'], freeze: 0.45 });
    }
    this.each('cheer', this.hitAt + 0.5, this.winAt - 0.2, 0.35, () => sfx.go());
    // para la foto final se bajan todos y celebran alrededor
    if (t >= this.winAt) {
      for (const f of this.extras) {
        const slot = (f.i % 2 ? 1 : -1) * (105 + Math.floor(f.i / 2) * 44);
        f.x = w.x + slot * dir;
        f.y = 0;
        f.onGround = true;
        f.anim = 'win';
        f.behind = true;
        f.scale = 0.85;
      }
      this.fate.sy = 0.3;
      this.fate.sx = 1.55;
      l.x = this.to.l;
      w.x = this.to.w + dir * 60;
    }
  }

  drawBack(ctx) {
    const { t } = this;
    // sombra del que viene por el aire
    if (t >= FIRST && t < LEAP) oval(ctx, 'rgba(10,4,20,0.35)', this.to.l, 3, 70 + Math.sin(t * 20) * 8, 12, 0, 0);
  }

  drawFront(ctx) {
    if (this.t >= this.hitAt && this.t < this.winAt) {
      text(ctx, '¡VAMOOOS!', this.to.l - this.dir * 190, -230 + Math.sin(this.t * 14) * 7, 46, '#ffd23f', -0.12);
    }
  }
}

export default scene(HumanTower);
