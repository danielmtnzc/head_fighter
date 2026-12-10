// REMATE DE JD: «Pelea en las fiestas». Presentación: el cartel de las fiestas. Verbena en la
// plaza, con orquesta, churrería y banderines; JD empuja al rival y empieza una nube de pelea que
// se va tragando músicos, la churrería y el toldo, con cabezas que asoman pidiendo auxilio. Dentro
// se pone la armadura y la revienta de un cabezazo: quedan todos amontonados, con el rival en lo
// alto y JD sentado encima preguntando «¿QUIÉN MÁS?».
import { Scene, scene, OUTLINE, lerp, rand, prog, ramp, backOut, pick, text, label, shape, circle, oval, rect, poly, star, face, drawFighter, sfx } from './scene.js';
import { tr, pj } from '../../i18n/index.js';

const SHOVE = 2.35;
const CLOUD = 2.75;
const BAND = 3.55; // se traga a la orquesta
const STALL = 4.35; // y la churrería
const AWNING = 5.05; // y el toldo
const ARMOR = 5.65; // asoma el yelmo
const BUTT = 6.25;
const FALL = 0.5; // lo que tarda en caer el montón
const COLORS = ['#ff4f8b', '#ffd23f', '#3ddc97', '#3d9bff', '#ff8a3d'];

// los de la verbena: aspecto, sitio de partida (desde el centro) y hueco en el montón
const FOLK = [
  { art: { hair: 'bald', extra: ['thickBrows', 'mustache'] }, body: { shirt: '#f4f6f8', detail: null, scale: 1 }, x: -330, pile: -74, py: 0, rot: 1.57, cry: tr('remate.villageBrawl.miTrompeta'), item: 'trumpet' },
  { art: { hair: 'curtain', extra: ['glasses'] }, body: { shirt: '#2fa36b', detail: null, scale: 0.95 }, x: -255, pile: 72, py: 0, rot: -1.57, cry: tr('remate.villageBrawl.miBombo'), item: 'drum' },
  { art: { hair: 'buzz', extra: ['beard'] }, body: { shirt: '#e8c33a', detail: null, scale: 1.05, width: 1.25 }, x: 320, pile: 4, py: -34, rot: 1.5, cry: tr('remate.villageBrawl.misChurros'), item: null },
];

class VillageBrawl extends Scene {
  static timing = { hitAt: BUTT, winAt: 7.35 };
  static outro = 2.1;
  static spread = [150, 130];
  static bars = false;

  constructor(match, side) {
    super(match, side);
    this.pileX = this.mid + this.dir * 70;
    this.folk = FOLK.map((m) => {
      const f = this.extra({ base: this.w.cfg, mod: { art: m.art, body: m.body }, x: this.mid + m.x, facing: m.x < 0 ? 1 : -1, anim: 'win', expr: 'win' });
      f.behind = true;
      return f;
    });
    const sp = this.w.cfg.special.params;
    this.armor = { ...this.w.cfg, head: sp.form.head, body: { ...this.w.cfg.body, ...sp.form.body } };
  }

  camera(t) {
    if (t >= CLOUD && t < BUTT) return { x: this.mid, zoom: 1.08 };
    if (t >= BUTT && t < this.winAt) return { x: this.pileX - this.dir * 60, zoom: 1.12 };
    if (t >= this.winAt) return { x: this.pileX - this.dir * 110, zoom: 1.15 };
    return null;
  }

  /** Centro y radio de la nube de pelea. */
  cloud() {
    const t = this.t;
    const grow = ramp(t, CLOUD, CLOUD + 0.3) * (1 + 0.14 * ramp(t, BAND, BAND + 0.2) + 0.14 * ramp(t, STALL, STALL + 0.2) + 0.14 * ramp(t, AWNING, AWNING + 0.2));
    const roam = ramp(t, CLOUD + 0.2, BAND) * (1 - ramp(t, ARMOR, BUTT));
    return { x: this.mid + Math.sin((t - CLOUD) * 3.4) * 95 * roam, y: -80 - Math.abs(Math.sin(t * 9)) * 10, r: 82 * grow };
  }

