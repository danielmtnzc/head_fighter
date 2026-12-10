// Rival de reserva de «Buscar partida»: la IA haciéndose pasar por una persona, sin red.
// Ofrece a main.js lo mismo que OnlineGame (fases select → vs → fight → result), así que las
// pantallas y los botones son los del online. Los tiempos corren con update(): con la pestaña
// oculta se paran, como el combate.
import { AIController } from '../ai/ai.js';
import { Match } from '../engine/match.js';
import { ROSTER } from '../characters/roster.js';
import { PLANTILLA } from '../characters/custom.js';
import { STEP, rand } from '../config.js';
import { ERRORS } from './online.js';
import { nombreAlAzar } from '../nombreUsuario.js';

const MY_DELAY = 3; // fotogramas: los mandos se sienten como en una partida online
const BOT_DELAY = [6, 12]; // lo que tarda en reaccionar
const FREEZE_PER_S = 0.05; // probabilidad por segundo de quedarse quieto un instante
const LEVELS = [0.35, 0.45, 0.2]; // fácil, normal, difícil
const READY_IN = [3, 9]; // segundos hasta marcar «listo»
const WAIT_ME_S = 60; // sin que marques «listo», se va
const IDLE_S = 20; // tras pedir revancha, sin respuesta, se va
const LOST_MS = 30_000; // fuera de la app: se pierde, como online

const noInput = () => ({ x: 0, jump: false, punch: false, kick: false, special: false });
const randomPick = () => Math.floor(Math.random() * ROSTER.length);
const between = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

function randomLevel() {
  let r = Math.random();
  const level = LEVELS.findIndex((p) => (r -= p) < 0);
  return level < 0 ? 1 : level;
}

/** Entrega los mandos de otro control unos fotogramas más tarde. */
class Delayed {
  constructor(source, frames) {
    this.source = source;
    this.frames = frames;
    this.queue = [];
  }
  poll(f, world) {
    this.queue.push(this.source.poll(f, world));
    return this.queue.length > this.frames ? this.queue.shift() : noInput();
  }
}

/** La IA, que de vez en cuando se queda parada como quien duda. */
class Hesitant {
  constructor(ai) {
    this.ai = ai;
    this.still = 0;
  }
  poll(f, world) {
    const out = this.ai.poll(f, world);
    if (this.still <= 0 && Math.random() < FREEZE_PER_S * STEP) this.still = rand(0.3, 0.8);
    if (this.still <= 0) return out;
    this.still -= STEP;
    return noInput();
  }
}

export class BotGame {
  /**
   * @param controller  mandos locales (poll)
   * @param matchOpts   () → { stage, hooks } para crear cada combate
   * @param pickFor     (side) → personaje marcado de entrada
   * @param on          { screen('select' | 'vs' | 'result'), change(), end(códigoDeError) }
   * @param from        lo ya elegido con una persona que no llegó a jugar:
   *                    { side, pick, rivalPick, ready, rivalName }
   * La pantalla de selección la abre quien lo crea; las siguientes las pide on.screen.
   */
  constructor({ controller, matchOpts, pickFor, on, nombre = '', from = {} }) {
    this.name = nombre;
    this.rivalName = from.rivalName || nombreAlAzar();
    this.controller = controller;
    this.matchOpts = matchOpts;
    this.on = on;
    this.side = from.side ?? between(0, 1);
    this.pick = from.pick ?? pickFor?.(this.side) ?? 0;
    // si el rival llevaba su luchador propio, aquí no se tiene: se sortea otro
    this.rivalPick = ROSTER[from.rivalPick] ? from.rivalPick : randomPick();
    this.level = randomLevel();
    this.matchId = 0;
    this.match = null;
    this.rematches = 0;
    this.closed = false;
    this.rivalGone = false;
    this.hidden = false;
    this.timers = [];
    this.resetSelect();
    this.isReady = !!from.ready;
  }

  // ------------------------------------------------------------ lo que hace el bot
  after(seconds, fn) {
    const timer = { left: seconds, fn };
    this.timers.push(timer);
    return timer;
  }

  resetSelect() {
    this.phase = 'select';
    this.timers = [];
    this.isReady = false;
    this.rivalReady = false;
    this.wantsRematch = false;
    this.botWantsRematch = false;
    this.verdict = null;
    // mira un par de luchadores y marca «listo»
    const readyAt = rand(...READY_IN);
    for (let i = between(1, 3), t = rand(0.8, 2.5); i > 0 && t < readyAt - 0.4; i--, t += rand(0.8, 2.5)) {
      this.after(t, () => {
        this.rivalPick = randomPick();
        this.on.change?.();
      });
    }
    this.after(readyAt, () => {
      this.rivalReady = true;
      this.react();
    });
    this.after(WAIT_ME_S, () => !this.isReady && this.quit());
  }

  /** Terminado un combate: revancha, cambiar de luchador o irse. */
  decide() {
    if (Math.random() < 0.15) return this.change();
    const won = this.verdict.winner === 1 - this.side;
    if (Math.random() >= (won ? 0.7 : 0.55) * 0.8 ** this.rematches) return this.quit();
    this.botWantsRematch = true;
    this.after(IDLE_S, () => !this.wantsRematch && this.quit());
    this.react();
  }

