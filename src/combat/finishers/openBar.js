// REMATE DE KALONG: «Barra libre». Lluvia de botellas, un vaso de chupito gigante que
// encierra al rival y se llena de Jager, y un brindis para acabar.
import { Scene, scene, lerp, rand, prog, ramp, backOut, pick, circle, rect, poly, text, sfx } from './scene.js';
import { ITEMS } from '../specials/items.js';

const RAIN = 2.7;
const GLASS = 4.2;
const FILL = 4.75;

class OpenBar extends Scene {
  static timing = { hitAt: 5.95, winAt: 7.3 };
  static shout = '¡ESTE VA POR TI!';
  static title = '¡A TU SALUD!';
  static colors = ['#14602c', '#a8560a'];

  act(t) {
    const { w, l, fx } = this;
    this.each('throw', RAIN, RAIN + 1.2, 0.2, (i) => {
      sfx.swing();
      this.bottles ??= [];
      this.bottles.push({ at: this.t, x: l.x + rand(-38, 38), y: this.headY() + rand(-34, 30), spin: i % 2 ? 9 : -9, broke: false });
    });
    if (t >= RAIN - 0.2 && t < RAIN + 1.35) this.hold(Math.floor(t * 10) % 2 ? 'itemWind' : 'castThrow');
    for (const b of this.bottles || []) {
      if (!b.broke && t >= b.at + 0.4) {
        b.broke = true;
        this.bonk({ x: b.x, y: b.y, color: '#3f9b4f', word: pick(['¡CHIN!', '¡CRAS!', '¡HIP!']), freeze: 0.03, sound: false });
        for (const c of ITEMS.bottle.shards) fx.debris(b.x, b.y, 4, c, 520);
        sfx.glass();
      }
    }
    if (t >= GLASS - 0.1 && t < FILL) this.hold('callWind');
    if (this.cue('glass', GLASS + 0.35)) {
      sfx.boom();
      sfx.glass();
      this.match.camera.shake(18);
      fx.dust(l.x - 100, 0, 8, -1);
      fx.dust(l.x + 100, 0, 8, 1);
    }
    if (t >= FILL && t < this.hitAt) this.hold('callGo');
    if (this.cue('pour', FILL)) sfx.splash();
    this.each('glug', FILL + 0.3, this.hitAt - 0.2, 0.28, () => sfx.splash());
    // flota y da vueltas dentro del vaso
    const k = ramp(t, FILL + 0.35, this.hitAt);
    if (t >= FILL && t < this.winAt + 2) {
      this.mode = 'dazed';
      this.fate.dy = -55 * k + Math.sin(t * 5) * 7 * k;
      this.fate.rot = Math.sin(t * 3.3) * 0.45 * k;
      if (k > 0.3) this.fate.tint = 'rgba(120,200,80,0.22)';
      if (Math.random() < 0.3) fx.add({ type: 'ring', x: l.x + rand(-50, 50), y: rand(-170, -20), life: 0.4, max: 0.4, size: rand(8, 15), color: '#ffe9b0' });
    }
    if (this.cue('toast', this.hitAt)) {
      this.blast({ y: -150, color: '#ffd23f', debris: ['#ffd23f', '#f08a24', '#ffffff'], freeze: 0.35 });
      fx.text(l.x, -245, '¡HIC!', '#ffffff', 64, 1.2);
    }
    if (t >= this.hitAt && t < this.winAt) this.hold('itemWind', { prop: this.bottleProp });
  }

  bottleProp(ctx) {
    ctx.rotate(-Math.PI / 2);
    ctx.translate(0, ITEMS.bottle.grip);
    ITEMS.bottle.draw(ctx);
  }

  drawFront(ctx) {
    const { t, w, l, dir } = this;
    for (const b of this.bottles || []) {
      if (b.broke) continue;
      const k = prog(t, b.at, b.at + 0.4);
      ctx.save();
      ctx.translate(lerp(w.x + dir * 50, b.x, k), lerp(-90, b.y, k) - Math.sin(k * Math.PI) * 130);
      ctx.rotate((t - b.at) * b.spin);
      ITEMS.bottle.draw(ctx);
      ctx.restore();
    }
    if (t < GLASS) return;
    const drop = prog(t, GLASS, GLASS + 0.35);
    ctx.save();
    ctx.translate(this.to.l, -520 * (1 - drop * drop));
    const [top, bot, h] = [108, 82, 238];
    const half = (y) => lerp(bot, top, y / h);
    // líquido
    const level = h * 0.86 * ramp(t, FILL, this.hitAt - 0.15);
    if (level > 2) {
      const wave = (x) => -level + Math.sin(x * 0.07 + t * 7) * 5;
      ctx.beginPath();
      ctx.moveTo(-bot, 0);
      for (let x = -half(level); x <= half(level); x += 12) ctx.lineTo(x, wave(x));
      ctx.lineTo(half(level), wave(half(level)));
      ctx.lineTo(bot, 0);
      ctx.fillStyle = 'rgba(165,80,12,0.68)';
      ctx.fill();
      ctx.fillStyle = 'rgba(255,225,150,0.85)';
      for (let x = -half(level) + 8; x < half(level); x += 17) circle(ctx, 'rgba(255,230,170,0.9)', x, wave(x), 8, 0);
    }
    // chorro desde la botella
    if (t >= FILL && t < this.hitAt - 0.15) {
      ctx.fillStyle = 'rgba(200,105,20,0.9)';
      ctx.fillRect(-9 + Math.sin(t * 30) * 3, -330, 18, 330 - level);
      ctx.save();
      ctx.translate(26, -352);
      ctx.rotate(Math.PI * 1.15);
      ctx.scale(1.9, 1.9);
      ITEMS.bottle.draw(ctx);
      ctx.restore();
    }
    // cristal
    poly(ctx, 'rgba(210,240,255,0.2)', [[-top, -h], [-bot, 0], [bot, 0], [top, -h]], 5);
    rect(ctx, 'rgba(225,246,255,0.7)', -bot - 2, -14, bot * 2 + 4, 18, 6);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-top + 18, -h + 18);
    ctx.lineTo(-bot + 16, -30);
    ctx.stroke();
    rect(ctx, '#f08a24', -50, -92, 100, 36, 8);
    text(ctx, 'JAGER', 0, -73, 28, '#fff3d0');
    ctx.restore();
    if (t >= this.winAt) text(ctx, '¡HIP!', l.x + Math.sin(t * 6) * 20, -285 + Math.sin(t * 9) * 8, 34, '#ffffff', 0.2);
  }
}

export default scene(OpenBar);
