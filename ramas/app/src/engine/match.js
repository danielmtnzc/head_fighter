// Un combate: es el "mundo" que comparten luchadores, proyectiles, efectos y cámara.
// Fases: intro → countdown → fight → ko → over
// Con remates: fight → finishHim → (acierta) finisher → over  |  (falla) ko → over
import { STEP, ROUND_TIME, GRAVITY, rand } from '../config.js';
import { createRng, randomSeed } from '../net/rng.js';
import { Fighter } from '../characters/fighter.js';
import { drawFighter, drawShadow } from '../characters/fighterRenderer.js';
import { integrate, separate } from '../physics/physics.js';
import { tryHit } from '../combat/combat.js';
import { Effects } from './effects.js';
import { Camera } from './camera.js';
import { sfx, panX } from './audio.js';
import { FINISHERS, FINISH_WINDOW, DEFAULT_COMBO, drawPrompt } from '../combat/finishers/index.js';
import { TreatRain } from './lluvia.js';
import { tr, pj } from '../i18n/index.js';

const HIT_WORDS = [tr('combate.golpe.zas'), tr('combate.golpe.pum'), tr('combate.golpe.paf'), tr('combate.golpe.toma'), tr('combate.golpe.crac')];
const noInput = () => ({ x: 0, jump: false, punch: false, kick: false, special: false });
const BUTTONS = ['jump', 'punch', 'kick', 'special'];

export class Match {
  /**
   * @param cfgs        [configP1, configP2]
   * @param controllers [controlP1, controlP2] (objetos con poll(fighter, world))
   * @param stage       escenario
   * @param hooks       { onBanner(text, kind), onDamage(side), onCinematic(), onEnd(result) }
   * @param finishers   permite los remates (partidas de verdad; la demostración de los menús, no)
   * @param silent      modo demostración (sin sonido ni rótulos)
   * @param seed        semilla del azar de la partida (la misma en los dos lados al jugar online)
   */
  constructor({ cfgs, controllers = [], stage, hooks = {}, silent = false, seed = randomSeed(), finishers = false, mods = null }) {
    this.finishers = finishers;
    // reglas locas, solo en local (Locura del día): { gravity, speed, energy, hp }. Sin ellas no cambia
    // nada: online y las pruebas de determinismo nunca las pasan
    this.mods = mods;
    this.combo = null; // { keys, done } mientras se espera el remate
    this.scene = null; // escena de remate en marcha
    this.stage = stage;
    this.hooks = hooks;
    this.silent = silent;
    this.rng = createRng(seed); // todo azar que afecte a la partida sale de aquí
    this.frame = 0; // ticks ejecutados
    this.slow = 0; // fracción de paso acumulada durante la cámara lenta
    this.latch = [noInput(), noInput()]; // mandos que cada luchador aún no ha leído
    this.fighters = cfgs.map((c, i) => new Fighter(c, i));
    this.fighters.forEach((f, i) => {
      f.controller = controllers[i];
      f.intro = true;
    });
    if (mods?.hp) this.fighters.forEach((f) => (f.hp = Math.round(f.maxHp * mods.hp)));
    this.rain = mods?.items ? new TreatRain(this) : null;
    this.entities = [];
    this.fx = new Effects();
    this.camera = new Camera();
    this.phase = 'intro';
    this.phaseT = 0;
    this.time = ROUND_TIME;
    this.hitstop = 0;
    this.timeScale = 1;
    this.acc = 0;
    this.result = null;
    this.count = -1;
    this.view = null;
    this.elapsed = 0;
  }

  // ------------------------------------------------------------ API de mundo
  opponentOf(f) {
    return this.fighters[1 - f.side];
  }
  spawn(e) {
    this.entities.push(e);
  }
  tryHit(att, def, box, spec) {
    return tryHit(this, att, def, box, spec);
  }

