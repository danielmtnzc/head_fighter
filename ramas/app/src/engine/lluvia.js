// Lluvia de jamones (Locura del día, solo local): cada pocos segundos cae un jamón o un botijo.
// Quien lo toque primero se lo queda: el jamón cura y el botijo llena la energía. El azar sale de
// world.rng, como todo lo que cambia la partida.
import { STAGE } from '../config.js';
import { tr } from '../i18n/index.js';

const EVERY = [3.2, 5.5]; // segundos entre caídas
const HEAL = 0.12; // fracción de la vida máxima que cura el jamón

class Treat {
  constructor(world) {
    this.kind = world.rng.range(0, 1) < 0.6 ? 'jamon' : 'botijo';
    this.x = world.rng.range(STAGE.left + 80, STAGE.right - 80);
    this.y = -620;
    this.vy = 0;
    this.vx = 0;
    this.t = 0;
    this.dead = false;
    this.owner = null;
    this.dangerous = false;
    this.landed = 0;
  }

  update(dt, world) {
    this.t += dt;
    if (this.y < 0) {
      this.vy += 1400 * dt;
      this.y = Math.min(0, this.y + this.vy * dt);
    } else if ((this.landed += dt) > 6) this.dead = true; // si nadie lo coge, desaparece
    if (world.phase !== 'fight') return;
    for (const f of world.fighters) {
      if (f.state === 'ko' || Math.abs(f.x - this.x) > 48 || this.y < f.y - 170 || this.y > f.y + 10) continue;
      if (this.kind === 'jamon') f.hp = Math.min(f.maxHp, f.hp + Math.round(f.maxHp * HEAL));
      else f.energy = 100;
      world.fx.text(this.x, this.y - 70, this.kind === 'jamon' ? tr('remate.especial.jamon') : tr('remate.especial.botijo'), this.kind === 'jamon' ? '#ff7a6b' : '#7df9ff', 34, 0.9);
      this.dead = true;
      return;
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y - 22);
    ctx.rotate(this.y < 0 ? Math.sin(this.t * 6) * 0.4 : 0);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#1a1026';
    if (this.kind === 'jamon') {
      // pata de jamón: maza granate con la grasa y el hueso
      ctx.fillStyle = '#8e1230';
      ctx.beginPath();
      ctx.ellipse(-6, 0, 30, 18, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f5d0c5';
      ctx.beginPath();
      ctx.ellipse(-12, -4, 14, 8, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f4f1de';
      ctx.beginPath();
      ctx.roundRect(18, -18, 22, 9, 4);
      ctx.fill();
      ctx.stroke();
    } else {
      // botijo de barro con pitorro
      ctx.fillStyle = '#d9824a';
      ctx.beginPath();
      ctx.arc(0, 2, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(14, -12);
      ctx.lineTo(28, -26);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-4, -24, 8, Math.PI, 0);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** Lleva la cuenta de las caídas. Lo crea Match con `mods.items`. */
export class TreatRain {
  constructor(world) {
    this.next = world.rng.range(...EVERY);
  }
  update(dt, world) {
    if (world.phase !== 'fight') return;
    this.next -= dt;
    if (this.next > 0) return;
    this.next = world.rng.range(...EVERY);
    if (world.entities.filter((e) => e instanceof Treat).length < 2) world.spawn(new Treat(world));
  }
}
