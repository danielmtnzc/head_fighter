// Una partida online: sala, conexión con el rival, selección, combates sincronizados y qué pasa
// cuando alguien se va. No toca la pantalla: avisa a main.js. Anfitrión = lado 0 (izquierda);
// invitado = lado 1.
//
// Fases: room → select → vs → fight → result → (revancha: vs) | (cambiar: select)
//
// Con un rival de la cola, cualquier fallo o salida antes del primer combate no se enseña:
// la partida se cierra y se pide seguir contra el bot (on.fallback).
//
// Mensajes ctl:
//   hola{v, rosterHash, uid, nombre?}               al abrirse (o rehacerse) la conexión
//   yo{pick, ficha?, sel, listo, revancha, preparado, ausente, fin}   ficha: solo con luchador propio
//        estado completo de quien lo manda; se repite en cada cambio, así que no se pierde nada
//        al reconectar. Los campos numéricos llevan el número de combate al que se refieren.
//   empezar{to, seed, delay, matchId, picks, fichas} lo decide el anfitrión
//   adios                                           salida voluntaria (abandona)
//   corte{fin}                                      cierra por un fallo, no abandona
// Señales por la sala: sigo{fin} («sigo aquí» mientras la conexión directa no responde) y
// corte{fin}.
import { PROTO, RULES } from './config.js';
import { Signaling } from './signaling.js';
import { Peer } from './peer.js';
import { LockstepSession, delayFor } from './lockstep.js';
import { randomSeed } from './rng.js';
import { mix, HASH_START } from './checksum.js';
import { Match } from '../engine/match.js';
import { ROSTER } from '../characters/roster.js';
import { buildCustom, LUCHADOR_PROPIO } from '../characters/custom.js';
import { mostrable } from '../nombreUsuario.js';
import { ESTILOS, ULTIS, REMATES, limpiarFicha } from '../characters/piezas.js';

const SLOW_S = 1; // espera a partir de la cual se avisa
const SILENT_MS = 3000; // sin recibir nada: la conexión no responde
const RETRY_MS = 5000; // cada cuánto se rehace la conexión mientras no responda
const SIGO_MS = 1000;
const SIGO_FRESH_MS = 5000;
const LOST_MS = 30_000; // fuera de la app o sin conexión: se pierde
const GRACE_MS = 3000; // margen para que el ausente declare antes su derrota
const MEET_MS = 10_000; // rival de la cola: plazo para conectar o volver a responder
const DESYNC_S = 5;
const UNACKED_S = 5; // combate terminado sin que el rival confirme los últimos fotogramas
const DECIDED_S = 8; // combate decidido pero parado esperando al rival
const REASONS = ['ko', 'time', 'abandono'];

// si los dos no tienen los mismos personajes y reglas (otra versión de la web), el combate divergiría
// `entrance` (la presentación) es solo imagen: no cuenta, para que juegue quien no la tenga igual
const VISUAL_ONLY = new Set(['entrance']);
// del luchador propio cuenta lo que afecta al combate: estilos, ultis y remates
export const rosterHash = () => mix(HASH_START, RULES, JSON.stringify([ROSTER, ESTILOS, ULTIS, REMATES, LUCHADOR_PROPIO], (k, v) => (VISUAL_ONLY.has(k) ? undefined : v)));

/** Posición que significa «mi luchador propio»: va detrás de la plantilla. */
const PROPIO = ROSTER.length;

export const ERRORS = {
  'no-existe': 'No hay ninguna sala con ese código',
  llena: 'La sala ya tiene dos jugadores',
  version: 'Versiones distintas del juego: recargad la página los dos',
  origen: 'Esta web no puede usar las salas',
  caducada: 'La sala ha caducado',
  abuso: 'Demasiados intentos: espera un minuto',
  conexion: 'No se puede conectar con el servidor de salas',
  directa: 'No se ha podido conectar con el otro dispositivo',
  perdida: 'Se ha perdido la conexión',
  adios: 'Tu rival ha salido',
};

