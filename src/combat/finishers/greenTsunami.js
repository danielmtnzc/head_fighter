// REMATE DE MINIMOCHO: «El tsunami verde». Avance informativo del tiempo: ÚLTIMA HORA, mapa
// con una borrasca verde que crece justo encima de MiniMocho. Se le revuelve la tripa, se
// hincha, suelta un chorro descomunal que se vuelve ola y arrastra al rival fuera de plano.
// Al bajar el agua, vuelve deslizándose panza arriba hasta el charco con un pez en la cara.
import { Scene, scene, OUTLINE, FONT, lerp, rand, prog, ramp, backOut, text, label, circle, oval, rect, poly, face, sfx } from './scene.js';
import { tr, pj } from '../../i18n/index.js';

const SICK = 2.4;
const SPEW = 3.7;
const WAVE = 4.4;
const AWAY = 5.9; // ya está fuera de plano
const DOWN = 6.1; // baja el agua
const BACK = 6.35; // vuelve deslizándose
const GREEN = '#9bc53d';
const TICKER = tr('remate.greenTsunami.ticker');

class GreenTsunami extends Scene {
  static timing = { hitAt: 5.0, winAt: 7.3 };
  static bars = false;

  camera(t) {
    if (t >= SICK - 0.2 && t < SPEW) return { x: this.w.x, zoom: 1.75 };
    if (t >= SPEW && t < this.winAt) return { x: this.mid + this.dir * 40, zoom: 1.05 };
    if (t >= this.winAt) return { x: this.mid, zoom: 1.15 };
    return null;
  }

  act(t) {
    const { w, l, fx, dir } = this;
    if (this.cue('news', 0.9)) sfx.go();
    const sp = w.cfg.special.params;
    if (t >= SICK && t < SPEW) {
      const form = { ...w.cfg, head: { ...w.cfg.head, size: (w.cfg.head.size || 1) * (1 + ramp(t, SICK, SPEW) * 0.45), art: { ...w.cfg.head.art, skin: sp.sickSkin } } };
      this.hold('sickWind', { form });
      w.x = this.to.w + Math.sin(t * 55) * 5 * prog(t, SICK, SPEW);
    }
    this.each('gurgle', SICK, SPEW - 0.3, 0.4, (i) => {
      sfx.splash();
      fx.text(w.x + (i % 2 ? 95 : -95), -105 - i * 6, i % 2 ? tr('remate.greenTsunami.glub') : tr('remate.greenTsunami.brrr'), GREEN, 36);
    });
    if (t >= SPEW && t < DOWN) {
      w.x = this.to.w;
      this.hold('sickGo');
      const force = 1 - ramp(t, DOWN - 0.6, DOWN);
      for (let i = 0; i < 9 * force; i++) {
        fx.add({
          type: 'drop', x: w.x + dir * 22, y: -55 + rand(-14, 14), vx: dir * rand(420, 900), vy: rand(-290, 40),
          life: rand(0.35, 0.55), max: 0.55, size: rand(7, 17), color: i % 3 ? GREEN : '#d6e86a', grav: 700,
        });
      }
    }
    if (this.cue('spew', SPEW)) {
      sfx.splash();
      sfx.boom();
      this.match.camera.shake(14);
    }
    this.each('slosh', SPEW + 0.3, DOWN, 0.35, () => {
      sfx.splash();
      this.match.camera.shake(8);
    });
    if (this.cue('wave', this.hitAt)) {
      fx.impact(l.x, -80, 3, GREEN);
      for (const c of [GREEN, '#d6e86a', '#6f8f22']) fx.debris(l.x, -60, 12, c, 800);
      this.slam({ freeze: 0.2, flash: '#d6e86a', flashA: 0.6 });
      sfx.splash();
    }
    // se lo lleva la corriente fuera de plano
    if (t >= this.hitAt && t < BACK) {
      const k = ramp(t, this.hitAt, AWAY);
      this.mode = 'air';
      this.fate.dx = dir * 760 * k;
      this.fate.dy = -Math.max(0, this.level() - 55) * 0.85 + Math.sin(t * 8) * 8;
      this.fate.rot = (t - this.hitAt) * 5 * dir;
      this.fate.tint = 'rgba(120,175,30,0.5)';
      this.fate.alpha = t < AWAY ? 1 : 0;
    }
    if (this.cue('help', this.hitAt + 0.3)) fx.text(this.mid + dir * 120, -240, tr('remate.greenTsunami.socorro'), '#ffffff', 40, 1.2);
    // y vuelve deslizándose panza arriba
    if (t >= BACK) {
      const k = 1 - (1 - prog(t, BACK, BACK + 0.6)) ** 3;
      this.mode = 'ko';
      Object.assign(this.fate, { dx: dir * 600 * (1 - k), dy: 0, rot: 0, alpha: 1, tint: 'rgba(120,175,30,0.25)' });
      if (k < 1 && Math.random() < 0.5) fx.add({ type: 'drop', x: l.x + this.fate.dx, y: -6, vx: dir * rand(-200, 0), vy: rand(-200, -60), life: 0.4, max: 0.4, size: rand(4, 8), color: GREEN, grav: 700 });
    }
    if (this.cue('splosh', BACK + 0.6)) sfx.splash();
  }

