// REMATE DE HUESITO: «La familia entera». Velada de lucha libre: cartel de combate estelar,
// ring con cuerdas, público y flashes. Los colegas suben a los postes y se tiran en plancha
// uno detrás de otro sobre el rival hasta hacer una montaña; Huesito remata desde el poste,
// cuenta de tres a pantalla completa, campana, y alza el cinturón de campeón.
import { Scene, scene, OUTLINE, lerp, rand, prog, ramp, backOut, pick, text, label, circle, oval, rect, star, face, sfx } from './scene.js';
import { tr, pj } from '../../i18n/index.js';

const COUNT = 6;
const CLIMB = 2.45; // corren a los postes
const FIRST = 3.0; // primer salto
const EVERY = 0.3;
const FLY = 0.42;
const POST = 4.75; // Huesito sube al poste
const DIVE = 5.05;
const COUNTS = [5.85, 6.3, 6.75];
const LAYER = 22; // alto de cada uno en la montaña
const POST_H = 150;
const RING = 330; // medio ancho del ring

class HumanTower extends Scene {
  static timing = { hitAt: 5.5, winAt: 7.4 };
  static bars = false;

  /** Postes del ring. */
  posts() {
    return [this.mid - RING, this.mid + RING];
  }

  camera(t) {
    if (t >= CLIMB && t < this.winAt) return { x: this.mid, zoom: 0.95, y: -40 };
    if (t >= this.winAt) return { x: lerp(this.w.x, this.to.l, 0.3), zoom: 1.2, y: -20 };
    return null;
  }

  act(t) {
    const { w, l, fx, dir } = this;
    const crew = w.cfg.special.params.crew;
    const [pl, pr] = this.posts();
    if (this.cue('crowd', 0.9)) sfx.go();
    if (t >= 2.25 && t < POST) this.hold('callWind');
    if (this.cue('shout', 2.3)) {
      sfx.whistle();
      for (let i = 0; i < COUNT; i++) {
        const f = this.extra({ mod: crew[i % crew.length], x: this.mid + (i % 2 ? 1 : -1) * (700 + i * 30), anim: 'headRun' });
        f.i = i;
        f.post = i % 2 ? pr : pl;
      }
    }
    let landed = 0;
    for (const f of this.extras) {
      const at = FIRST + f.i * EVERY;
      const side = Math.sign(f.post - this.mid);
      if (t < at) {
        // corren al poste y se suben
        const k = ramp(t, CLIMB, CLIMB + 0.45 + f.i * 0.04);
        f.x = lerp(this.mid + side * (700 + f.i * 30), f.post - side * 8, k);
        f.y = k < 1 ? 0 : -POST_H;
        f.facing = -side;
        f.anim = k < 1 ? 'headRun' : 'slamUp';
        f.walkPhase += 0.45;
        f.onGround = true;
        continue;
      }
      const k = prog(t, at, at + FLY);
      const top = -(14 + f.i * LAYER);
      f.facing = -side;
      f.x = lerp(f.post, this.to.l + ((f.i % 3) - 1) * 13, k);
      f.y = lerp(-POST_H, top, k) - Math.sin(k * Math.PI) * 110;
      f.anim = 'slamDown';
      if (k >= 1) {
        landed++;
        f.anim = 'koDown';
        f.expr = 'win';
        f.x += Math.sin(t * 5 + f.i * 0.5) * f.i * 1.2;
        f.y = top + 6;
        if (this.cue(`land${f.i}`, at + FLY)) {
          this.bonk({ x: this.to.l, y: top - 10, color: pick(['#c1272d', '#1f9e5a', '#ffd23f']), word: f.i % 2 ? tr('remate.humanTower.plaf') : tr('remate.humanTower.pum'), freeze: 0.03, power: 1, flash: 0 });
          fx.dust(this.to.l, 0, 6);
        }
      }
      f.onGround = k >= 1;
    }
    if (landed) {
      this.mode = 'ko';
      this.fate.dx = 0;
    }
    // Huesito sube al poste y se tira desde arriba
    const myPost = Math.abs(pl - w.x) < Math.abs(pr - w.x) ? pl : pr;
    const peak = -(14 + COUNT * LAYER);
    if (t >= POST && t < DIVE) {
      const k = ramp(t, POST, POST + 0.25);
      w.x = lerp(this.to.w, myPost + dir * 8, k);
      w.y = -POST_H * k - Math.sin(k * Math.PI) * 60;
      w.onGround = k >= 1;
      w.facing = dir;
      this.hold(k < 1 ? 'jumpUp' : 'slamUp');
    }
    if (this.cue('perro', POST + 0.1)) fx.text(myPost + dir * 130, -POST_H - 170, '¡PERRO SANXE!', '#ffd23f', 44, 1.1);
    if (t >= DIVE && t < this.winAt) {
      const k = prog(t, DIVE, this.hitAt);
      w.x = lerp(myPost + dir * 8, this.to.l, k);
      w.y = k < 1 ? lerp(-POST_H, peak, k) - Math.sin(k * Math.PI) * 150 : peak + 10;
      w.onGround = false;
      this.hold(k < 1 ? 'slamDown' : 'koDown');
    }
    if (this.cue('leap', DIVE)) sfx.jump();
    if (this.cue('splash', this.hitAt)) {
      fx.impact(this.to.l, peak, 3, '#c1272d');
      for (const c of ['#c1272d', '#1f9e5a', '#ffffff']) fx.debris(this.to.l, peak, 12, c, 800);
      this.slam({ freeze: 0.45 });
    }
    COUNTS.forEach((at, i) => {
      if (this.cue(`count${i}`, at)) {
        sfx.hit(2);
        this.match.camera.shake(10 + i * 6);
      }
    });
    if (this.cue('bell', COUNTS[2] + 0.25)) sfx.bell();
    // para la foto se bajan todos
    if (t >= this.winAt) {
      for (const f of this.extras) {
        const slot = (f.i % 2 ? 1 : -1) * (100 + Math.floor(f.i / 2) * 46);
        Object.assign(f, { x: w.x + slot, y: 0, onGround: true, anim: 'win', behind: true, scale: 0.85, facing: -Math.sign(slot) });
      }
      w.x = this.mid - dir * 60;
      l.x = this.to.l + dir * 40;
    }
  }