// Todo lo que llega del otro dispositivo se comprueba antes de usarlo.
const isPick = (i) => Number.isInteger(i) && i >= 0 && (i < PROPIO || (LUCHADOR_PROPIO && i === PROPIO));
const num = (n) => (Number.isInteger(n) && n >= 0 ? n : null);

const validSetup = ({ seed, delay, matchId, picks }) =>
  Number.isInteger(seed) && seed >= 0 &&
  Number.isInteger(delay) && delay >= 1 && delay <= 7 &&
  Number.isInteger(matchId) &&
  Array.isArray(picks) && picks.length === 2 && picks.every(isPick);

const readVerdict = (v) =>
  v && num(v.n) !== null && [-1, 0, 1].includes(v.winner) && REASONS.includes(v.reason)
    ? { n: v.n, winner: v.winner, reason: v.reason }
    : null;

const readState = (m) => ({
  pick: isPick(m.pick) ? m.pick : 0,
  // del rival solo se aceptan ids de la biblioteca
  ficha: m.pick === PROPIO ? limpiarFicha(m.ficha) : null,
  sel: num(m.sel),
  listo: num(m.listo),
  revancha: num(m.revancha),
  preparado: num(m.preparado),
  ausente: m.ausente === true,
  fin: readVerdict(m.fin),
});

export class OnlineGame {
  /**
   * @param controller  mandos locales (poll)
   * @param matchOpts   (seed) → { stage, hooks } para crear cada combate
   * @param pickFor     (side) → personaje marcado de entrada
   * @param on          { status(texto), code(código), joined()  la sala me ha sentado,
   *                      screen('select' | 'vs' | 'result')  cambio de pantalla,
   *                      change()  ha cambiado algo de la pantalla actual,
   *                      end(códigoDeError)  la partida queda cerrada sin resultado
   *                      fallback({side, pick, rivalPick, ready})  seguir contra el bot; vacío
   *                      si no se llegó a conectar }
   * @param ficha       la de mi luchador propio
   * @param nombre      mi nombre de usuario ('' sin perfil)
   * @param oculto      (nombre) → true si no se quiere ver ese nombre de rival
   * @param deaf        pruebas: ignora al rival, como si no se pudiera conectar con él
   */
  constructor({ controller, matchOpts, pickFor, on, ficha, nombre = '', oculto = () => false, deaf = false }) {
    this.oculto = oculto;
    this.name = nombre;
    this.rivalName = '';
    this.ficha = limpiarFicha(ficha);
    this.controller = controller;
    this.matchOpts = matchOpts;
    this.pickFor = pickFor;
    this.on = on;
    this.uid = randomSeed();
    this.rivalUid = null;
    this.peer = null;
    this.side = 0;
    this.pick = 0;
    this.closed = false;
    this.matchmade = false; // rival de la cola, sin código que compartir
    this.fought = false; // ha llegado a empezar algún combate
    this.rivalGone = false; // el resultado se sigue viendo, pero ya no hay revancha
    this.hidden = false;
    this.lastSigo = 0;
    this.phase = 'room';
    this.reset();
    this.signaling = new Signaling({
      on: {
        sala: ({ code, asiento }) => this.joined(code, asiento),
        emparejados: (ice, round) => {
          if (this.rivalUid === null) this.status('Conectando con tu rival…');
          this.peer?.pair(ice, round);
        },
        senal: (data) => {
          if (this.closed) return;
          if (data?.t === 'sigo') {
            this.lastSigo = Date.now();
            this.rivalDecided(readVerdict(data.fin));
          } else if (data?.t === 'corte') this.rivalCut(readVerdict(data.fin));
          else if (!deaf) this.peer?.receive(data);
        },
        rivalFuera: (forGood) => {
          if (forGood) this.rivalLeft();
          else if (this.rivalUid === null) this.status(this.matchmade ? 'Conectando con tu rival…' : 'Esperando a tu rival…');
        },
        error: (code) => {
          // con la conexión directa abierta, la sala ya no es imprescindible
          if (!this.peer?.healthy) this.end(code);
        },
      },
    });
  }