  act(t) {
    const { w, l, fx, dir } = this;
    if (this.cue('poster', 0.9)) sfx.boom();
    if (t < CLOUD) this.each('music', 0.2, 2.2, 0.28, () => sfx.beep());
    if (this.cue('shove', SHOVE)) {
      this.hold('punchHit');
      fx.text(w.x, this.headY(w) - 90, tr('remate.villageBrawl.ehTu'), '#ffd23f', 38, 0.6);
      this.bonk({ x: l.x - dir * 40, y: -70, word: tr('remate.villageBrawl.pum'), power: 1, flash: 0.15 });
    }
    if (t >= SHOVE && t < CLOUD) w.x = lerp(this.to.w, this.mid - dir * 55, ramp(t, SHOVE, CLOUD));
    if (t >= SHOVE + 0.15 && t < CLOUD) l.x = lerp(this.to.l, this.mid + dir * 55, ramp(t, SHOVE + 0.15, CLOUD));
    this.hideWinner = t >= CLOUD + 0.12; // luego se pinta en drawFront
    this.hideLoser = t >= CLOUD + 0.12 && t < BUTT;
    if (this.cue('cloud', CLOUD)) {
      sfx.boom();
      fx.text(this.mid, -230, tr('remate.villageBrawl.pelea'), '#ff4f8b', 56, 0.8);
      this.match.camera.shake(16);
    }
    // golpes dentro de la nube
    this.each('hits', CLOUD + 0.2, BUTT - 0.25, 0.19, (i) => {
      const c = this.cloud();
      sfx.hit(i % 3 === 0 ? 3 : 2);
      fx.impact(c.x + rand(-c.r, c.r) * 0.8, c.y + rand(-c.r, c.r) * 0.5, 1, pick(COLORS));
      if (i % 3 === 0) fx.text(c.x + rand(-110, 110), c.y - c.r - rand(0, 40), pick([tr('remate.villageBrawl.zas'), tr('remate.villageBrawl.paf'), tr('remate.villageBrawl.toma'), tr('remate.villageBrawl.catacroc'), tr('remate.villageBrawl.ay')]), pick(COLORS), 34, 0.45, rand(-0.2, 0.2));
      this.match.camera.shake(7);
    });
    [[BAND, 0], [BAND + 0.15, 1], [STALL + 0.1, 2]].forEach(([at, i]) => {
      const f = this.folk[i];
      if (t >= at - 0.35 && t < at) {
        // salen volando hacia la nube
        const k = prog(t, at - 0.35, at);
        f.x = lerp(this.mid + FOLK[i].x, this.cloud().x, k * k);
        f.y = -Math.sin(k * Math.PI) * 90;
        f.rot = k * 5 * (FOLK[i].x < 0 ? 1 : -1);
        f.anim = 'hurtAir';
        f.expr = 'hurt';
      }
      if (this.cue(`gulp${i}`, at)) f.hidden = true;
      if (this.cue(`cry${i}`, at + 0.28)) fx.text(this.cloud().x + (i % 2 ? 90 : -90), -190, FOLK[i].cry, '#ffffff', 30, 0.6);
    });
    if (this.cue('stall', STALL)) sfx.glass();
    if (t >= CLOUD && t < BUTT && Math.random() < 0.5) {
      const c = this.cloud();
      fx.dust(c.x + rand(-c.r, c.r), 0, 2);
    }
    if (this.cue('armor', ARMOR)) {
      sfx.special();
      fx.ring(this.cloud().x, -200, '#8dff6a', 130, 0.4);
      fx.text(this.cloud().x, -290, tr('remate.villageBrawl.cabezaDeHierro'), '#8dff6a', 36, 0.55);
    }
    if (this.cue('butt', BUTT)) {
      const c = this.cloud();
      for (const col of ['#e8dcc8', '#c0392b', '#ffd23f', '#8dff6a']) fx.debris(c.x, c.y, 14, col, 900);
      for (let i = 0; i < 20; i++) fx.add({ type: 'puff', x: c.x + rand(-120, 120), y: rand(-180, -10), vx: rand(-260, 260), vy: rand(-180, 30), drag: 2, life: rand(0.6, 1.1), max: 1.1, size: rand(20, 36), color: pick(['#e8dcc8', '#d6c8b0', '#ffffff']), alpha: 0.9 });
      this.slam({ freeze: 0.4 });
      sfx.shotgun();
    }
    if (t >= BUTT) {
      // todos caen amontonados; el rival arriba y JD sentado encima de él
      const k = prog(t, BUTT, BUTT + FALL);
      const air = Math.sin(k * Math.PI);
      this.folk.forEach((f, i) => {
        const m = FOLK[i];
        f.hidden = false;
        f.anim = 'koDown';
        f.expr = 'ko';
        f.x = lerp(this.mid, this.pileX + m.pile, k) + (k >= 1 ? (m.rot > 0 ? 55 : -55) : 0);
        f.facing = m.rot > 0 ? 1 : -1;
        f.y = lerp(-90, m.py, k) - air * (190 + i * 40);
        f.rot = (1 - k) * m.rot * 4;
      });
      this.mode = 'ko';
      l.x = lerp(this.mid, this.pileX + dir * 55, k);
      this.fate.dy = -66 - air * 150;
      w.x = lerp(this.mid, this.pileX, k);
      w.y = lerp(-120, -100, k) - air * 230;
      if (t < this.winAt) this.hold(k < 0.5 ? 'headbutt' : 'sit', { form: this.armor });
    }
    if (this.cue('thud', BUTT + FALL)) {
      sfx.land();
      this.match.camera.shake(18);
      fx.dust(this.pileX, 0, 20);
    }
    this.each('moan', BUTT + FALL + 0.15, this.winAt - 0.2, 0.3, (i) => fx.text(this.pileX + (i % 2 ? 90 : -80), -60, i % 2 ? tr('remate.villageBrawl.ayPuntos') : tr('remate.villageBrawl.uf'), '#ffffff', 24, 0.5));
  }