  onWin() {
    // alza el cinturón (el cartel final)
    this.hold('slamUp');
    sfx.win();
  }

  // ------------------------------------------------------------ velada de lucha
  drawBackdrop(ctx, view) {
    const t = this.t;
    ctx.fillStyle = '#0e0b18';
    ctx.fillRect(0, 0, view.w, view.h);
    // focos del techo
    ctx.fillStyle = '#3a3a48';
    ctx.fillRect(0, 22, view.w, 10);
    for (let i = 0; i < 7; i++) {
      const x = ((i + 0.5) / 7) * view.w;
      rect(ctx, '#2a2a36', x - 18, 30, 36, 24, 4, 3);
      circle(ctx, '#fff3c4', x, 56, 10, 2);
    }
    // público con flashes
    this.layer(ctx, view, 0.35, () => {
      for (let row = 0; row < 3; row++) {
        for (let i = -22; i < 22; i++) {
          const x = i * 46 + (row % 2) * 23;
          const y = -130 - row * 50 + Math.sin(t * 7 + i * 1.3 + row) * 3;
          ctx.fillStyle = ['#2b1f3d', '#241a34', '#1c142a'][row];
          ctx.beginPath();
          ctx.arc(x, y, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(x - 20, y + 10, 40, 40);
        }
      }
      for (let i = 0; i < 4; i++) {
        const x = rand(-900, 900);
        const y = rand(-250, -120);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, rand(4, 9), 0, Math.PI * 2);
        ctx.fill();
      }
    });
    this.layer(ctx, view, 1, () => {
      ctx.fillStyle = '#1a1424';
      ctx.fillRect(-1500, 0, 3000, 400);
      // lona y faldón del ring
      const x0 = -RING - 30;
      rect(ctx, '#d9dde8', x0, -4, (RING + 30) * 2, 22, 2, 4);
      rect(ctx, '#c1272d', x0, 18, (RING + 30) * 2, 70, 0, 4);
      label(ctx, tr('remate.humanTower.luchaLibre'),0, 54, 40, '#ffffff');
      ctx.fillStyle = '#1f9e5a';
      ctx.fillRect(x0, 18, (RING + 30) * 2, 6);
    });
  }