  /** Olvida los combates anteriores (partida nueva o rival nuevo). */
  reset() {
    this.session?.close();
    this.session = null;
    this.match = null;
    this.matchId = 0;
    this.proposal = null;
    this.them = null;
    this.isReady = false;
    this.wantsRematch = false;
    this.prepared = false;
    this.verdict = null;
    this.myFin = null;
    this.desynced = false;
    this.clearAway();
  }

  clearAway() {
    this.absentAt = null;
    this.silentAt = null;
    this.awayAt = null;
  }

  /** Hay un combate en juego, sin resultado todavía. */
  get active() {
    return !!this.match && (this.phase === 'vs' || this.phase === 'fight') && !this.verdict;
  }

  create() {
    this.status('Creando sala…');
    this.signaling.create();
  }

  join(code) {
    this.status('Entrando en la sala…');
    this.signaling.join(code);
  }

  /** @param id sala que ha dado la cola */
  joinMatch(id) {
    this.matchmade = true;
    this.metBy = Date.now() + MEET_MS;
    this.status('Conectando con tu rival…');
    this.signaling.joinMatch(id);
  }

  status(text) {
    if (!this.closed) this.on.status?.(text);
  }

  joined(code, side) {
    if (this.closed) return;
    this.on.joined?.();
    // el código solo se muestra a quien crea la sala: el invitado ya lo tiene y vería como si la hubiera creado
    if (!this.matchmade && side === 0) this.on.code?.(code);
    this.side = side;
    if (this.peer) return;
    this.pick = this.pickFor?.(side) ?? 0;
    this.status(side === 0 && !this.matchmade ? 'Esperando a tu rival…' : 'Conectando con tu rival…');
    this.peer = new Peer({
      host: side === 0,
      signal: (data) => this.signaling.signal(data),
      on: {
        open: () => this.opened(),
        ctl: (msg) => this.control(msg),
        // una vez conectados, los cortes los gestiona update()
        down: () => this.rivalUid === null && this.end('directa'),
      },
    });
  }

  /** Conexión directa abierta (o rehecha: se repite lo que haya podido perderse). */
  opened() {
    if (this.closed) return;
    this.peer.sendCtl({ t: 'hola', v: PROTO, rosterHash: rosterHash(), uid: this.uid, nombre: this.name || undefined });
    if (this.rivalUid !== null) this.sendState();
    if (this.proposal) this.peer.sendCtl(this.proposal);
  }

  sendState() {
    this.peer?.sendCtl({
      t: 'yo',
      pick: this.pick,
      ficha: this.pick === PROPIO ? this.ficha : undefined,
      sel: this.phase === 'select' ? this.matchId : null,
      listo: this.phase === 'select' && this.isReady ? this.matchId + 1 : null,
      revancha: this.phase === 'result' && this.wantsRematch ? this.matchId : null,
      preparado: this.prepared ? this.matchId : null,
      ausente: this.hidden,
      fin: this.myFin,
    });
  }

  control(msg) {
    if (this.closed) return;
    if (msg.t === 'hola') return this.greet(msg);
    if (msg.t === 'adios') return this.rivalLeft();
    if (msg.t === 'corte') return this.rivalCut(readVerdict(msg.fin));
    if (this.rivalUid === null) return;
    if (msg.t === 'yo') {
      this.them = readState(msg);
      this.react();
    } else if (msg.t === 'empezar' && this.side === 1) {
      if (msg.to !== this.uid || msg.matchId !== this.matchId + 1 || this.active) return;
      if (!validSetup(msg)) return this.end('version');
      this.prepare(msg);
    }
  }