  /** Altura de la inundación en cada momento. */
  level() {
    const t = this.t;
    return 175 * ramp(t, WAVE, this.hitAt + 0.35) * (1 - ramp(t, DOWN - 0.2, DOWN + 0.4));
  }

  // ------------------------------------------------------------ plató del tiempo
  drawBackdrop(ctx, view) {
    const t = this.t;
    ctx.fillStyle = this.cached('wall', view, () => {
      const g = ctx.createLinearGradient(0, 0, 0, view.groundY);
      g.addColorStop(0, '#0c2a5c');
      g.addColorStop(1, '#1d5aa6');
      return g;
    });
    ctx.fillRect(0, 0, view.w, view.h);
    // videowall con el mapa
    this.layer(ctx, view, 0.5, () => {
      const W = 760;
      const H = 330;
      const x0 = -W / 2 - this.dir * 40;
      const y0 = -H - 40;
      rect(ctx, '#0a1830', x0 - 10, y0 - 10, W + 20, H + 20, 10, 4);
      rect(ctx, '#3a8fd6', x0, y0, W, H, 4, 0);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      for (let x = x0 + W / 4; x < x0 + W; x += W / 4) ctx.fillRect(x, y0, 2, H);
      ctx.fillRect(x0, y0 + H / 2, W, 2);
      // la península (más o menos)
      poly(ctx, '#7fc35a', [[x0 + 150, y0 + 70], [x0 + 330, y0 + 40], [x0 + 520, y0 + 60], [x0 + 600, y0 + 120], [x0 + 560, y0 + 230], [x0 + 450, y0 + 290], [x0 + 280, y0 + 300], [x0 + 170, y0 + 250], [x0 + 120, y0 + 150]], 4);
      oval(ctx, '#e3d36a', x0 + 360, y0 + 170, 120, 70, 0.2, 0);
      // iconos del tiempo
      circle(ctx, '#ffd23f', x0 + 250, y0 + 120, 24, 3);
      label(ctx, '24°', x0 + 250, y0 + 165, 26, '#ffffff');
      oval(ctx, '#ffffff', x0 + 500, y0 + 110, 36, 20, 0, 3);
      label(ctx, '19°', x0 + 500, y0 + 150, 26, '#ffffff');
      // la borrasca verde, justo encima de MiniMocho
      const k = ramp(t, SICK - 0.3, SPEW);
      if (k > 0) {
        const cx = x0 + (this.dir > 0 ? 270 : 470);
        const cy = y0 + 200;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-t * 3);
        ctx.lineCap = 'round';
        for (const [lw, c] of [[16, OUTLINE], [10, GREEN]]) {
          ctx.lineWidth = lw;
          ctx.strokeStyle = c;
          ctx.beginPath();
          for (let i = 0; i <= 40; i++) {
            const a = (i / 40) * Math.PI * 4;
            const r = (8 + i * 2.2) * k;
            ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.stroke();
        }
        ctx.restore();
        if (Math.floor(t * 4) % 2) text(ctx, tr('remate.greenTsunami.alerta'), cx, cy - 110 * k, 34, '#ff3d5a');
      }
    });
    this.layer(ctx, view, 1, () => {
      ctx.fillStyle = '#0a1830';
      ctx.fillRect(-1500, 0, 3000, 400);
      ctx.fillStyle = 'rgba(120,180,255,0.15)';
      ctx.fillRect(-1500, 6, 3000, 30);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(-1500, 0, 3000, 4);
    });
  }