  onHit(att, def, spec, x, y) {
    const power = spec.power || 1;
    const color = spec.color || att.cfg.color;
    this.fx.impact(x, y, power, color);
    this.hitstop = Math.max(this.hitstop, spec.hitstop || 0);
    this.camera.shake(spec.shake || 0);
    let word = spec.text === undefined ? (power >= 2 ? HIT_WORDS[Math.floor(rand(HIT_WORDS.length))] : null) : spec.text;
    // la onomatopeya del especial viene de los datos del personaje (en español): se traduce al mostrarla
    if (spec.special && word && word === att.cfg.special?.fx?.text) word = pj(att.cfg, 'special.fx.text');
    if (word && typeof word === 'string') this.fx.text(x, y - 46, word, color, (power >= 3 ? 56 : 42) * Math.min(1, 11 / word.length), spec.special ? 1.3 : 0.75);
    if (power >= 3) this.fx.flash('#fff', 0.3);
    if (!this.silent) sfx.hit(power, panX(x));
    if (!spec.special) att.energy = Math.min(100, att.energy + spec.damage * 0.9);
    def.energy = Math.min(100, def.energy + spec.damage * 0.5);
    this.hooks.onDamage?.(def.side);
    if (def.hp <= 0) this.finish(att.side, 'ko');
  }

  onBlock(att, def, spec, x, y) {
    this.fx.impact(x, y, 1, '#cfe8ff');
    this.hitstop = Math.max(this.hitstop, (spec.hitstop || 0) * 0.6);
    this.camera.shake((spec.shake || 0) * 0.3);
    this.fx.text(x, y - 46, tr('combate.parado'), '#cfe8ff', 30, 0.5);
    if (!this.silent) sfx.block(panX(x));
    if (!spec.special) att.energy = Math.min(100, att.energy + spec.damage * 0.25);
    def.energy = Math.min(100, def.energy + spec.damage * 0.5);
    this.hooks.onDamage?.(def.side);
  }

  onSpecialStart(f, sp) {
    // pausa dramática con el fondo oscurecido y el nombre del golpe
    this.hitstop = Math.max(this.hitstop, 0.28);
    this.fx.dim(0.55);
    this.fx.ring(f.x, f.y - 60, sp.fx?.color || f.cfg.color, 150, 0.4);
    this.fx.text(f.x, f.y - 170, pj(f.cfg, 'special.name').toUpperCase(), sp.fx?.color || f.cfg.color, 38, 1.8, rand(-0.08, 0.08));
    if (!this.silent) sfx.special();
  }

  // ------------------------------------------------------------ flujo
  startCountdown() {
    this.phase = 'countdown';
    this.phaseT = 0;
    this.count = -1;
  }

  finish(winner, reason) {
    if (this.phase !== 'fight') return;
    this.result = { winner, reason };
    if (reason === 'ko') {
      const fin = this.fighters[winner].cfg.finisher;
      if (this.finishers && FINISHERS[fin?.type] && this.fighters[winner].hp > 0) this.offerFinisher(winner, fin);
      else this.knockOut(winner);
      return;
    }
    this.phase = 'ko';
    this.phaseT = 0;
    this.hooks.onBanner?.(tr('combate.tiempo'), 'ko');
    this.fighters.forEach((f) => {
      f.endAction();
      if (winner === -1 || f.side !== winner) f.state = 'lose';
    });
  }

  knockOut(winner) {
    this.phase = 'ko';
    this.phaseT = 0;
    this.timeScale = 0.25;
    this.hitstop = 0.2;
    this.camera.focus = this.fighters[1 - winner];
    this.camera.shake(22);
    this.fx.flash('#fff', 0.7);
    this.hooks.onBanner?.(tr('combate.ko'), 'ko');
    if (!this.silent) sfx.ko();
  }

  /** El rival no cae todavía: se queda mareado esperando el remate. */
  offerFinisher(winner, fin) {
    this.phase = 'finishHim';
    this.phaseT = 0;
    this.combo = { keys: fin.combo || DEFAULT_COMBO, done: 0 };
    this.hitstop = 0.35;
    this.camera.shake(16);
    this.fx.flash('#ff3d5a', 0.6);
    this.entities = [];
    const w = this.fighters[winner];
    if (w.action?.kind === 'special') w.action.handler.cancel?.(w, w.action);
    w.endAction();
    const l = this.fighters[1 - winner];
    l.state = 'dazed';
    l.dizzyT = 99;
    l.vx *= 0.15;
    l.vy = -220;
    this.latch = [noInput(), noInput()];
    this.hooks.onBanner?.(tr('combate.rematalo'), 'ko');
    if (!this.silent) sfx.special();
  }

