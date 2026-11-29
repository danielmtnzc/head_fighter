// REMATE DE CHEMI: «Lo he buscado». Teclea la pregunta en un buscador, le llueven las
// pruebas al rival, cae el móvil gigante y un sello le da la razón a pantalla completa.
import { Scene, scene, OUTLINE, lerp, rand, prog, ramp, backOut, pick, circle, rect, text, sfx } from './scene.js';
import { BUILDINGS } from '../specials/skyDrop.js';

const TYPE = 2.35;
const PROOF = 3.7;
const PHONE = 4.9;
const QUERY = '¿QUIÉN TIENE RAZÓN?';
const PROOFS = ['ESTUDIO', 'FUENTE', 'FOTO', 'GRÁFICA', 'WIKI', 'DATO', 'AUDIO', 'PDF'];

class SearchIt extends Scene {
  static timing = { hitAt: 5.6, winAt: 7.6 };
  static shout = 'BÚSCALO Y VERÁS';
  static title = '¡RAZÓN!';
  static colors = ['#0f6f96', '#14803c'];

  slowmo(t) {
    return t > PHONE + 0.25 && t < this.hitAt ? 0.6 : 1;
  }

  camera(t) {
    if (t >= PHONE && t < this.winAt) return { x: this.mid + this.dir * 30, zoom: 1.12 };
    return null;
  }

  act(t) {
    const { l, fx } = this;
    this.cardsIn ??= [];
    if (t >= TYPE && t < PROOF) this.hold(Math.floor(t * 12) % 2 ? 'callGo' : 'callWind');
    this.each('key', TYPE + 0.15, PROOF - 0.35, 0.09, () => sfx.select());
    if (this.cue('enter', PROOF - 0.15)) {
      sfx.go();
      fx.flash('#7df9ff', 0.5);
    }
    this.each('proof', PROOF, PROOF + 1.05, 0.15, (i) => {
      this.cardsIn.push({ at: this.t, label: PROOFS[i % PROOFS.length], y: this.headY() + rand(-25, 60), hit: false, tilt: rand(-0.35, 0.35) });
      sfx.swing();
    });
    if (t >= PROOF && t < PHONE) this.hold('castThrow');
    for (const c of this.cardsIn) {
      if (c.hit || t < c.at + 0.28) continue;
      c.hit = true;
      this.bonk({ y: c.y, color: pick(['#22b8e8', '#fff3a8', '#35c46a']), word: pick(['¡LEE!', '¡MIRA!', '', '¡ZAS!']), freeze: 0.03, power: 1 });
    }
    if (t >= PHONE && t < this.winAt) this.hold('callGo');
    if (this.cue('fall', PHONE)) sfx.shoot();
    if (this.cue('phone', this.hitAt)) {
      this.blast({ y: -90, color: '#22b8e8', debris: ['#8fd8f2', '#ffffff', '#2a3042'], freeze: 0.5 });
      fx.dust(l.x - 120, 0, 12, -1);
      fx.dust(l.x + 120, 0, 12, 1);
    }
    if (t >= this.hitAt) {
      this.fate.sy = 0.3;
      this.fate.sx = 1.7;
      this.fate.alpha = t < this.winAt ? 0 : 1;
    }
    if (this.cue('stamp', this.hitAt + 0.85)) {
      sfx.boom();
      this.match.camera.shake(24);
      fx.flash('#35c46a', 0.6);
    }
  }

  drawFront(ctx) {
    const { t, w, l, dir } = this;
    for (const c of this.cardsIn || []) {
      if (c.hit) continue;
      const k = prog(t, c.at, c.at + 0.28);
      ctx.save();
      ctx.translate(lerp(w.x + dir * 60, l.x, k), lerp(-110, c.y, k) - Math.sin(k * Math.PI) * 50);
      ctx.rotate(c.tilt);
      rect(ctx, '#ffffff', -34, -25, 68, 50, 7);
      rect(ctx, '#22b8e8', -34, -25, 68, 15, 7, 2);
      text(ctx, c.label, 0, 8, 20, '#ffd23f', 0, 60);
      ctx.restore();
    }
    // el móvil cae y, al ganar, se queda de pie a su espalda
    if (t >= PHONE && t < this.winAt) {
      const k = prog(t, PHONE, this.hitAt);
      const since = t - this.hitAt;
      const squash = since >= 0 && since < 0.2 ? Math.sin((since / 0.2) * Math.PI) * 0.13 : 0;
      ctx.save();
      ctx.translate(this.to.l, -660 * (1 - k * k));
      ctx.scale(1.1 + squash, 1.1 - squash);
      BUILDINGS.phone.draw(ctx, 'TENGO RAZÓN', t, since >= 0);
      ctx.restore();
    }
  }

  drawScreen(ctx, view) {
    const { t } = this;
    // buscador que se teclea solo
    if (t >= TYPE && t < PHONE) {
      const inK = backOut(prog(t, TYPE, TYPE + 0.25));
      const out = ramp(t, PHONE - 0.25, PHONE);
      const W = Math.min(560, view.w * 0.82);
      ctx.save();
      ctx.translate(view.w / 2, view.h * 0.21 - out * view.h * 0.4);
      ctx.scale(inK, inK);
      rect(ctx, '#ffffff', -W / 2, -34, W, 68, 34, 6);
      circle(ctx, '#ffffff', -W / 2 + 36, -4, 13, 5);
      ctx.lineWidth = 7;
      ctx.strokeStyle = OUTLINE;
      ctx.beginPath();
      ctx.moveTo(-W / 2 + 45, 6);
      ctx.lineTo(-W / 2 + 58, 20);
      ctx.stroke();
      const n = Math.floor(QUERY.length * prog(t, TYPE + 0.15, PROOF - 0.35));
      const cursor = Math.floor(t * 5) % 2 ? '|' : ' ';
      text(ctx, QUERY.slice(0, n) + cursor, 30, 2, 36, '#22b8e8', 0, W - 130);
      if (t >= PROOF - 0.15) text(ctx, 'RESULTADO: CHEMI (100 %)', 0, 66, 32, '#35e06a', 0, W);
      ctx.restore();
    }
    // sello de comprobado
    const from = this.hitAt + 0.65;
    if (t >= from && t < this.winAt) {
      const k = prog(t, from, from + 0.2);
      const s = lerp(3.5, 1, k * k);
      ctx.save();
      ctx.globalAlpha = k * (1 - ramp(t, this.winAt - 0.2, this.winAt));
      ctx.translate(view.w * (0.5 - this.dir * 0.2), view.h * 0.46);
      ctx.rotate(-0.22);
      ctx.scale(s, s);
      circle(ctx, '#35c46a', 0, 0, 118, 8);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, 102, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 20;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-48, -22);
      ctx.lineTo(-14, 12);
      ctx.lineTo(52, -56);
      ctx.stroke();
      text(ctx, 'COMPROBADO', 0, 52, 38, '#ffffff', 0, 180);
      ctx.restore();
    }
  }
}

export default scene(SearchIt);