  onWin() {
    // se quita el yelmo y pide otra
    this.release();
    this.hold('sit');
    this.w.expression = () => 'win';
    sfx.win();
    this.fx.flash('#8dff6a', 0.35);
  }

  // ------------------------------------------------------------ la plaza
  drawBackdrop(ctx, view) {
    const t = this.t;
    ctx.fillStyle = '#151a3a';
    ctx.fillRect(0, 0, view.w, view.h);
    this.layer(ctx, view, 0.35, () => {
      // casas del pueblo y la torre de la iglesia
      for (let i = -7; i <= 7; i++) {
        const h = 110 + ((i * i * 29 + 31) % 70);
        ctx.fillStyle = i % 2 ? '#c9b79a' : '#b9a285';
        ctx.fillRect(i * 130 - 62, -h, 122, h);
        poly(ctx, '#7a3b2a', [[i * 130 - 70, -h], [i * 130, -h - 34], [i * 130 + 68, -h]], 3);
        ctx.fillStyle = '#ffd98a';
        ctx.fillRect(i * 130 - 34, -h + 26, 22, 28);
        ctx.fillRect(i * 130 + 14, -h + 26, 22, 28);
      }
      rect(ctx, '#a8977c', -230, -300, 74, 300, 2, 3);
      poly(ctx, '#5b2f22', [[-240, -300], [-193, -368], [-146, -300]], 3);
      circle(ctx, '#fdfbf7', -193, -260, 18, 3);
      ctx.fillStyle = 'rgba(15,10,40,0.35)';
      ctx.fillRect(-1200, -420, 2400, 420);
    });
    this.layer(ctx, view, 1, () => {
      ctx.fillStyle = '#7d6a58';
      ctx.fillRect(-1500, 0, 3000, 400);
      ctx.fillStyle = '#6a5848';
      for (let y = 14; y < 400; y += 28) {
        for (let x = -1500 + (y % 56); x < 1500; x += 90) ctx.fillRect(x, y, 74, 4);
      }
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(-1500, 0, 3000, 4);
    });
    // banderines y bombillas de lado a lado
    this.layer(ctx, view, 0.7, () => {
      for (const [y0, sag, off] of [[-300, 46, 0], [-250, 34, 160]]) {
        for (let i = -26; i <= 26; i++) {
          const x = i * 36 + off % 36;
          const u = (((x + off) % 320) + 320) % 320;
          const y = y0 + Math.sin((u / 320) * Math.PI) * sag;
          if (off) circle(ctx, Math.floor(t * 4 + i) % 3 ? '#ffe9a8' : '#ffb347', x, y, 5, 1.5);
          else poly(ctx, COLORS[(i + 30) % COLORS.length], [[x - 13, y], [x + 13, y], [x + Math.sin(t * 4 + i) * 4, y + 24]], 2);
        }
      }
    });
  }

