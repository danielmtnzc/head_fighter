// ENTRADA DE ARI: «La ambulancia». Una ambulancia conducida por un bichito entra derrapando con
// la sirena puesta; se abre la puerta, caen bichitos amontonados y ella sale de un salto con la
// bata. Grita «¡FIIIRMES!», se cuadran de golpe, la ambulancia sale marcha atrás y ellos desfilan
// fuera. Rótulo: un informe de urgencias en su carpeta, con el sello «APTA PARA EL COMBATE».
import { Entrance, OUTLINE, lerp, prog, ramp, backOut, variant, write, badges, rect, circle, tone, noise, sfx } from './base.js';
import { drawBicho } from '../characters/bichos.js';
import { SpeechBubble } from '../combat/specials/bubble.js';
import { tr, pj } from '../i18n/index.js';

const DRIVE = [0, 0.52];
const OPEN = 0.6;
const TUMBLE = [0.62, 0.9];
const JUMP = [0.84, 1.12];
const SHOUT = 1.18;
const LINE = [1.2, 1.38];
const LEAVE = [1.62, 2.08];
const MARCH = 1.9;
const STAMP = 1.6;
const PARK = 215; // distancia a la que aparca, hacia fuera

class Ambulance extends Entrance {
  static fonts = ['stencil', 'oswald'];

  begin() {
    this.p.hidden = true;
    this.coat = variant(this.cfg, { body: { shirt: '#f6f8fb', detail: 'labcoat', detailColor: '#2bb3a3' } });
    this.ax = this.home - this.dir * 720;
    this.tilt = 0;
    // sirena: dos tonos alternos
    for (let i = 0; i < 6; i++) tone({ type: 'square', f: i % 2 ? 660 : 880, dur: 0.16, vol: 0.07, delay: i * 0.17 });
  }

  camera(t) {
    return t < JUMP[1] ? { x: this.home - this.dir * 70, zoom: 1.08, speed: 6 } : this.focus(1.25, -6, 75);
  }

  act(t, dt) {
    const { p, fx, home, dir } = this;
    const park = home - dir * PARK;
    if (t < DRIVE[1]) {
      this.ax = lerp(home - dir * 720, park, 1 - (1 - prog(t, DRIVE[0], DRIVE[1])) ** 2);
      if (Math.random() < 0.6) fx.dust(this.ax - dir * 110, 0, 1, -dir);
    }
    if (this.cue('brake', DRIVE[1] - 0.16)) {
      tone({ type: 'sawtooth', f: 1800, f2: 1100, dur: 0.3, vol: 0.06 });
      noise({ dur: 0.3, vol: 0.25, freq: 3200, type: 'highpass' });
    }
    this.tilt = t < DRIVE[1] ? ramp(t, DRIVE[1] - 0.16, DRIVE[1]) * 0.06 : Math.sin((t - DRIVE[1]) * 22) * 0.05 * Math.exp(-(t - DRIVE[1]) * 7);
    if (this.cue('stop', DRIVE[1])) {
      fx.dust(park + dir * 90, 0, 10, dir);
      this.intro.cam.shake(10);
    }
    if (this.cue('open', OPEN)) noise({ dur: 0.1, vol: 0.35, freq: 700 });
    [0, 1, 2].forEach((i) => {
      if (this.cue(`thud${i}`, TUMBLE[0] + 0.16 + i * 0.06)) {
        fx.dust(this.pile(i), 0, 5);
        tone({ type: 'sine', f: 420 - i * 60, f2: 180, dur: 0.12, vol: 0.14 });
      }
    });
    if (this.cue('out', JUMP[0])) {
      p.hidden = false;
      p.onGround = false;
      p.set('jumpUp', { form: this.coat, expr: 'attack' });
      tone({ type: 'square', f: 320, f2: 640, dur: 0.14, vol: 0.07 });
    }
    if (t >= JUMP[0] && t < JUMP[1]) {
      const k = prog(t, JUMP[0], JUMP[1]);
      p.x = lerp(park + dir * 20, home, k);
      p.y = -40 * (1 - k) - Math.sin(k * Math.PI) * 130;
      if (k > 0.5) p.set('jumpDown', { form: this.coat, expr: 'attack' });
    }
    if (this.cue('land', JUMP[1])) {
      p.x = home;
      p.y = 0;
      p.onGround = true;
      p.set('idle', { form: this.coat, expr: 'attack' });
      fx.dust(home, 0, 12);
      this.intro.cam.shake(12);
      noise({ dur: 0.14, vol: 0.35, freq: 320 });
    }
    if (this.cue('shout', SHOUT)) {
      p.set('callGo', { form: this.coat, expr: 'attack' });
      sfx.whistle();
      this.bubble = new SpeechBubble(p, tr('entrada.ambulance.fiiirmes'), 0.72);
      this.intro.cam.shake(14);
    }
    if (this.cue('snap', LINE[1])) noise({ dur: 0.07, vol: 0.45, freq: 900 });
    if (this.cue('stamp', STAMP + 0.12)) noise({ dur: 0.15, vol: 0.45, freq: 500 });
    if (this.cue('salute', 1.78)) p.set('salute', { form: this.coat, expr: 'win' });
    if (this.cue('reverse', LEAVE[0])) for (let i = 0; i < 3; i++) tone({ type: 'square', f: 1040, dur: 0.07, vol: 0.06, delay: i * 0.14 });
    if (t >= LEAVE[0]) this.ax = park - dir * prog(t, LEAVE[0], LEAVE[1]) ** 2 * 680;
    this.each('step', MARCH + 0.05, 2.3, 0.13, () => noise({ dur: 0.04, vol: 0.18, freq: 330 }));
    if (this.cue('rest', 2.18)) {
      fx.flash('#fff', 0.3);
      p.rest();
    }
    if (this.bubble && !this.bubble.dead) this.bubble.update(dt);
  }