  /** Avanza la combinación con lo pulsado en este paso y decide si hay remate o K.O. */
  updateFinishWindow() {
    const winner = this.result.winner;
    const inp = this.latch[winner];
    const c = this.combo;
    if (this.phaseT > FINISH_WINDOW.grace) {
      const pressed = BUTTONS.filter((b) => inp[b]);
      if (pressed.includes(c.keys[c.done])) {
        c.done++;
        if (!this.silent) sfx.beep();
      } else if (pressed.length) c.done = pressed.includes(c.keys[0]) ? 1 : 0;
    }
    this.latch[winner] = noInput();
    const l = this.fighters[1 - winner];
    if (c.done === c.keys.length) {
      this.phase = 'finisher';
      this.phaseT = 0;
      this.hitstop = 0;
      this.result.finisher = true;
      this.scene = FINISHERS[this.fighters[winner].cfg.finisher.type](this, winner);
      this.hooks.onCinematic?.();
    } else if (this.phaseT >= FINISH_WINDOW.time) {
      // se acabó el tiempo: cae como en un K.O. normal
      l.state = 'ko';
      l.dizzyT = 0;
      l.vx = -l.facing * 420;
      l.vy = -700;
      l.onGround = false;
      this.combo = null;
      this.knockOut(winner);
    }
  }

  /** Avanza el combate en tiempo real, un tick por cada 1/60 s. realDt en segundos. */
  advance(realDt) {
    this.acc += Math.min(realDt, 0.1);
    let n = 0;
    while (this.acc >= STEP && n++ < 8) {
      this.tick();
      this.acc -= STEP;
    }
  }

  /**
   * Un fotograma de 1/60 s. El resultado depende solo del estado y de los mandos.
   * @param inputs [mandosP1, mandosP2] de este fotograma; sin ellos se consultan los controladores
   */
  tick(inputs) {
    this.readInputs(inputs);
    // en cámara lenta no todos los ticks llegan a dar un paso
    this.slow += this.timeScale * (this.mods?.speed || 1);
    while (this.slow >= 1) {
      this.slow -= 1;
      this.step(STEP);
    }
    this.frame++;
  }

  /** Guarda los mandos hasta que los luchadores los lean (durante el hitstop no se mueven). */
  readInputs(inputs) {
    this.fighters.forEach((f, i) => {
      const finishing = this.phase === 'finishHim' && this.result.winner === i;
      if ((this.phase !== 'fight' && !finishing) || f.state === 'ko') {
        this.latch[i] = noInput();
        return;
      }
      // los controladores locales ya retienen las pulsaciones: no se consultan en pleno hitstop
      if (!inputs && this.hitstop > 0) return;
      const inp = inputs ? inputs[i] : f.controller?.poll(f, this);
      if (!inp) return;
      const l = this.latch[i];
      l.x = inp.x;
      for (const b of BUTTONS) l[b] ||= inp[b];
    });
  }