  greet(msg) {
    if (msg.v !== PROTO || msg.rosterHash !== rosterHash()) return this.end('version');
    if (msg.uid === this.rivalUid) return; // la misma persona, que ha reconectado
    const someoneElse = this.rivalUid !== null; // ha recargado la página o es otro
    if (someoneElse) this.reset();
    this.rivalUid = msg.uid;
    const name = mostrable(msg.nombre); // lo manda el otro dispositivo: se vuelve a filtrar
    this.rivalName = this.oculto(name) ? '' : name;
    this.enterSelect();
  }

  /** Reacciona a un cambio propio o del rival. */
  react() {
    if (this.closed || !this.them) return;
    const them = this.them;
    if (this.rivalDecided(them.fin)) return;
    if (this.phase === 'result' && them.sel === this.matchId) return this.enterSelect();
    if (this.side === 0) {
      const selected = this.phase === 'select' && this.isReady && them.listo === this.matchId + 1;
      const again = this.phase === 'result' && this.wantsRematch && them.revancha === this.matchId;
      if (selected || again) return this.propose(again);
    }
    if (this.phase === 'vs') this.begin();
    this.on.change?.();
  }

  /**
   * El rival dice cómo acaba este combate (abandono o combates distintos). Del invitado solo se
   * acepta que se dé por perdido; si los dos han decidido cosas distintas, manda el anfitrión.
   * @returns true si cambia el resultado aquí
   */
  rivalDecided(fin) {
    if (this.closed || !this.match || fin?.n !== this.matchId) return false;
    if (this.side === 0 && !(fin.reason === 'abandono' && fin.winner === 0)) return false;
    if (this.active) {
      this.finish(fin);
      return true;
    }
    const mine = this.verdict;
    if (this.side !== 1 || this.phase !== 'result' || !mine) return false;
    if (mine.winner === fin.winner && mine.reason === fin.reason) return false;
    this.verdict = { winner: fin.winner, reason: fin.reason };
    this.on.screen?.('result');
    return true;
  }

  enterSelect() {
    this.phase = 'select';
    this.isReady = false;
    this.wantsRematch = false;
    this.prepared = false;
    this.verdict = null;
    this.clearAway();
    this.sendState();
    this.on.screen?.('select');
    this.react();
  }

  // ------------------------------------------------------------ acciones del jugador
  setPick(i) {
    if (this.closed || this.phase !== 'select' || this.isReady || !isPick(i)) return;
    this.pick = i;
    this.sendState();
    this.on.change?.();
  }

  toggleReady() {
    if (this.closed || this.phase !== 'select') return;
    this.isReady = !this.isReady;
    this.sendState();
    this.react();
  }

  rematch() {
    if (this.closed || this.phase !== 'result') return;
    this.wantsRematch = true;
    this.sendState();
    this.react();
  }

  /** Volver a elegir personaje (arrastra también al rival). */
  change() {
    if (this.closed || this.phase !== 'result') return;
    this.enterSelect();
  }

  /** La app pasa a segundo plano o vuelve. */
  setHidden(hidden) {
    if (this.closed || hidden === this.hidden) return;
    this.hidden = hidden;
    if (hidden) {
      this.hiddenAt = Date.now();
      return this.sendState();
    }
    this.signaling.ping();
    const away = Date.now() - this.hiddenAt;
    if (this.active && !this.match.result && away >= LOST_MS) return this.declare(1 - this.side, 'abandono');
    // lo que no haya llegado mientras tanto no cuenta contra el rival
    this.clearAway();
    if (this.peer && !this.peer.healthy) this.peer.restart();
    this.peer?.touch();
    this.sendState();
  }

  // ------------------------------------------------------------ combate
  /** El anfitrión decide el combate. */
  propose(again) {
    const picks = again ? this.proposal.picks : [this.pick, this.them.pick];
    const mine = this.pick === PROPIO ? this.ficha : null; // el anfitrión es el lado 0
    const fichas = again ? this.proposal.fichas : [mine, this.them.ficha];
    // `to`: que un rival nuevo no empiece un combate propuesto al anterior
    this.proposal = { t: 'empezar', to: this.rivalUid, seed: randomSeed(), delay: delayFor(this.peer.rtt ?? 100), matchId: this.matchId + 1, picks, fichas };
    this.peer.sendCtl(this.proposal);
    this.prepare(this.proposal);
  }