  /** Donde cae cada bichito al salir. */
  pile(i) {
    return this.home - this.dir * (PARK - 60 - i * 38);
  }

  drawBack(ctx) {
    const t = this.t;
    // marcas del frenazo
    if (t > DRIVE[1] - 0.18) {
      const park = this.home - this.dir * PARK;
      ctx.fillStyle = `rgba(15,6,24,${0.5 * (1 - prog(t, 1.9, 2.3))})`;
      for (const off of [-72, 72]) ctx.fillRect(Math.min(park + off - this.dir * 80, park + off), 1, 80, 5);
    }
    // la ambulancia va detrás de ella, para que se la vea saltar de la puerta
    if (t < LEAVE[1]) this.drawVan(ctx);
  }

  drawFront(ctx) {
    const { t, dir } = this;
    // los bichitos: caen en montón, se cuadran delante de ella y desfilan fuera
    if (t >= TUMBLE[0]) {
      for (let i = 0; i < 3; i++) {
        const k = prog(t, TUMBLE[0] + i * 0.06, TUMBLE[0] + 0.18 + i * 0.06);
        if (k <= 0) continue;
        const spot = this.home + dir * (88 + i * 74);
        const door = this.home - dir * (PARK - 10);
        let x = lerp(door, this.pile(i), k);
        let y = -50 * (1 - k) - Math.sin(k * Math.PI) * 40;
        let rot = dir * (k < 1 ? k * 5 : [1.5, -1.7, 1.35][i]);
        let step = null;
        let arm = 'down';
        let facing = dir;
        if (t >= SHOUT) {
          // de un salto, a su sitio en la fila
          const g = prog(t, LINE[0], LINE[1]);
          x = lerp(this.pile(i), spot, g);
          y = -Math.sin(g * Math.PI) * (110 + i * 14);
          rot *= 1 - g;
          facing = g < 1 ? dir : -dir;
          if (g >= 1) arm = 'salute';
        }
        if (t >= MARCH) {
          x = spot + dir * prog(t, MARCH + i * 0.04, 2.42) * 560;
          facing = dir;
          step = t * 22 + i;
          arm = 'down';
        }
        ctx.save();
        ctx.globalAlpha = 1 - ramp(t, 2.24, 2.42);
        drawBicho(ctx, { x, y, facing, rot, step, arm, expr: t < LINE[1] || (t >= SHOUT && t < SHOUT + 0.4) ? 'attack' : 'idle' });
        ctx.restore();
      }
    }
    if (this.bubble && !this.bubble.dead) this.bubble.draw(ctx);
  }