  drawBack(ctx) {
    // cuerdas y postes
    const [pl, pr] = this.posts();
    ctx.lineCap = 'round';
    [['#c1272d', -50], ['#ffffff', -92], ['#1f9e5a', -134]].forEach(([c, y]) => {
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(pl, y);
      ctx.lineTo(pr, y);
      ctx.stroke();
      ctx.strokeStyle = c;
      ctx.lineWidth = 4;
      ctx.stroke();
    });
    for (const x of [pl, pr]) {
      rect(ctx, '#8794a3', x - 9, -POST_H - 10, 18, POST_H + 10, 4, 4);
      for (const [y, c] of [[-50, '#c1272d'], [-92, '#ffffff'], [-134, '#1f9e5a']]) rect(ctx, c, x - 14, y - 12, 28, 24, 6, 3);
    }
  }

  /** Cuenta de tres a pantalla completa. */
  drawScreen(ctx, view) {
    const t = this.t;
    const i = COUNTS.filter((at) => t >= at).length - 1;
    if (i < 0 || t >= this.winAt) return;
    const since = t - COUNTS[i];
    const s = lerp(2.2, 1, Math.min(1, since / 0.12));
    const last = i === 2;
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.42);
    ctx.scale(s, s);
    ctx.globalAlpha = last ? 1 : 1 - prog(since, 0.3, 0.45);
    if (last) star(ctx, 0, 0, 170, 110, 16, '#c1272d', t);
    text(ctx, [tr('remate.humanTower.uno'), tr('remate.humanTower.dos'), tr('remate.humanTower.tres')][i], 0, 0, last ? 120 : 100, last ? '#ffd23f' : '#ffffff', -0.05);
    ctx.restore();
  }

  /** Cartel de combate estelar. */
  drawIntro(ctx, view) {
    const t = this.t;
    if (t < 0.85 || t > 2.25) return;
    const out = ramp(t, 2.0, 2.25);
    const k = backOut(prog(t, 0.85, 1.15));
    ctx.save();
    ctx.globalAlpha = 1 - out;
    ctx.fillStyle = '#140d22';
    ctx.fillRect(0, 0, view.w, view.h);
    const cx = view.w * 0.3;
    const cy = view.h * 0.52;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(k, k);
    ctx.rotate(t * 0.5);
    star(ctx, 0, 0, 190, 130, 18, '#c1272d', 0, 5);
    star(ctx, 0, 0, 150, 115, 18, '#1f9e5a', 0.17, 0);
    ctx.restore();
    face(ctx, this.w.cfg, cx, cy, 86 * k, 'attack', t, 1);
    const tx = view.w * 0.68;
    label(ctx, tr('remate.humanTower.estaNoche'),tx, view.h * 0.22, 24, '#ffd23f', { maxW: view.w * 0.5 });
    text(ctx, '¡PERRO', tx, view.h * 0.38, Math.min(96, view.w * 0.1), '#ffffff', -0.08, view.w * 0.5);
    text(ctx, 'SANXE!', tx, view.h * 0.55, Math.min(96, view.w * 0.1), '#ffd23f', -0.08, view.w * 0.5);
    label(ctx, pj(this.w.cfg, 'finisher.name').toUpperCase(), tx, view.h * 0.7, 30, '#ffffff', { maxW: view.w * 0.5 });
    ctx.restore();
  }

  /** El cinturón de campeón. */
  drawTitle(ctx, view, pop) {
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.2);
    ctx.scale(pop, pop);
    belt(ctx, 0, 0, Math.min(1.3, view.w / 760), '¡AMEGO SEGARRO!');
    ctx.restore();
  }
}

/** Cinturón: correa negra, placa dorada y gemas. */
function belt(ctx, x, y, s, str) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  rect(ctx, '#1a1026', -260, -30, 520, 60, 24, 4);
  for (const sx of [-1, 1]) {
    oval(ctx, '#e6b422', sx * 190, 0, 42, 32, 0, 4);
    circle(ctx, sx < 0 ? '#c1272d' : '#1f9e5a', sx * 190, 0, 12, 3);
  }
  oval(ctx, '#ffd23f', 0, 0, 150, 62, 0, 5);
  oval(ctx, '#e6b422', 0, 0, 130, 50, 0, 3);
  text(ctx, str, 0, -4, 36, '#c1272d', 0, 230);
  label(ctx, tr('remate.humanTower.campeon'),0, 30, 16, OUTLINE);
  ctx.restore();
}

export default scene(HumanTower);