  // ------------------------------------------------------------ en el mundo
  drawBack(ctx) {
    const t = this.t;
    const m = this.mid;
    // tablado de la orquesta
    rect(ctx, '#5b3a22', m - 385, -22, 190, 22, 3, 3);
    // churrería, mientras no se la trague la nube
    if (t < STALL + 0.05) {
      const k = prog(t, STALL - 0.35, STALL);
      ctx.save();
      ctx.translate(lerp(m + 330, this.cloud().x, k * k), -Math.sin(k * Math.PI) * 80);
      ctx.rotate(-k * 3);
      ctx.scale(1 - k * 0.7, 1 - k * 0.7);
      stall(ctx);
      ctx.restore();
    }
    // toldo
    if (t < AWNING + 0.05) {
      const k = prog(t, AWNING - 0.35, AWNING);
      ctx.save();
      ctx.translate(lerp(m + 90, this.cloud().x, k * k), lerp(-232, -90, k * k));
      ctx.rotate(k * 4);
      ctx.scale(1 - k * 0.7, 1 - k * 0.7);
      awning(ctx);
      ctx.restore();
    }
  }

  drawFront(ctx) {
    const { t, w } = this;
    // instrumentos de los músicos mientras tocan
    if (t < CLOUD + 0.4) {
      this.folk.forEach((f, i) => {
        if (f.hidden || !FOLK[i].item || t >= (i ? BAND + 0.15 : BAND) - 0.35) return;
        instrument(ctx, FOLK[i].item, f.x + f.facing * 30, f.y - 44, f.facing, t);
      });
    }
    if (t >= CLOUD && t < BUTT) this.drawCloud(ctx);
    // JD, siempre por encima del montón
    if (this.hideWinner && t >= BUTT) drawFighter(ctx, w);
  }