  drawVan(ctx) {
    const { t, dir } = this;
    if (Math.abs(this.ax - this.home) > 900) return;
    const moving = t < DRIVE[1] || t > LEAVE[0];
    const blink = Math.floor(t * 9) % 2;
    ctx.save();
    ctx.translate(this.ax, -24 + Math.sin(t * 40) * (moving ? 1.6 : 0.3));
    ctx.rotate(this.tilt * dir);
    ctx.scale(dir, 1); // el morro hacia donde llega
    // caja y cabina
    rect(ctx, '#fdfbf7', -128, -142, 168, 136, [14, 8, 6, 6], 4);
    ctx.beginPath();
    ctx.moveTo(40, -112);
    ctx.lineTo(84, -112);
    ctx.quadraticCurveTo(108, -86, 126, -62);
    ctx.quadraticCurveTo(136, -52, 134, -6);
    ctx.lineTo(40, -6);
    ctx.closePath();
    ctx.fillStyle = '#fdfbf7';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    // franja roja y amarilla
    ctx.fillStyle = '#e63946';
    ctx.fillRect(-126, -46, 258, 14);
    ctx.fillStyle = '#ffd93b';
    ctx.fillRect(-126, -32, 258, 6);
    // ventanilla con el bichito conductor
    const win = () => {
      ctx.beginPath();
      ctx.moveTo(50, -102);
      ctx.lineTo(82, -102);
      ctx.lineTo(112, -62);
      ctx.lineTo(50, -62);
      ctx.closePath();
    };
    win();
    ctx.fillStyle = '#9fd8ef';
    ctx.fill();
    ctx.save();
    win();
    ctx.clip();
    drawBicho(ctx, { x: 70, y: -36 - (moving ? Math.abs(Math.sin(t * 20)) * 4 : 0), s: 0.85, arm: 'front', expr: 'attack' });
    ctx.restore();
    win();
    ctx.lineWidth = 3;
    ctx.stroke();
    // puerta lateral: cruz en la hoja, que se desliza al abrir
    const open = ramp(t, OPEN - 0.04, OPEN + 0.1) * (1 - ramp(t, LEAVE[0] - 0.12, LEAVE[0]));
    rect(ctx, '#1d2740', -70, -122, 76, 112, 5, 3);
    ctx.save();
    ctx.translate(-open * 56, 0);
    rect(ctx, '#eef1f4', -70, -122, 76 - open * 18, 112, 5, 3);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(-40, -108, 16, 46);
    ctx.fillRect(-55, -93, 46, 16);
    ctx.restore();
    // luces
    for (const [x, c] of [[-104, blink ? '#ff3b3b' : '#7a1c1c'], [10, blink ? '#1c3f7a' : '#3b8bff']]) {
      rect(ctx, c, x, -160, 28, 18, [9, 9, 2, 2], 3);
      if ((x < 0) === !!blink) {
        ctx.fillStyle = x < 0 ? 'rgba(255,59,59,0.25)' : 'rgba(59,139,255,0.25)';
        ctx.beginPath();
        ctx.arc(x + 14, -152, 34, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    circle(ctx, '#fff3a8', 128, -36, 7, 2.5);
    rect(ctx, '#8d939e', 108, -12, 34, 10, 3, 2.5);
    for (const wx of [-82, 82]) {
      circle(ctx, '#1a1026', wx, 0, 24, 3);
      circle(ctx, '#d6d9de', wx, 0, 11, 2);
      ctx.strokeStyle = '#8d939e';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const a = moving ? t * 28 : 0.5;
      ctx.moveTo(wx + Math.cos(a) * 9, Math.sin(a) * 9);
      ctx.lineTo(wx - Math.cos(a) * 9, -Math.sin(a) * 9);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawCard(ctx, view) {
    const c = this.card(1.24, 0.24);
    if (!c.on) return;
    const { x, w } = this.zone(view);
    const pw = Math.min(w - 20, 360);
    const ph = 150;
    const y = view.h * 0.25;
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(x, y);
    ctx.rotate(this.dir * -0.03);
    ctx.scale(c.pop, c.pop);
    // carpeta con su pinza
    rect(ctx, '#8a5a32', -pw / 2 - 12, -ph / 2 - 12, pw + 24, ph + 24, 12, 4);
    rect(ctx, '#fdfbf7', -pw / 2, -ph / 2, pw, ph, 4, 3);
    rect(ctx, '#c8ccd4', -34, -ph / 2 - 22, 68, 22, 6, 3);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(-pw / 2 + 2, -ph / 2 + 8, pw - 4, 24);
    write(ctx, tr('entrada.ambulance.informe'),0, -ph / 2 + 21, { font: 'oswald', size: 17, color: '#fff', spacing: 2, maxW: pw - 30 });
    write(ctx, this.cfg.name.toUpperCase(), 0, -12, { font: 'stencil', size: 54, color: '#14231a', maxW: pw - 40, spacing: 6 });
    write(ctx, pj(this.cfg, 'tagline') || '', 0, 28, { font: 'oswald', size: 18, color: '#46542a', maxW: pw - 34 });
    badges(ctx, this.cfg, 0, 55, { font: 'oswald', size: 14, align: 'center', short: true, padX: 10, h: 22, color: () => OUTLINE });
    if (this.t >= STAMP) {
      // sello que cae sobre el informe
      const k = prog(this.t, STAMP, STAMP + 0.14);
      const s = backOut(k) * (1 + (1 - k) * 1.6);
      ctx.globalAlpha = c.alpha * Math.min(1, k * 2);
      ctx.translate(14, ph / 2 + 22);
      ctx.rotate(-0.09);
      ctx.scale(s, s);
      rect(ctx, 'rgba(255,247,214,0.96)', -130, -21, 260, 42, 6, 0);
      ctx.strokeStyle = '#c1121f';
      ctx.lineWidth = 4;
      ctx.strokeRect(-124, -16, 248, 32);
      write(ctx, tr('entrada.ambulance.apta'),0, 1, { font: 'stencil', size: 19, color: '#c1121f', maxW: 236 });
    }
    ctx.restore();
  }
}

export default Ambulance;