  prepare({ seed, delay, matchId, picks, fichas }) {
    this.session?.close();
    this.session = null;
    this.delay = delay;
    this.matchId = matchId;
    this.pick = picks[this.side];
    this.phase = 'vs';
    this.isReady = false;
    this.wantsRematch = false;
    this.prepared = false;
    this.verdict = null;
    this.myFin = null;
    this.desynced = false;
    this.doneT = 0;
    this.clearAway();
    this.match = new Match({ ...this.matchOpts(seed), cfgs: picks.map((i, side) => (i === PROPIO ? buildCustom(fichas?.[side]) : ROSTER[i])), seed });
    this.sendState();
    this.on.screen?.('vs');
  }

  /** La presentación ha terminado en este dispositivo. */
  ready() {
    if (this.closed || this.phase !== 'vs') return;
    this.prepared = true;
    this.sendState();
    this.react();
  }

  begin() {
    if (!this.active || this.session || !this.prepared || this.them?.preparado !== this.matchId) return;
    this.phase = 'fight';
    this.fought = true;
    this.match.startCountdown();
    this.session = new LockstepSession({
      match: this.match,
      localSide: this.side,
      delay: this.delay,
      matchId: this.matchId,
      transport: this.peer.transport,
      poll: (f, m) => this.controller.poll(f, m),
      onDesync: (frame) => {
        this.desynced = true;
        console.error(`Los dos combates difieren desde el fotograma ${frame}`);
      },
    });
  }

  finish(verdict) {
    if (this.closed || this.verdict) return;
    // el remate lo sabe el combate propio: el rival solo puede mandar ganador y motivo
    const finisher = !!this.match.result?.finisher && this.match.result.winner === verdict.winner;
    this.verdict = { winner: verdict.winner, reason: verdict.reason, ...(finisher && { finisher }) };
    // si el combate no ha terminado por sí solo, ya no hay que seguir simulándolo a la par. Si
    // el ganador salió del combate, el rival puede ir por detrás y necesitar aún nuestros mandos
    if (this.match.phase !== 'over') {
      if (this.match.result && !this.desynced) this.session?.hold();
      else {
        this.session?.close();
        this.session = null;
      }
    }
    this.phase = 'result';
    this.prepared = false;
    this.wantsRematch = false;
    this.clearAway();
    this.sendState();
    this.on.screen?.('result');
    this.react();
  }

  /** Este dispositivo decide el resultado y se lo comunica al otro. */
  declare(winner, reason) {
    this.myFin = { n: this.matchId, winner, reason };
    this.finish(this.myFin);
  }

  // ------------------------------------------------------------ paso del tiempo
  /** Llamar en cada fotograma de pantalla. dt en segundos. */
  update(dt) {
    // con el resultado dado antes de acabar (abandono o corte en pleno remate), el combate
    // termina aquí solo, para no quedarse congelado detrás de la pantalla de resultado
    const alone = !this.session || this.session.held;
    if (this.phase === 'result' && alone && this.match.phase !== 'over') this.match.advance(Math.min(dt, 0.25));
    if (this.closed) return;
    const s = this.session;
    // se recorta para que volver de otra app no dé un salto
    s?.update(Math.min(dt, 0.25));
    if (this.closed) return;
    if (this.rivalUid === null) {
      if (this.matchmade && Date.now() >= this.metBy) this.end('directa');
      return;
    }
    this.watch(Date.now());
    if (this.closed || !this.active || !s) return;
    if (this.desynced) {
      // cada uno ve una pelea distinta: manda la del anfitrión
      if (this.side === 0 && (this.match.phase === 'over' || s.waiting > DESYNC_S)) {
        const [a, b] = this.match.fighters.map((f) => f.hp / f.maxHp);
        const { winner, reason } = this.match.result || { winner: a === b ? -1 : a > b ? 0 : 1, reason: 'time' };
        this.declare(winner, reason);
      }
    } else if (this.match.phase === 'over') {
      this.doneT += dt;
      // se espera a que el rival tenga todo, pero no para siempre
      if (this.doneT >= (s.finished ? 1 : UNACKED_S)) this.finish(this.match.result);
    } else if (this.match.result && s.waiting > DECIDED_S) {
      // ya hay ganador y el rival se ha quedado atrás en el remate o el K.O.: no se le espera más
      this.finish(this.match.result);
    }
  }