  step(dt) {
    this.elapsed += dt;
    this.phaseT += dt;
    const [a, b] = this.fighters;

    // la escena de remate lleva ella luchadores, cámara y efectos
    if (this.scene) {
      if (this.scene.update(dt) && this.phase === 'finisher') {
        this.phase = 'over';
        this.hooks.onEnd?.(this.result);
      }
      return;
    }
    if (this.phase === 'finishHim') {
      this.updateFinishWindow();
      if (this.scene) return;
    }

    if (this.phase === 'countdown') {
      const idx = Math.floor(this.phaseT / 0.72);
      if (idx !== this.count) {
        this.count = idx;
        if (idx < 3) {
          this.hooks.onBanner?.(String(3 - idx), 'count');
          if (!this.silent) sfx.beep();
        } else {
          this.hooks.onBanner?.(tr('combate.pelea'), 'go');
          if (!this.silent) sfx.go();
          this.phase = 'fight';
          this.phaseT = 0;
          this.fighters.forEach((f) => (f.intro = false));
        }
      }
    }

    if (this.hitstop > 0) {
      // congelación de impacto: solo siguen vivos los efectos y la cámara
      this.hitstop -= dt;
      this.fx.update(dt * 0.5);
      if (this.view) this.camera.update(dt, this.fighters, this.view);
      return;
    }

    // el orden se alterna para que ningún jugador gane siempre los golpes simultáneos
    for (const i of this.frame & 1 ? [1, 0] : [0, 1]) {
      const inp = this.latch[i];
      this.latch[i] = { ...noInput(), x: inp.x };
      const f = this.fighters[i];
      const vx0 = f.vx;
      f.update(dt, this, inp);
      // suelo de hielo: en el suelo, la velocidad cambia mucho más despacio (se resbala)
      if (this.mods?.ice && f.onGround) f.vx = vx0 + (f.vx - vx0) * this.mods.ice;
    }
    this.rain?.update(dt, this);
    for (const f of this.fighters) {
      const ev = integrate(f, dt);
      if (ev) f.onLand(this, ev === 'bounce');
      // gravedad lunar: se devuelve parte de la que acaba de aplicar la física
      if (this.mods?.gravity && !f.onGround && !f.noGravity) f.vy -= GRAVITY * dt * (1 - this.mods.gravity);
      if (this.mods?.energy && this.phase === 'fight') f.energy = 100;
      f.animate(dt);
    }
    separate(a, b);

    for (const e of this.entities) e.update(dt, this);
    if (this.entities.some((e) => e.dead)) this.entities = this.entities.filter((e) => !e.dead);

    this.fx.update(dt);
    if (this.view) this.camera.update(dt, this.fighters, this.view);

    if (this.phase === 'fight') {
      this.time -= dt;
      if (this.time <= 0) {
        this.time = 0;
        const ra = a.hp / a.maxHp;
        const rb = b.hp / b.maxHp;
        this.finish(ra === rb ? -1 : ra > rb ? 0 : 1, 'time');
      }
    } else if (this.phase === 'ko') {
      const w = this.result.winner;
      if (this.result.reason === 'ko') {
        if (this.phaseT > 0.4) this.timeScale = 1;
        const loser = this.fighters[1 - w];
        const win = this.fighters[w];
        if (this.phaseT > 1.1 && loser.onGround && win.state !== 'win' && win.onGround) {
          win.endAction();
          win.state = 'win';
          win.vx = 0;
          this.camera.focus = win;
          if (!this.silent) sfx.win();
        }
      } else if (this.phaseT > 0.9 && w >= 0 && this.fighters[w].state !== 'win' && this.fighters[w].onGround) {
        this.fighters[w].state = 'win';
        this.fighters[w].vx = 0;
        this.camera.focus = this.fighters[w];
        if (!this.silent) sfx.win();
      }
      if (this.phaseT > 3.4) {
        this.phase = 'over';
        this.hooks.onEnd?.(this.result);
      }
    }
  }

  // ------------------------------------------------------------ dibujo
  draw(ctx, view) {
    if (!this.view) {
      this.view = view;
      this.camera.snap(this.fighters, view);
    }
    this.view = view;
    if (this.scene) return this.scene.draw(ctx, view);
    const cam = this.camera;
    this.stage.drawBackground(ctx, view, cam, this.elapsed);
    ctx.save();
    cam.apply(ctx, view);
    this.stage.drawFloor(ctx, view, cam);
    ctx.restore();

    this.fx.drawDim(ctx, view);

    ctx.save();
    cam.apply(ctx, view);
    // entidades de fondo (p. ej. un edificio ya caído) por detrás de los luchadores
    for (const e of this.entities) if (e.behind) e.draw(ctx);
    for (const f of this.fighters) drawShadow(ctx, f);
    // el que ataca se dibuja encima
    const order = this.fighters[0].action && !this.fighters[1].action ? [1, 0] : [0, 1];
    for (const i of order) drawFighter(ctx, this.fighters[i]);
    for (const e of this.entities) if (!e.behind) e.draw(ctx);
    this.fx.draw(ctx);
    ctx.restore();

    this.fx.drawScreen(ctx, view);
    if (this.phase === 'finishHim') {
      drawPrompt(ctx, view, this.combo.keys, this.combo.done, FINISH_WINDOW.time - this.phaseT);
    }
  }
}