  /** El «rival» se va: en el resultado se sigue viendo; en la selección se cierra la partida. */
  quit() {
    if (this.closed) return;
    const showing = this.phase === 'result';
    this.rivalGone = showing;
    this.leave();
    if (showing) this.on.change?.();
    else this.on.end?.('adios');
  }

  react() {
    if (this.closed) return;
    if (this.phase === 'select' && this.isReady && this.rivalReady) return this.prepare();
    if (this.phase === 'result' && this.wantsRematch && this.botWantsRematch) {
      this.rematches++;
      return this.prepare();
    }
    this.on.change?.();
  }

  prepare() {
    this.timers = [];
    this.matchId++;
    this.phase = 'vs';
    this.isReady = false;
    this.wantsRematch = false;
    this.botWantsRematch = false;
    this.verdict = null;
    this.doneT = 0;
    const cfgs = [];
    const controllers = [];
    cfgs[this.side] = PLANTILLA[this.pick];
    cfgs[1 - this.side] = ROSTER[this.rivalPick];
    controllers[this.side] = new Delayed(this.controller, MY_DELAY);
    controllers[1 - this.side] = new Delayed(new Hesitant(new AIController(this.level)), between(...BOT_DELAY));
    this.match = new Match({ ...this.matchOpts(), cfgs, controllers });
    this.on.screen?.('vs');
  }

  finish(verdict) {
    if (this.closed || this.verdict) return;
    const { winner, reason, finisher } = verdict;
    this.verdict = { winner, reason, ...(finisher && { finisher }) };
    this.phase = 'result';
    this.timers = [];
    this.decision = this.after(rand(1.5, 4), () => this.decide());
    this.on.screen?.('result');
  }

  // ------------------------------------------------------------ acciones del jugador
  setPick(i) {
    if (this.closed || this.phase !== 'select' || this.isReady || !PLANTILLA[i]) return;
    this.pick = i;
    this.on.change?.();
  }

  toggleReady() {
    if (this.closed || this.phase !== 'select') return;
    this.isReady = !this.isReady;
    this.react();
  }

  rematch() {
    if (this.closed || this.phase !== 'result') return;
    this.wantsRematch = true;
    // si aún se lo está pensando, ahora contesta antes
    if (this.timers.includes(this.decision)) this.decision.left = Math.min(this.decision.left, rand(1, 3));
    this.react();
  }

  change() {
    if (this.closed || this.phase !== 'result') return;
    this.resetSelect();
    this.on.screen?.('select');
  }

  /** La presentación ha terminado. */
  ready() {
    if (this.closed || this.phase !== 'vs') return;
    this.phase = 'fight';
    this.match.startCountdown();
  }

  setHidden(hidden) {
    if (this.closed || hidden === this.hidden) return;
    this.hidden = hidden;
    if (hidden) {
      this.hiddenAt = Date.now();
      return;
    }
    if (Date.now() - this.hiddenAt < LOST_MS) return;
    if (!this.active) this.quit();
    else if (!this.match.result) this.finish({ winner: 1 - this.side, reason: 'abandono' });
  }

  /** Llamar en cada fotograma de pantalla. dt en segundos. */
  update(dt) {
    if (this.closed || this.hidden) return;
    const step = Math.min(dt, 0.25);
    for (const timer of [...this.timers]) {
      timer.left -= step;
      // una tarea puede vaciar o cambiar la lista
      if (timer.left > 0 || !this.timers.includes(timer)) continue;
      this.timers.splice(this.timers.indexOf(timer), 1);
      timer.fn();
      if (this.closed) return;
    }
    if (this.phase === 'fight') {
      // lo pulsado durante la cuenta atrás no se guarda para el primer golpe
      if (this.match.phase === 'countdown') this.controller.poll();
      this.match.advance(step);
      if (this.match.phase === 'over') {
        this.doneT += step;
        if (this.doneT >= 1) this.finish(this.match.result);
      }
    } else if (this.phase === 'result' && this.match.phase === 'over') this.match.advance(step);
  }

  leave() {
    this.closed = true;
    this.timers = [];
  }

  // ------------------------------------------------------------ lo que mira main.js
  get active() {
    return !!this.match && (this.phase === 'vs' || this.phase === 'fight') && !this.verdict;
  }

  get selection() {
    const picks = [];
    const ready = [];
    picks[this.side] = this.pick;
    ready[this.side] = this.isReady;
    picks[1 - this.side] = this.rivalPick;
    ready[1 - this.side] = this.rivalReady;
    return { picks, ready };
  }

  get rivalWantsRematch() {
    return this.phase === 'result' && this.botWantsRematch;
  }

  get stalled() {
    return false;
  }

  get notice() {
    return this.rivalGone ? ERRORS.adios : '';
  }

  get debug() {
    return `bot nivel ${this.level}`;
  }
}