  /** Vigila la conexión: la rehace y, pasado el plazo, decide quién se ha ido. */
  watch(now) {
    if (this.hidden) return;
    const silent = !this.peer.healthy || now - this.peer.lastRecv > SILENT_MS;
    if (!silent) this.silentAt = null;
    else {
      if (this.silentAt === null) {
        this.silentAt = this.retryAt = now;
        this.sigoAt = 0;
        this.signaling.ping(); // para saber cuanto antes si el corte es propio
      }
      if (now - this.sigoAt >= SIGO_MS) {
        this.sigoAt = now;
        this.signaling.signal({ t: 'sigo', fin: this.myFin });
      }
      // un rival fuera de la app puede callar con la conexión entera: no se rompe
      if (now - this.retryAt >= RETRY_MS && !(this.them?.ausente && this.peer.healthy)) {
        this.retryAt = now;
        this.peer.restart();
      }
    }

    if (this.matchmade && !this.fought) {
      // aún no hay nada que perder: antes que esperar, otro rival
      if (!this.them?.ausente) this.absentAt = null;
      else this.absentAt ??= now;
      const mute = this.silentAt !== null && now - this.silentAt >= MEET_MS;
      if (mute || (this.absentAt !== null && now - this.absentAt >= LOST_MS)) this.end('perdida');
      return;
    }

    // un combate ya decidido no se pierde por un corte
    if (!this.active || this.match.result) {
      this.awayAt = null;
      if (this.silentAt !== null && now - this.silentAt >= LOST_MS) this.end('perdida');
      return;
    }
    if (!silent && !this.them?.ausente) {
      this.awayAt = null;
      return;
    }
    this.awayAt ??= now;
    const waited = now - this.awayAt;
    if (waited < LOST_MS) return;
    const offline = silent && !this.signaling.online;
    // sin sala el corte es propio (o no se puede saber): aquí no se anota ganador; el que siga
    // conectado ganará al dejar de oír «sigo»
    if (offline) this.end('perdida');
    else if (waited >= LOST_MS + GRACE_MS) {
      // los dos llegan a la sala pero no entre sí: no gana nadie
      if (silent && now - this.lastSigo < SIGO_FRESH_MS) this.end('perdida');
      else this.declare(this.side, 'abandono');
    }
  }

  /** Lo que se ve en la selección: personaje y «listo» de cada lado. */
  get selection() {
    const picks = [];
    const ready = [];
    picks[this.side] = this.pick;
    ready[this.side] = this.isReady;
    picks[1 - this.side] = this.them?.pick;
    ready[1 - this.side] = this.them?.listo === this.matchId + 1;
    const fichas = [];
    fichas[1 - this.side] = this.them?.ficha;
    return { picks, ready, fichas };
  }

  get rivalWantsRematch() {
    return this.phase === 'result' && this.them?.revancha === this.matchId;
  }

  /** Combate sin decidir, o decidido pero con la ventana o la escena del remate en marcha. */
  get playing() {
    const m = this.match;
    return this.active && (!m.result || m.phase === 'finishHim' || m.phase === 'finisher');
  }

  /** true si el combate lleva un rato sin poder avanzar o se está esperando al rival. */
  get stalled() {
    return this.playing && (this.awayAt !== null || this.session?.waiting > SLOW_S);
  }