  drawCloud(ctx) {
    const { t, w, l } = this;
    const c = this.cloud();
    const wild = c.r / 82;
    // brazos y piernas que asoman
    for (let i = 0; i < 6; i++) {
      const a = t * (5 + (i % 3)) * (i % 2 ? 1 : -1) + i * 1.9;
      const x0 = c.x + Math.cos(a) * c.r * 0.7;
      const y0 = c.y + Math.sin(a) * c.r * 0.5;
      const x = c.x + Math.cos(a) * c.r * 1.38;
      const y = Math.min(-12, c.y + Math.sin(a) * c.r * 1.05);
      const who = [w.cfg, l.cfg, ...this.folk.map((f) => f.cfg)][i % (t >= BAND ? 5 : 2)].body;
      ctx.lineCap = 'round';
      for (const [width, color] of [[17, OUTLINE], [11, i % 3 ? who.skin : who.shorts]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      if (i % 3) circle(ctx, who.gloves || who.skin, x, y, 11, 3);
      else oval(ctx, who.shoes, x, y, 15, 10, a, 3);
    }
    // la nube: bolas que hierven, todas contorneadas y rellenas por encima
    const balls = Array.from({ length: 11 }, (_, i) => {
      const a = (i / 11) * Math.PI * 2 + t * 2.4;
      return [c.x + Math.cos(a) * c.r * 0.72, Math.min(-c.r * 0.34, c.y + Math.sin(a) * c.r * 0.5), c.r * (0.36 + Math.sin(t * 13 + i * 2.3) * 0.07)];
    });
    balls.push([c.x, Math.min(-c.r * 0.55, c.y), c.r * 0.78]);
    for (const [x, y, r] of balls) circle(ctx, '#e8dcc8', x, y, r + 2, 5);
    ctx.fillStyle = '#e8dcc8';
    for (const [x, y, r] of balls) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(120,96,70,0.5)';
    ctx.lineWidth = 5;
    for (let i = 0; i < 4; i++) {
      const a = t * 7 + i * 1.7;
      ctx.beginPath();
      ctx.arc(c.x + Math.cos(a) * c.r * 0.3, c.y + Math.sin(a * 1.3) * c.r * 0.25, c.r * 0.3, a, a + 2.2);
      ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const a = -t * 6 + i * 1.57;
      star(ctx, c.x + Math.cos(a) * c.r * 1.15, c.y + Math.sin(a) * c.r * 0.8, 13 * wild, 5 * wild, 5, '#ffd23f', a * 2, 2.5);
    }
    // cabezas que asoman pidiendo auxilio
    const heads = [l.cfg, ...(t >= BAND + 0.15 ? [this.folk[0].cfg, this.folk[1].cfg] : []), ...(t >= STALL + 0.1 ? [this.folk[2].cfg] : [])];
    const turn = Math.floor((t - CLOUD) / 0.42);
    const k = Math.sin((((t - CLOUD) / 0.42) % 1) * Math.PI);
    if (t > CLOUD + 0.35 && t < ARMOR) {
      const a = -Math.PI / 2 + ((turn % 3) - 1) * 0.9;
      const x = c.x + Math.cos(a) * c.r * (0.75 + k * 0.45);
      const y = c.y + Math.sin(a) * c.r * (0.75 + k * 0.45);
      face(ctx, heads[turn % heads.length], x, y, 30, 'hurt', t, turn % 2 ? 1 : -1);
      if (k > 0.5 && turn % 2 === 0) text(ctx, tr('remate.villageBrawl.socorro'), x, y - 52, 26, '#ffffff');
    }
    // y arriba, el yelmo
    if (t >= ARMOR) {
      const up = backOut(prog(t, ARMOR, ARMOR + 0.3));
      const dip = ramp(t, BUTT - 0.18, BUTT);
      face(ctx, this.armor, c.x + this.dir * dip * 30, c.y - c.r * (0.4 + up * 0.9) + dip * c.r * 0.9, 46, 'attack', t, this.dir);
    }
  }

  // ------------------------------------------------------------ rótulos
  /** Presentación: el cartel de las fiestas pegado en la pared. */
  drawIntro(ctx, view) {
    const t = this.t;
    if (t < 0.85 || t > 2.25) return;
    const k = backOut(prog(t, 0.85, 1.2)) * (1 - ramp(t, 2.0, 2.25));
    const H = view.h * 0.84;
    const W = Math.min(H * 0.8, view.w * 0.7);
    ctx.save();
    ctx.translate(view.w / 2, view.h / 2);
    ctx.scale(Math.max(0.01, k), Math.max(0.01, k));
    ctx.rotate(0.03);
    rect(ctx, '#ffd23f', -W / 2, -H / 2, W, H, 4, 5);
    for (const s of [-1, 1]) rect(ctx, 'rgba(255,255,255,0.6)', s * W * 0.42 - 26, -H / 2 - 9, 52, 20, 2, 0);
    label(ctx, tr('remate.villageBrawl.grandes'),0, -H * 0.4, 28, '#9c1428');
    text(ctx, tr('remate.villageBrawl.fiestasDelPueblo'),0, -H * 0.29, 52, '#ff4f8b', 0, W - 40);
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * (W / 10);
      poly(ctx, COLORS[i % COLORS.length], [[x - 14, -H * 0.2], [x + 14, -H * 0.2], [x, -H * 0.2 + 22]], 2);
    }
    face(ctx, this.w.cfg, 0, H * 0.04, Math.min(64, W * 0.17), 'attack', t, this.dir);
    text(ctx, pj(this.w.cfg, 'finisher.name').toUpperCase(), 0, H * 0.29, 40, '#ffffff', -0.03, W - 40);
    label(ctx, tr('remate.villageBrawl.verbena'),0, H * 0.4, 24, '#14161c', { maxW: W - 50 });
    ctx.restore();
  }

  /** La frase de JD, en un bocadillo que le sale de la boca. */
  drawTitle(ctx, view, pop) {
    const W = Math.min(430, view.w * 0.46);
    const x = view.w * (0.5 - this.dir * 0.22);
    const y = view.h * 0.27;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pop, pop);
    ctx.rotate(Math.sin(this.t * 9) * 0.02);
    const d = this.dir;
    shape(ctx, '#ffffff', () => {
      ctx.moveTo(d * W * 0.3, 40);
      ctx.lineTo(d * W * 0.72, 96);
      ctx.lineTo(d * W * 0.44, 18);
      ctx.closePath();
    }, 5);
    oval(ctx, '#ffffff', 0, 0, W / 2, 62, 0, 5);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(d * W * 0.3, 36);
    ctx.lineTo(d * W * 0.62, 78);
    ctx.lineTo(d * W * 0.42, 20);
    ctx.fill();
    text(ctx, tr('remate.villageBrawl.quienMas'), 0, 4, 64, '#8b5cf6', -0.03, W - 56);
    ctx.restore();
  }
}