  drawBack(ctx) {
    // charco que queda
    const k = ramp(this.t, SPEW + 0.2, DOWN);
    if (k > 0) oval(ctx, '#6f9226', this.to.l, 4, 240 * k, 22 * k);
  }

  drawFront(ctx) {
    const { t, dir, l } = this;
    const h = this.level();
    if (h > 3) {
      const x0 = this.mid - 900;
      for (const [off, c, a] of [[0, GREEN, 0.8], [38, '#6f9226', 0.75]]) {
        if (h <= off) continue;
        const y = (x) => -(h - off) - Math.sin(x * 0.028 * dir - t * 9 + off) * 15;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.moveTo(x0, 200);
        for (let x = x0; x <= x0 + 1800; x += 24) ctx.lineTo(x, y(x));
        ctx.lineTo(x0 + 1800, 200);
        ctx.fillStyle = c;
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = OUTLINE;
        ctx.stroke();
        ctx.restore();
      }
      for (let i = 0; i < 16; i++) {
        const x = this.mid + ((((i * 97 + t * 260 * dir) % 800) + 800) % 800) - 400;
        const y = -((i * 37) % Math.max(1, h - 12)) + Math.sin(t * 6 + i) * 6;
        circle(ctx, ['#e08a2c', '#d6e86a', '#c1452d'][i % 3], x, Math.min(y, -4), 5 + (i % 3) * 3, 2);
      }
    }
    // el pez que le ha quedado en la cara
    if (t >= BACK) {
      const x = l.x + this.fate.dx - l.facing * 62;
      const y = -30 + Math.sin(t * 14) * 3;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(t * 12) * 0.3);
      oval(ctx, '#ff9f45', 0, 0, 22, 12, 0, 3);
      poly(ctx, '#ff9f45', [[18, 0], [34, -12], [34, 12]], 3);
      circle(ctx, '#ffffff', -10, -3, 4, 2);
      ctx.restore();
    }
  }

  drawScreen(ctx, view) {
    const t = this.t;
    // salpicones en la cámara que van chorreando
    const since = t - this.hitAt;
    const a = since >= 0 ? 1 - ramp(t, DOWN, DOWN + 0.8) : 0;
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a * 0.9;
      [[0.1, 0.3, 40], [0.86, 0.34, 54], [0.7, 0.68, 30]].forEach(([px, py, r], i) => {
        const x = view.w * px;
        const y = view.h * py + since * 12;
        const s = ramp(since, i * 0.08, i * 0.08 + 0.15);
        if (!s) return;
        ctx.fillStyle = GREEN;
        ctx.fillRect(x - r * 0.18, y, r * 0.36, since * 22 * s);
        circle(ctx, GREEN, x, y, r * s, 0);
        for (let j = 0; j < 5; j++) circle(ctx, GREEN, x + Math.cos(j * 1.3) * r * 1.35, y + Math.sin(j * 1.3) * r * 1.2, r * 0.22 * s, 0);
        circle(ctx, '#d6e86a', x - r * 0.3, y - r * 0.3, r * 0.25 * s, 0);
      });
      ctx.restore();
    }
    if (t < ACT0) return;
    // rótulo del canal y rodillo de noticias
    rect(ctx, '#ffffff', view.w - 150, 16, 134, 36, 6, 3);
    label(ctx, tr('remate.greenTsunami.elTiempo'),view.w - 83, 35, 24, '#1d5aa6');
    const y = view.h - 44;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, y, view.w, 36);
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(0, y - 3, view.w, 3);
    ctx.save();
    ctx.beginPath();
    ctx.rect(150, y, view.w - 150, 36);
    ctx.clip();
    ctx.font = `22px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = OUTLINE;
    const wd = ctx.measureText(TICKER)?.width || 600;
    const off = ((t - ACT0) * 160) % wd;
    for (let x = 160 - off; x < view.w; x += wd) ctx.fillText(TICKER, x, y + 19);
    ctx.restore();
    ctx.fillStyle = '#d6203f';
    ctx.fillRect(0, y, 150, 36);
    label(ctx, tr('remate.greenTsunami.ultimaHoraRoja'), 75, y + 19, 22, '#ffffff');
  }

  /** Cortinilla de ÚLTIMA HORA. */
  drawIntro(ctx, view) {
    const t = this.t;
    if (t < 0.85 || t > 2.25) return;
    const k = 1 - ramp(t, 0.85, 1.15);
    const out = ramp(t, 2.0, 2.25);
    ctx.save();
    ctx.translate((k - out) * -view.w * 1.2, 0);
    poly(ctx, '#d6203f', [[-40, view.h * 0.22], [view.w + 40, view.h * 0.14], [view.w + 40, view.h * 0.5], [-40, view.h * 0.58]], 6);
    poly(ctx, '#ffffff', [[-40, view.h * 0.6], [view.w + 40, view.h * 0.52], [view.w + 40, view.h * 0.74], [-40, view.h * 0.82]], 6);
    const fx = Math.min(150, view.w * 0.16);
    circle(ctx, '#1d5aa6', fx, view.h * 0.4, 86, 6);
    face(ctx, this.w.cfg, fx, view.h * 0.41, 66, 'hurt', t, 1);
    text(ctx, tr('remate.greenTsunami.ultimaHora'),view.w * 0.58, view.h * 0.34, Math.min(90, view.w * 0.09), '#ffffff', -0.07, view.w * 0.62);
    label(ctx, tr('remate.greenTsunami.uyQueMeViene'), view.w * 0.58, view.h * 0.665, Math.min(44, view.w * 0.045), OUTLINE, { rot: -0.07, maxW: view.w * 0.7 });
    label(ctx, pj(this.w.cfg, 'finisher.name').toUpperCase(), view.w * 0.58, view.h * 0.46, 28, '#ffd23f', { rot: -0.07 });
    ctx.restore();
  }

  /** Aviso meteorológico con franjas de peligro. */
  drawTitle(ctx, view, pop) {
    const W = Math.min(540, view.w * 0.7);
    ctx.save();
    ctx.translate(view.w / 2, view.h * 0.2);
    ctx.scale(pop, pop);
    rect(ctx, '#ffd23f', -W / 2, -64, W, 128, 8, 6);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-W / 2, -64, W, 128);
    ctx.clip();
    ctx.fillStyle = OUTLINE;
    for (let x = -W / 2 - 128; x < W / 2 + 128; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, -64);
      ctx.lineTo(x + 18, -64);
      ctx.lineTo(x + 18 + 128, 64);
      ctx.lineTo(x + 128, 64);
      ctx.fill();
    }
    ctx.restore();
    rect(ctx, '#ffffff', -W / 2 + 14, -50, W - 28, 100, 6, 4);
    poly(ctx, '#ffd23f', [[-W / 2 + 70, -30], [-W / 2 + 104, 30], [-W / 2 + 36, 30]], 4);
    label(ctx, '!', -W / 2 + 70, 10, 34, OUTLINE);
    text(ctx, tr('remate.greenTsunami.queAsco'),40, -6, 66, '#8ac926', -0.03, W - 170);
    label(ctx, tr('remate.greenTsunami.avisoRojo'),40, 36, 20, '#d6203f');
    ctx.restore();
  }
}

const ACT0 = 2.2;

export default scene(GreenTsunami);