  /** Aviso para la pantalla actual, o ''. */
  get notice() {
    if (this.closed) return this.rivalGone ? ERRORS[this.goneReason] || '' : '';
    if (this.rivalUid === null) return '';
    if (this.playing) {
      if (this.awayAt !== null) {
        const left = Math.max(0, Math.ceil((LOST_MS - (Date.now() - this.awayAt)) / 1000));
        let why = 'Reconectando con tu rival…';
        if (this.silentAt !== null && !this.signaling.online) why = 'Sin conexión. Reconectando…';
        else if (this.them?.ausente) why = 'Tu rival ha salido del juego.\nEsperando a que vuelva…';
        return `${why}\n${left}`;
      }
      if (this.desynced) return 'Los dos combates no coinciden';
      return this.session?.waiting > SLOW_S ? 'Reconectando con tu rival…' : '';
    }
    if (this.silentAt !== null) return 'Reconectando…';
    return this.them?.ausente ? 'Tu rival está fuera de la app' : '';
  }

  get debug() {
    const s = this.session;
    if (!s) return '';
    const sync = s.desync ? `DESINCRONIZADO en ${s.desync.frame}` : 'sincronizado';
    return `ida y vuelta ${Math.round(this.peer.rtt ?? 0)} ms · retraso ${s.delay} · fotograma ${this.match.frame} · esperas ${s.stalls} · ${sync}`;
  }

  // ------------------------------------------------------------ final
  /** El rival de la cola no ha llegado a pelear: se cierra sin avisar de ningún error. */
  handOver() {
    const met = this.rivalUid !== null;
    const from = met ? { side: this.side, pick: this.pick, rivalPick: this.them?.pick, ready: this.isReady, rivalName: this.rivalName } : {};
    this.leave(false);
    this.on.fallback?.(from);
  }

  /** El rival ha salido a propósito. */
  rivalLeft() {
    if (this.closed) return;
    if (this.matchmade && !this.fought) return this.handOver();
    if (this.rivalUid === null) {
      this.peer?.drop(); // aún no había partida: la sala sigue abierta para otro
      return this.status('Esperando a tu rival…');
    }
    if (this.active) {
      // puede que su combate hubiera terminado y aquí falten por simular los últimos fotogramas
      for (let i = 0; i < 20 && this.session && this.match.phase !== 'over'; i++) this.session.update(0.1);
      this.finish(this.match.result ?? { winner: this.side, reason: 'abandono' });
    }
    this.end('adios');
  }

  /** El rival cierra por un fallo de conexión: no cuenta como abandono. */
  rivalCut(fin) {
    if (this.closed) return;
    if (this.matchmade && !this.fought) return this.handOver();
    if (this.rivalUid === null) return;
    this.rivalDecided(fin);
    this.end('perdida');
  }

  /** Se acabó la partida por un error o porque no queda con quién jugar. */
  end(code) {
    if (this.closed) return;
    if (this.matchmade && !this.fought) return this.handOver();
    // el combate decidido se muestra aunque ya no haya conexión
    if (this.active && this.match.result) this.finish(this.match.result);
    const showing = this.phase === 'result';
    this.rivalGone = showing;
    this.goneReason = code;
    this.leave(false);
    if (showing) this.on.change?.();
    else this.on.end?.(code);
  }

  /** @param voluntary false si se cierra por un fallo: el rival no debe contarlo como abandono */
  leave(voluntary = true) {
    if (this.closed) return;
    this.closed = true;
    if (voluntary) this.peer?.sendCtl({ t: 'adios' });
    else {
      const fin = this.verdict ? { n: this.matchId, ...this.verdict } : null;
      this.peer?.sendCtl({ t: 'corte', fin });
      this.signaling.signal({ t: 'corte', fin }); // antes de salir: la sala respeta el orden
    }
    this.session?.close();
    this.signaling.leave();
    // un instante para que salga la despedida
    const peer = this.peer;
    if (peer) setTimeout(() => peer.close(), 200);
  }
}