/** Puesto de churros, con el origen en su base. */
function stall(ctx) {
  rect(ctx, '#fdfbf7', -62, -70, 124, 70, 4, 4);
  for (let i = 0; i < 5; i++) rect(ctx, i % 2 ? '#ffffff' : '#d7332c', -70 + i * 28, -128, 28, 30, [0, 0, 12, 12], 3);
  rect(ctx, '#8a5a32', -60, -100, 6, 34, 1, 2);
  rect(ctx, '#8a5a32', 54, -100, 6, 34, 1, 2);
  rect(ctx, '#d7332c', -50, -56, 100, 26, 4, 3);
  label(ctx, tr('remate.villageBrawl.churros'), 0, -42, 20, '#ffffff', { maxW: 90 });
  for (let i = 0; i < 5; i++) rect(ctx, '#d99a3a', -40 + i * 17, -86, 9, 18, 4, 2);
}

/** Toldo suelto, centrado en el origen. */
function awning(ctx) {
  for (let i = 0; i < 7; i++) rect(ctx, i % 2 ? '#ffffff' : '#2a8fd0', -105 + i * 30, -16, 30, 30, [0, 0, 14, 14], 3);
  rect(ctx, '#8a5a32', -112, -24, 224, 10, 4, 3);
}

/** Trompeta o bombo de la orquesta. */
function instrument(ctx, kind, x, y, f, t) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 11) * 3);
  ctx.scale(f, 1);
  if (kind === 'trumpet') {
    rect(ctx, '#ffd23f', -14, -5, 32, 8, 3, 2.5);
    poly(ctx, '#ffd23f', [[16, -4], [34, -14], [34, 12], [16, 2]], 2.5);
    for (let i = 0; i < 3; i++) rect(ctx, '#ffd23f', -6 + i * 7, -12, 4, 8, 1, 1.5);
  } else {
    circle(ctx, '#d7332c', 6, 10, 28, 3);
    circle(ctx, '#fdfbf7', 6, 10, 20, 2.5);
  }
  const k = (t * 1.4) % 1;
  ctx.globalAlpha = 1 - k;
  oval(ctx, '#ffffff', 26 + k * 16, -22 - k * 40, 6, 4.5, -0.4, 2);
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(30 + k * 16, -42 - k * 40, 3, 20);
  ctx.restore();
}

export default scene(VillageBrawl);
