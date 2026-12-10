// Arranque y flujo de pantallas: título → selección → presentación → combate → resultado.
import { VIEW_H } from './config.js';
import { ROSTER } from './characters/roster.js';
import { PLANTILLA, ponerMio, LUCHADOR_PROPIO } from './characters/custom.js';
import { EditorScreen } from './ui/editor.js';
import { preloadHeads } from './characters/heads.js';
import { Match } from './engine/match.js';
import { initAudio, sfx, setMuted, isMuted, suspendAudio } from './engine/audio.js';
import { alAbrirEnlace, alPulsarAtras, minimizar, NATIVA } from './app.js';
import { KeyboardController, MergedController, SCHEMES, clearPressed } from './input/keyboard.js';
import { TouchControls } from './input/touch.js';
import { blockZoom } from './input/noZoom.js';
import { AIController } from './ai/ai.js';
import { Hud } from './ui/hud.js';
import { SelectScreen } from './ui/select.js';
import { Lobby } from './ui/lobby.js';
import { OnlineGame, ERRORS, rosterHash } from './net/online.js';
import { findMatch } from './net/matchmaking.js';
import { BotGame } from './net/bot.js';
import { parseCode } from './net/signaling.js';
import { STAGES, randomStage, stageFor } from './stages/index.js';
import { Intro } from './entrances/intro.js';
import { preloadEntranceFonts } from './entrances/index.js';
import * as progreso from './progreso.js';
import * as analitica from './analitica.js';
import * as cuenta from './cuenta.js';
import * as partidas from './partidas.js';
import * as denuncias from './denuncias.js';
import { SettingsCard } from './ui/ajustes.js';
import { ProfileScreen } from './ui/perfil.js';
import { StatsScreen, renderWallet } from './ui/stats.js';
import { RewardPanel } from './ui/rewards.js';
import * as col from './coleccion.js';
import * as diario from './diario.js';
import * as arcade from './arcade.js';
import { canShowAd, showAd, isShowingAd, setAdProvider } from './ads.js';
import { iniciarAdmob, pideOpcionesPrivacidad, abrirOpcionesPrivacidad } from './anunciosAdmob.js';
import { PRUEBA } from './build.js';
import { ChestRow, openChest } from './ui/chests.js';
import { FightersScreen } from './ui/fighters.js';
import { DailyScreen } from './ui/daily.js';
import { ArcadeScreen } from './ui/arcadeScreen.js';
import { ask, close as closeModal, toast, adLabel } from './ui/modal.js';
import * as esc from './escalera.js';
import { RoadScreen } from './ui/road.js';
import { ShopScreen } from './ui/shop.js';
import { renderRoadChip } from './ui/stats.js';
import { Hero, pickHero } from './ui/hero.js';
import { playIntroClash } from './ui/introClash.js';
import { tr, idioma, setIdioma, IDIOMAS, lista } from './i18n/index.js';
import { aplicarDom } from './i18n/dom.js';

aplicarDom(); // textos de index.html en el idioma activo, antes de enseñar nada

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
const view = { w: 960, h: VIEW_H, scale: 1, groundY: VIEW_H * 0.8 };

const selStatus = document.querySelector('.sel-status');
const resStatus = document.querySelector('.res-status');
const hud = new Hud();
ponerMio(progreso.get().luchador); // antes de que las pantallas lo dibujen
const select = new SelectScreen(PLANTILLA);
const touch = new TouchControls($('touch'));
const lobby = new Lobby({
  onJoin: (code) => {
    initAudio();
    sfx.select();
    startOnline({ code });
  },
  roster: PLANTILLA,
  myPick: () => myPick(),
  // el de online es tu luchador de la selección local
  setPick: (i) => {
    select.picks[0] = i;
    select.random[0] = false;
    select.refresh(0);
    select.showPick(0);
  },
  canPlay: col.canPlay,
});
const stats = new StatsScreen(PLANTILLA, {
  onPlay: () => $('btn-play').click(),
  onFighter: (i) => {
    initAudio();
    sfx.select();
    if (PLANTILLA[i]?.propio) return openEditor('title');
    openFighters(i, 'stats');
  },
});
const rewards = new RewardPanel();
const chestRow = new ChestRow(document.querySelector('.chests'), () => refreshHub(), $('btn-chests'));
const fightersUI = new FightersScreen(ROSTER, () => refreshHub());
const daily = new DailyScreen(() => playMadness(), () => refreshHub());
const arcadeUI = new ArcadeScreen(PLANTILLA);
const editor = new EditorScreen(() => {
  hero.look = null; // es el mismo objeto con otro aspecto: hay que rehacerlo
  select.refresh(0);
  select.refresh(1);
  refreshHub();
});
const road = new RoadScreen(() => refreshHub(), () => $('btn-play').click());
const shop = new ShopScreen(() => refreshHub(), {
  arcade: () => $('btn-arcade').click(),
  daily: () => $('btn-daily').click(),
});
const hero = new Hero($('btn-hero'));
const screens = ['title', 'select', 'online', 'result', 'pause', 'stats', 'fighters', 'daily', 'arcade', 'road', 'shop', 'settings', 'privacy', 'editor', 'account'];
// tu luchador en local lleva su atuendo; los bloqueados (sin la beta) se ofrecen a prueba
select.look = (cfg) => col.withOutfit(cfg);
// los invitados del día solo valen en JUGAR (entrenamiento): online, no
select.setLocks({
  canPlay: (id) => col.canPlay(id, !select.online),
  isFree: (id) => !select.online && !col.isUnlocked(id) && col.rotation().includes(id),
  onLocked: (i, side) => offerTrial(i, side),
  onGet: (i) => openFighters(i),
});
const params = new URLSearchParams(location.search);
const debug = params.has('debug');
// ?fondo=<id>: siempre ese escenario, para probarlo
const forced = STAGES.find((s) => s.id === params.get('fondo'));

let isTouch = window.matchMedia('(pointer: coarse)').matches;
let state = 'title'; // title | select | online | vs | fight | result | stats | settings | privacy
let online = null; // partida online en curso (OnlineGame, o BotGame contra el bot)
let search = null; // búsqueda de rival en curso
let outdated = false; // la cola ha rechazado esta versión del juego
let match = null;
let paused = false;
let choice = null;
let flowToken = 0; // invalida temporizadores de un combate anterior
let intro = null; // presentación de entrada en curso (entradas de los dos y cara a cara)
let introKey = ''; // luchadores de la última presentación: en la revancha no se repite
let series = null; // marcador de la serie de revanchas: { key, yo, rival, empates, rivalName }
let recorded = null; // último combate guardado en el progreso: { match, outcome, snap, seriesBefore, premio }
let playKind = 'normal'; // tipo de combate local: normal | locura | arcade

blockZoom();
preloadHeads(ROSTER);

// ------------------------------------------------------------ pantalla
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  view.scale = canvas.height / VIEW_H;
  view.w = canvas.width / view.scale;
  // en táctil el suelo sube un poco para que los controles no tapen a los luchadores
  view.groundY = VIEW_H * (isTouch ? 0.75 : 0.8);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
resize();

// El teclado del móvil reduce el alto y con él la letra raíz (toda la interfaz va en rem):
// mientras se escribe se deja fija la que había.
const root = document.documentElement;
const typing = (e) => !!e?.matches('input, textarea');
document.addEventListener('focusin', (e) => {
  if (typing(e.target) && !root.style.fontSize) root.style.fontSize = getComputedStyle(root).fontSize;
});
window.addEventListener('resize', () => {
  if (!typing(document.activeElement)) root.style.fontSize = '';
});

function show(name) {
  for (const s of screens) $(`screen-${s}`).classList.toggle('hidden', s !== name);
  $('chest-sheet').classList.add('hidden');
  if (name === 'title') refreshHub();
}

/** Ficha, cofres y avisos del inicio. */
function refreshHub() {
  renderWallet();
  chestRow.sig = '';
  chestRow.update();
  renderRoadChip();
  hero.set(pickHero(PLANTILLA, PLANTILLA[select.picks[0]]));
  $('btn-daily').querySelector('.dot').classList.toggle('hidden', progreso.get().dia.visto && !diario.pendingClaims() && !diario.madnessProgress().listo && progreso.get().cofres.remates < col.REMATES_COFRE);}

function setState(s) {
  state = s;
  // un combate nuevo (no una revancha) vuelve a tener presentación
  if (s === 'title' || s === 'select' || s === 'online') introKey = '';
  const fighting = s === 'fight';
  hud.show(fighting);
  $('touch').classList.toggle('hidden', !(fighting && isTouch));
  $('hint').classList.add('hidden');
}

// Si se toca la pantalla en un dispositivo que no se detectó como táctil, activa los controles.
window.addEventListener('touchstart', () => {
  if (isTouch) return;
  isTouch = true;
  resize();
  if (state === 'fight') $('touch').classList.remove('hidden');
}, { passive: true });

// ------------------------------------------------------------ combates
const randomCfg = () => ROSTER[Math.floor(Math.random() * ROSTER.length)];

/** Combate de demostración (IA contra IA) de fondo en los menús. */
function startAttract() {
  const a = randomCfg();
  let b = randomCfg();
  if (ROSTER.length > 1) while (b === a) b = randomCfg();
  const token = flowToken;
  match = new Match({
    cfgs: [a, b],
    controllers: [new AIController(1), new AIController(1)],
    stage: forced || randomStage(),
    silent: true,
    hooks: { onEnd: () => token === flowToken && state !== 'fight' && startAttract() },
  });
  match.startCountdown();
}

/** Avisos del combate hacia la interfaz. */
function matchHooks({ onGo, onEnd } = {}) {
  return {
    onBanner: (text, kind) => {
      hud.showBanner(text, kind);
      if (kind === 'go') onGo?.();
    },
    onDamage: (side) => hud.damage(side),
    // durante la escena de un remate no hay marcadores ni controles
    onCinematic: () => {
      hud.show(false);
      hud.clearBanner();
      $('touch').classList.add('hidden');
      $('hint').classList.add('hidden');
    },
    onEnd,
  };
}

/**
 * Presentación antes del combate (entradas de los dos luchadores y cara a cara); al acabar o
 * saltarla se llama a `then`. En la revancha, con los mismos luchadores, se va directo.
 */
function playIntro(then) {
  const token = flowToken;
  const key = match.fighters.map((f) => f.cfg.id).join('|');
  const done = () => {
    if (token !== flowToken) return;
    intro = null;
    setState('fight');
    then();
  };
  setState('vs');
  show(null);
  // ?entrada: se repite siempre, para probarlas
  if (key === introKey && !params.has('entrada')) return done();
  introKey = key;
  intro = new Intro(match, view, done);
  intro.token = token;
}

function startMatch() {
  const token = ++flowToken;
  paused = false;
  const { mode, level } = choice;
  const mods = choice.mods || {};
  // Luchadores al azar: cada combate (revancha incluida) se sortean los dos
  if (mods.roulette) choice.cfgs = rouletteCfgs();
  // tu luchador con su atuendo, accesorio y entrada (solo imagen: misma id y estadísticas)
  let cfgs = choice.cfgs.map((c, i) => (i === 0 && mode === 'cpu' ? col.withOutfit(c) : c));
  if (mods.bigHeads) cfgs = cfgs.map((c) => ({ ...c, head: { ...c.head, size: (c.head.size || 1) * mods.bigHeads } }));
  const p1 = new MergedController(new KeyboardController(SCHEMES.p1), touch);
  const p2 = mode === '2p' ? new KeyboardController(SCHEMES.p2) : new AIController(level);
  match = new Match({
    cfgs,
    controllers: [p1, p2],
    stage: forced || esc.arenaStage(),
    finishers: true,
    mods: choice.mods || null,
    hooks: matchHooks({
      onGo: () => {
        clearPressed();
        touch.reset();
      },
      onEnd: (result) => token === flowToken && showResult(result),
    }),
  });
  if (params.has('remate')) match.fighters[1].hp = 1; // para probar remates
  hud.bind(match);
  hud.clearBanner();
  playIntro(() => {
    showHint(mode);
    match.startCountdown();
  });
}

// ------------------------------------------------------------ online
function openOnline(message = '') {
  setState('online');
  show('online');
  lobby.menu(message || (outdated ? tr('partida.versionNueva') : ''));
}

function startSearch() {
  leaveOnline();
  if (params.has('bot')) return findBot(); // para probarlo sin cola
  lobby.searching();
  search = findMatch({
    roster: rosterHash(),
    onRival: (room) => startOnline({ room }),
    onBot: (why) => {
      outdated ||= why === 'version';
      findBot();
    },
  });
}

/** «¡Rival encontrado!» un momento, como con una persona, y a jugar contra el bot. */
function findBot() {
  lobby.found();
  lobby.status(tr('partida.conectando'));
  const timer = setTimeout(() => startBot(), 1000 + Math.random() * 2000);
  search = { cancel: () => clearTimeout(timer) };
}

/** @param from lo ya elegido con un rival de la cola que no llegó a pelear */
function startBot(from) {
  search = null;
  const game = new BotGame({ ...gameSetup(), on: gameEvents(() => game), from });
  game.level = esc.botLevel(); // el bot juega a la altura de tus trofeos
  online = game;
  onlineScreen(game, 'select');
}

/** El luchador marcado en local, si se puede usar (con bloqueo, el primero disponible). */
function myPick() {
  const i = select.picks[0];
  return col.canPlay(PLANTILLA[i].id) ? i : PLANTILLA.findIndex((c) => col.canPlay(c.id));
}

/** Lo que necesita cualquier partida online para crear sus combates. */
function gameSetup() {
  return {
    controller: new MergedController(new KeyboardController(SCHEMES.p1), touch),
    // el resultado lo avisa la partida, cuando el rival ya tiene todo lo necesario
    // con semilla (partida con una persona) los dos dispositivos sortean el mismo escenario
    // contra el bot, una de tus arenas; con una persona, la que toque a los dos por la semilla
    matchOpts: (seed) => ({ stage: forced || (seed === undefined ? esc.arenaStage() : stageFor(seed)), finishers: true, hooks: matchHooks() }),
    pickFor: () => myPick(),
    ficha: progreso.get().luchador,
    nombre: cuenta.miNombre(),
    oculto: denuncias.oculto,
  };
}

/** Avisos de una partida online hacia las pantallas. */
function gameEvents(game) {
  return {
    status: (text) => lobby.status(text),
    code: (c) => lobby.room(c),
    joined: () => lobby.joined(),
    screen: (phase) => onlineScreen(game(), phase),
    change: renderOnline,
    fallback: startBot,
    end: (error) => {
      online = null;
      select.setOnline(null);
      flowToken++;
      hud.clearBanner();
      const message = ERRORS[error] || ERRORS.conexion;
      // entrando con un código, el motivo se ve en esa misma pantalla
      if (state === 'online' && lobby.mode === 'join') lobby.failed(message);
      else openOnline(message);
      startAttract();
    },
  };
}

/**
 * @param code sala con código a la que unirse
 * @param room sala que ha dado la cola; sin ninguna de las dos se crea una con código
 */
function startOnline({ code, room } = {}) {
  leaveOnline();
  // ?debug=sinp2p: como si no se pudiera conectar con el rival
  const game = new OnlineGame({ ...gameSetup(), on: gameEvents(() => game), deaf: params.get('debug') === 'sinp2p' });
  online = game;
  if (room) {
    lobby.found();
    game.joinMatch(room);
  } else {
    // si se llega desde el resultado o la selección, la pantalla online tiene que estar a la vista
    setState('online');
    show('online');
    if (code) {
      lobby.joining(code);
      game.join(code);
    } else {
      lobby.hosting();
      game.create();
    }
  }
}

function leaveOnline() {
  search?.cancel();
  search = null;
  online?.leave();
  online = null;
  select.setOnline(null);
}

/** La partida online pide cambiar de pantalla. */
function onlineScreen(game, phase) {
  // en una sala con código, un momento para ver llegar al otro antes de elegir
  if (phase === 'select' && state === 'online' && lobby.meeting) {
    lobby.connected(game.rivalName);
    setTimeout(() => online === game && game.phase === 'select' && onlineScreen(game, 'select'), 900);
    return;
  }
  flowToken++;
  paused = false;
  hud.clearBanner();
  if (phase === 'select') {
    startAttract();
    select.setOnline(game.side, game.pick, (i) => game.setPick(i), [game.name, game.rivalName]);
    setState('select');
    show('select');
    renderOnline();
  } else if (phase === 'vs') {
    match = game.match;
    hud.bind(match, game.side, [game.name, game.rivalName]);
    touch.reset();
    playIntro(() => {
      clearPressed();
      showHint('cpu');
      game.ready();
    });
  } else showResult(game.verdict);
}

/** Refresca lo que depende del rival en la pantalla actual. */
function renderOnline() {
  if (!online) return;
  if (state === 'select') select.sync(online.selection);
  else if (state === 'result') {
    for (const id of ['btn-rematch', 'btn-change']) $(id).classList.toggle('hidden', online.rivalGone);
    $('btn-rematch').disabled = online.wantsRematch;
    $('btn-rematch').textContent = online.wantsRematch ? tr('partida.esperando') : tr('partida.revancha');
    $('btn-report').classList.toggle('hidden', !denuncias.denunciable(online.rivalName));
  }
}

const setText = (el, text) => {
  if (el.textContent !== text) el.textContent = text;
};

/** Avisos online, que cambian con el tiempo. */
function onlineTexts() {
  const notice = online?.notice ?? '';
  const fighting = online && state === 'fight';
  const stalled = fighting && online.stalled;
  // si el combate está parado, el aviso va grande en el centro; si no, discreto arriba
  const wait = stalled ? notice : '';
  if ($('wait').dataset.text !== wait) $('wait').dataset.text = wait;
  // presentación terminada aquí, pero no en el otro dispositivo: el combate empieza cuando acabe
  const early = fighting && online.phase === 'vs' && !notice ? tr('partida.esperandoRival') : '';
  setText($('net'), fighting ? [stalled ? '' : notice || early, debug ? online.debug : ''].filter(Boolean).join('\n') : '');
  if (online && state === 'select') setText(selStatus, notice || (online.isReady ? tr('partida.esperandoRival') : tr('partida.eligeLuchador')));
  setText(resStatus, online && state === 'result' ? notice || (online.rivalWantsRematch ? tr('partida.rivalRevancha') : '') : '');
}

function showHint(mode) {
  const h = $('hint');
  const k = (s) => `<b>${s}</b>`;
  let html = `<div>${mode === '2p' ? 'J1: ' : ''}${tr('partida.ayuda.teclas', { mover: k('A') + k('D'), salto: k('W'), puno: k('J'), patada: k('K'), especial: k('L') })}</div>`;
  if (mode === '2p') html += `<div>J2: ${tr('partida.ayuda.teclas', { mover: k('←') + k('→'), salto: k('↑'), puno: k('Num1'), patada: k('Num2'), especial: k('Num3') })} <small>${tr('partida.ayuda.otras')}</small></div>`;
  // en el móvil no hay teclas que explicar, solo la defensa y los combos
  if (isTouch) html = '';
  html += `<div>${tr('partida.ayuda.defensa')}</div>`;
  h.innerHTML = html;
  h.classList.remove('hidden');
  h.style.animation = 'none';
  void h.offsetWidth;
  h.style.animation = '';
}

// ------------------------------------------------------------ progreso
// Los modos de prueba (?remate, ?entrada) y 2 jugadores en un teclado no cuentan.
const testing = params.has('remate') || params.has('entrada');
const counts = () => !testing && (online || choice?.mode === 'cpu');

/** Lado propio en el combate en pantalla. */
const mySide = () => (online ? online.side : 0);

/** Marcador de la serie: local, mientras sean los mismos luchadores y nivel; online, mientras sea el mismo rival. */
function seriesKey() {
  if (online) return online;
  return `cpu|${choice.level}|${match.fighters.map((f) => f.cfg.id).join('|')}`;
}

/**
 * Guarda el combate en el progreso y suma el marcador de la serie. Si el resultado de este mismo
 * combate cambia después (online, el anfitrión corrige al invitado), se deshace el registro anterior.
 * @returns el premio, o null si el combate no cuenta
 */
function recordResult(result) {
  if (!counts()) return null;
  const side = mySide();
  const outcome = result.winner < 0 ? 'empate' : result.winner === side ? 'victoria' : 'derrota';
  if (recorded?.match === match) {
    if (recorded.outcome === outcome) return recorded.premio;
    progreso.restore(recorded.snap);
    series = recorded.seriesBefore;
  }
  const key = seriesKey();
  if (series?.key !== key) series = { key, yo: 0, rival: 0, empates: 0, meName: online?.name || tr('partida.tu'), rivalName: online ? online.rivalName || tr('partida.rival') : tr('partida.cpu') };
  const seriesBefore = { ...series };
  if (outcome === 'victoria') series.yo++;
  else if (outcome === 'derrota') series.rival++;
  else series.empates++;
  const snap = progreso.snapshot();
  const me = match.fighters[side];
  const kind = online ? 'online' : choice.kind || 'normal';
  const c = {
    modo: online ? 'online' : 'local',
    nivel: choice?.level,
    yo: me.cfg.id,
    rival: match.fighters[1 - side].cfg.id,
    resultado: outcome,
    motivo: result.reason,
    remate: outcome === 'victoria' && !!result.finisher,
    // con Muerte súbita se empieza sin la vida entera: «perfecta» es no haber perdido nada
    perfecta: outcome === 'victoria' && result.reason !== 'abandono' && me.hp >= (match.mods?.hp ? Math.round(me.maxHp * match.mods.hp) : me.maxHp),
    arcade: kind === 'arcade',
    jefe: kind === 'arcade' && arcade.isBoss(),
    vuelta: kind === 'arcade' ? arcade.vuelta() : 0,
    locura: kind === 'locura',
  };
  const premio = progreso.recordMatch(c);
  if (online) partidas.terminar(match, outcome).then(showTrophies);
  // si el resultado se corrige, el combate no se cuenta dos veces
  if (recorded?.match !== match) analitica.evento('combate_fin', { modo: c.modo, tipo: kind, resultado: outcome });
  col.afterMatch(c, premio);
  diario.afterMatch(c, premio);
  col.useTrial(me.cfg.id, !online); // la prueba de un bloqueado vale un combate
  recorded = { match, outcome, snap, seriesBefore, premio };
  return premio;
}

/** Lo que contesta el servidor sobre los trofeos del combate (los suma él, no el móvil): son los del camino. */
function showTrophies(r) {
  if (r?.estado === 'hecha') {
    const arenas = esc.arenas().length;
    progreso.setTrofeos(r.trofeos);
    const liga = r.liga ? (r.liga.hoy >= r.liga.cupo ? tr('partida.trofeos.cupoLleno') : tr('partida.trofeos.cupo', { hoy: r.liga.hoy, cupo: r.liga.cupo })) : '';
    toast(tr('partida.trofeos.total', { n: r.trofeos }) + liga);
    if (esc.arenas().length > arenas) toast(tr('partida.arenaNueva', { arena: esc.arenaName(esc.arenas().at(-1)) }), 'gold');
    refreshHub();
  }
  else if (r?.estado === 'pendiente') toast(tr('partida.trofeos.pendiente'));
  else if (r?.estado === 'tope') toast(tr('partida.trofeos.tope'));
}

/** Salir de un combate empezado cuenta como derrota (así no se protege la racha cerrando). */
function recordQuit() {
  if (!counts() || !match || match.result || recorded?.match === match) return;
  const fighting = online ? online.active && online.phase === 'fight' : state === 'fight';
  if (!fighting || match.phase === 'intro') return;
  recordResult({ winner: 1 - mySide(), reason: 'abandono' });
}

function showResult(result) {
  const premio = recordResult(result);
  rewards.show(premio, series);
  if (premio?.subeNivel) toast(tr('partida.subeNivel', { nivel: premio.subeNivel, n: col.PREMIO_NIVEL }), 'gold');
  const title = $('screen-result').querySelector('.res-title');
  const sub = $('screen-result').querySelector('.res-sub');
  for (const id of ['btn-rematch', 'btn-change']) $(id).classList.remove('hidden');
  for (const id of ['btn-arc-next', 'btn-arc-continue', 'btn-report']) $(id).classList.add('hidden');
  delete $('btn-arc-next').dataset.vuelta;
  $('btn-rematch').disabled = false;
  $('btn-rematch').textContent = tr('partida.revancha');
  if (result.winner < 0) {
    title.textContent = tr('partida.empate');
    title.style.color = '#fff';
    sub.textContent = tr('partida.empateSub');
  } else {
    const cfg = match.fighters[result.winner].cfg;
    const cpuWon = !online && choice.mode === 'cpu' && result.winner === 1;
    title.textContent = tr('partida.gana', { nombre: cfg.name });
    title.style.color = cfg.color;
    const how = tr(`partida.como.${result.finisher ? 'remate' : result.reason}`);
    const victoria = tr('partida.victoria', { como: how });
    const derrota = tr('partida.derrota', { como: how });
    if (online) sub.textContent = result.winner === online.side ? victoria : derrota;
    else sub.textContent = choice.mode === 'cpu' ? (cpuWon ? tr('partida.derrotaRevancha', { como: how }) : victoria) : tr('partida.jugadorVence', { j: result.winner + 1, como: how });
  }
  if (!online && choice?.kind === 'arcade' && recorded?.match === match) arcadeStep(result, title, sub);
  setState('result');
  show('result');
  renderOnline();
}

// ------------------------------------------------------------ arcade, Locura y colección
/** Botones y textos del resultado en el arcade. */
function arcadeStep(result, title, sub) {
  $('btn-rematch').classList.add('hidden');
  $('btn-change').classList.add('hidden');
  const next = $('btn-arc-next');
  const run = arcade.current();
  if (!run) return;
  next.dataset.repetir = '';
  if (result.winner < 0) {
    arcade.draw();
    next.dataset.repetir = '1';
    next.textContent = tr('partida.arcade.repetir');
    next.classList.remove('hidden');
    return;
  }
  const r = arcade.result(result.winner === 0);
  if (r.siguiente) {
    sub.textContent = tr('partida.arcade.superado', { i: run.idx, total: run.ladder.length });
    next.textContent = arcade.isBoss() ? tr('partida.arcade.aPorJefe') : tr('partida.arcade.siguiente');
    next.classList.remove('hidden');
  } else if (r.campeon) {
    title.textContent = r.vuelta > 1 ? tr('partida.arcade.vueltaSuperada', { v: r.vuelta }) : tr('partida.arcade.campeon');
    title.style.color = 'var(--yellow)';
    sub.textContent = tr('partida.arcade.tumbado', { n: r.premio.monedas }) + (r.primera && r.vuelta > 1 ? tr('partida.arcade.record') : '');
    const token = flowToken;
    setTimeout(() => token === flowToken && openChest(col.openPrize(r.premio.cofre), () => renderWallet()), 900);
    // ascensión: seguir directamente con la vuelta siguiente, con el mismo luchador
    if (r.otra) {
      const me = run.me;
      next.textContent = tr('partida.arcade.vuelta', { v: r.otra });
      next.dataset.vuelta = r.otra;
      next.dataset.me = me.id;
      next.classList.remove('hidden');
    }
    arcade.endRun();
  } else if (r.perdido) {
    sub.textContent = tr('partida.arcade.caiste', { i: run.idx + 1, total: run.ladder.length });
    $('btn-arc-continue').classList.toggle('hidden', !(r.puedeSeguir && canShowAd('continuar')));
  }
}

function startArcadeMatch() {
  const run = arcade.current();
  if (!run) return toTitle();
  if (!arcade.fight()) return openArcade();
  playKind = 'arcade';
  // algunas vueltas de la ascensión llevan una Locura (solo local)
  choice = { mode: 'cpu', level: arcade.level(), cfgs: [run.me, arcade.rival()], kind: 'arcade', mods: arcade.locura()?.mods || null };
  startMatch();
}

function openArcade() {
  flowToken++;
  setState('arcade');
  show('arcade');
  arcadeUI.render();
  startAttract();
}

/** Selección local para jugar la Locura del día. */
function playMadness() {
  playKind = 'locura';
  const l = diario.todayMadness();
  const rib = document.querySelector('.sel-locura');
  rib.innerHTML = `<b>${tr('partida.locuraDelDia', { nombre: l.nombre })}</b> ${l.texto}`;
  rib.style.setProperty('--lc', l.color);
  rib.classList.remove('hidden');
  select.resetRandom();
  setState('select');
  show('select');
}

/** Luchadores al azar: tú, uno de los que puedes usar; el rival, cualquier otro. */
function rouletteCfgs() {
  const mine = ROSTER.filter((c) => col.canPlay(c.id, true));
  const me = mine[Math.floor(Math.random() * mine.length)];
  const others = ROSTER.filter((c) => c !== me);
  return [me, others[Math.floor(Math.random() * others.length)]];
}

function normalPlay() {
  playKind = 'normal';
  document.querySelector('.sel-locura').classList.add('hidden');
}

/** Un bloqueado en tu lado de la selección: probarlo con un anuncio o ir a la colección. */
function offerTrial(i, side) {
  const cfg = ROSTER[i];
  const free = online ? [] : col.rotation().map((id) => ROSTER.find((c) => c.id === id)?.name).filter(Boolean);
  const buttons = [];
  if (canShowAd('probar')) {
    buttons.push({
      label: adLabel(tr('partida.bloqueado.probar')),
      cls: 'btn-ad',
      fn: async () => {
        if (!(await showAd('probar'))) return;
        col.grantTrial(cfg.id);
        select.sides[side].buttons[i].click();
        toast(tr('partida.bloqueado.listo', { nombre: cfg.name }));
      },
    });
  }
  if (!online) buttons.push({ label: tr('partida.bloqueado.verLuchadores'), fn: () => openFighters(i) });
  ask({
    title: tr('partida.bloqueado.titulo', { nombre: cfg.name }),
    html: `<p>${tr('partida.bloqueado.como', { precio: col.PRECIO_PERSONAJE, n: col.FICHAS_PERSONAJE })}</p>${free.length ? `<p>${tr('partida.bloqueado.invitados', { nombres: `<b>${lista(free)}</b>` })}</p>` : ''}`,
    buttons,
  });
}

let fightersFrom = 'title'; // VOLVER de Luchadores: al inicio o a Tus números
function openFighters(i = select.picks[0], from = 'title') {
  if (i >= ROSTER.length) i = 0; // tu luchador no está en la colección: tiene su editor
  fightersFrom = from;
  setState('fighters');
  show('fighters');
  fightersUI.open(i);
}

function toTitle() {
  recordQuit();
  series = null;
  leaveOnline();
  flowToken++;
  paused = false;
  hud.clearBanner();
  setState('title');
  show('title');
  startAttract();
}

/** En local pausa el combate; online (donde no hay pausa) pregunta si se quiere salir. */
function togglePause(force) {
  if (state !== 'fight') return;
  const open = force ?? $('screen-pause').classList.contains('hidden');
  paused = open && !online;
  $('screen-pause').querySelector('h2').textContent = online ? tr('partida.pausa.salir') : tr('partida.pausa.titulo');
  $('btn-resume').textContent = online ? tr('partida.pausa.seguir') : tr('comun.continuar');
  $('btn-quit').textContent = online ? tr('partida.pausa.salirPierdes') : tr('partida.pausa.salirMenu');
  show(open ? 'pause' : null);
}

// ------------------------------------------------------------ botones
const click = (id, fn) =>
  $(id).addEventListener('click', () => {
    initAudio();
    sfx.select();
    fn();
  });

click('btn-play', () => {
  normalPlay();
  select.resetRandom();
  setState('select');
  show('select');
});
click('btn-back', () => {
  if (online) {
    leaveOnline();
    openOnline();
    startAttract();
    return;
  }
  setState('title');
  show('title');
});
click('btn-fight', () => {
  if (online) return online.toggleReady();
  choice = { ...select.choice, kind: playKind };
  // marcado un bloqueado cuya prueba ya se gastó
  if (!col.canPlay(choice.cfgs[0].id, true)) return offerTrial(ROSTER.indexOf(choice.cfgs[0]), 0);
  if (playKind === 'locura') {
    const { mods } = diario.todayMadness();
    choice.mods = mods;
    if (mods.mirror) choice.cfgs[1] = choice.cfgs[0];
  }
  startMatch();
});
click('btn-rematch', () => {
  if (online) return online.rematch();
  if (!choice) return;
  // la prueba de un bloqueado ya se ha gastado: a elegir otra vez
  if (!col.canPlay(choice.cfgs[0].id, true)) {
    flowToken++;
    setState('select');
    show('select');
    startAttract();
    return toast(tr('partida.bloqueado.pruebaFin', { nombre: choice.cfgs[0].name }));
  }
  startMatch();
});
click('btn-arc-next', () => {
  const b = $('btn-arc-next');
  if (b.dataset.vuelta) {
    // vuelta siguiente de la ascensión, con el mismo luchador
    arcade.startRun(PLANTILLA.find((c) => c.id === b.dataset.me) || PLANTILLA[select.picks[0]], Number(b.dataset.vuelta));
    playKind = 'arcade';
    return openArcade();
  }
  if (arcade.current() && b.dataset.repetir) startArcadeMatch();
  else openArcade();
});
click('btn-arc-continue', async () => {
  if (!(await showAd('continuar')) || !arcade.useContinue()) return;
  startArcadeMatch();
});
click('btn-arcade', () => {
  if (arcade.resume()) arcadeUI.render();
  else arcadeUI.openNew(PLANTILLA[select.picks[0]]);
  playKind = 'arcade';
  setState('arcade');
  show('arcade');
});
click('btn-arcade-fight', async () => {
  // tras una derrota (o salir a medias) solo se sigue con una continuación
  if (arcade.current()?.caido && (!(await showAd('continuar')) || !arcade.useContinue())) return;
  startArcadeMatch();
});
click('btn-arcade-reset', () => {
  ask({
    title: tr('partida.arcade.deCeroTitulo'),
    html: `<p>${tr('partida.arcade.deCeroTexto')}</p>`,
    buttons: [
      {
        label: tr('partida.arcade.deCero'),
        fn: () => {
          const { me } = arcade.current();
          arcade.endRun();
          arcadeUI.openNew(me);
        },
      },
    ],
  });
});
click('btn-arcade-back', toTitle);
click('btn-fighters', () => openFighters());
// el editor se abre desde Luchadores o tocando tu luchador en el inicio
let editorFrom = 'title';
function openEditor(from) {
  editorFrom = from;
  editor.open();
  openScreen('editor');
}
$('btn-editor').classList.toggle('hidden', !LUCHADOR_PROPIO);
click('btn-editor', () => openEditor('fighters'));
click('btn-editor-back', () => {
  if (editorFrom === 'fighters') return openFighters();
  openScreen('title');
});
// tu luchador del inicio: celebra y abre su ficha en Luchadores
click('btn-hero', () => {
  hero.celebrate();
  const i = ROSTER.indexOf(hero.cfg);
  setTimeout(() => state === 'title' && (hero.cfg.propio ? openEditor('title') : openFighters(i >= 0 ? i : undefined)), 350);
});
click('btn-fighters-back', () => {
  if (fightersFrom === 'stats') return openStats();
  setState('title');
  show('title');
});
click('btn-daily', () => {
  progreso.mutate((d) => (d.dia.visto = true));
  daily.render();
  setState('daily');
  show('daily');
});
click('btn-road', () => {
  road.tab = esc.pendingRoad() || !esc.pendingPass() ? 'camino' : 'pase';
  setState('road');
  show('road');
  road.render(); // ya visible: el camino mide dónde cae cada tramo
});
const openShop = () => {
  shop.render();
  setState('shop');
  show('shop');
};
click('btn-shop', openShop);
click('btn-coins', openShop);
// hoja de cofres del inicio
const chestSheet = $('chest-sheet');
click('btn-chests', () => {
  chestRow.reset();
  chestSheet.classList.remove('hidden');
});
for (const b of chestSheet.querySelectorAll('.sheet-bg, .sheet-x')) b.addEventListener('click', () => chestSheet.classList.add('hidden'));
for (const id of ['btn-road-back', 'btn-shop-back']) {
  click(id, () => {
    setState('title');
    show('title');
  });
}
click('btn-daily-back', () => {
  setState('title');
  show('title');
});
click('btn-change', () => {
  if (online) return online.change();
  flowToken++;
  setState('select');
  show('select');
  startAttract();
});
click('btn-menu', toTitle);
// el nombre deja de verse aquí siempre; con perfil, además se denuncia al servidor
click('btn-report', () => {
  const game = online;
  const name = game?.rivalName;
  const played = partidas.registro(match);
  if (!name) return;
  ask({
    title: tr('partida.denuncia.titulo'),
    html: `<p>${tr('partida.denuncia.texto')}</p>`,
    buttons: [{
      label: tr('partida.denuncia.boton'),
      cls: 'btn-big',
      fn: async () => {
        denuncias.ocultar(name);
        game.rivalName = '';
        $('btn-report').classList.add('hidden');
        const sent = await partidas.denunciar(played).catch(() => false);
        toast(sent ? tr('partida.denuncia.enviada') : tr('partida.denuncia.ocultado'), 'gold');
      },
    }],
    close: tr('comun.no'),
  });
});
function openScreen(name) {
  setState(name);
  show(name);
}
function openStats() {
  stats.render();
  openScreen('stats');
}
click('btn-stats', openStats);
click('btn-stats-back', () => openScreen('title'));
click('btn-settings', openSettings);
click('btn-settings-back', () => openScreen('title'));
// ligas y perfil: solo con proyecto de Firebase configurado
const profile = new ProfileScreen();
const settingsCard = new SettingsCard({
  hero: () => pickHero(PLANTILLA, PLANTILLA[select.picks[0]]),
});
function openSettings() {
  openScreen('settings');
  settingsCard.open();
}
let accountFrom = 'settings';
for (const [id, from] of [['btn-account', 'settings'], ['btn-league', 'title']]) {
  $(id).classList.toggle('hidden', !cuenta.disponible);
  click(id, () => {
    accountFrom = from;
    openScreen('account');
    profile.open();
  });
}
click('btn-account-back', () => profile.back() || (accountFrom === 'settings' ? openSettings() : openScreen(accountFrom)));
document.addEventListener('visibilitychange', () => (document.hidden ? cuenta.copiarAlSalir() : cuenta.calentar()));
cuenta.calentar();
click('btn-delete', () => settingsCard.remove());
click('btn-privacy', () => openScreen('privacy'));
click('btn-privacy-back', () => openScreen('settings'));
click('btn-online', () => openOnline());
click('btn-search', startSearch);
click('btn-create', () => startOnline());
click('btn-online-back', () => {
  // desde una sala o una búsqueda se vuelve al menú online; desde el menú, al título
  if (online || search) {
    leaveOnline();
    openOnline();
  } else {
    setState('title');
    show('title');
  }
});
click('btn-pause', () => togglePause());
click('btn-resume', () => togglePause(false));
click('btn-quit', toTitle);
/** Interruptor de Ajustes: encendido o apagado. */
function setSwitch(id, on) {
  $(id).setAttribute('aria-checked', String(on));
}
setMuted(progreso.get().ajustes.silencio);
setSwitch('btn-mute', !isMuted());
// idioma: al elegir otro se guarda y se recarga la página (Ajustes solo se abre desde el título)
$('lang-name').textContent = IDIOMAS[idioma()].nombre.toUpperCase();
click('btn-lang', () =>
  ask({
    title: tr('ajustes.idioma'),
    buttons: Object.entries(IDIOMAS).map(([cod, { nombre }]) => ({
      label: (cod === idioma() ? '✓ ' : '') + nombre.toUpperCase(),
      fn: () => {
        cuenta.copiarAlSalir();
        setIdioma(cod);
      },
    })),
  }),
);
click('btn-mute', () => {
  setMuted(!isMuted());
  progreso.mutate((d) => (d.ajustes.silencio = isMuted()));
  setSwitch('btn-mute', !isMuted());
});
// analítica: solo aparece cuando hay proyecto de Firebase configurado
function setAnalytics(on) {
  analitica.aceptar(on);
  setSwitch('btn-analytics', on);
}
if (analitica.disponible) {
  $('btn-analytics').classList.remove('hidden');
  setSwitch('btn-analytics', analitica.consentimiento() === 'si');
  click('btn-analytics', () => setAnalytics(analitica.consentimiento() !== 'si'));
  if (!analitica.consentimiento()) {
    analitica.aceptar(false); // cerrar el aviso sin elegir equivale a no aceptar
    ask({
      title: tr('partida.analitica.titulo'),
      html: `<p>${tr('partida.analitica.texto')}</p>`,
      buttons: [{ label: tr('comun.aceptar'), cls: 'btn-big', fn: () => setAnalytics(true) }],
      close: tr('partida.analitica.noGracias'),
    });
  } else analitica.iniciar();
}
// Privacidad: qué anuncios hay y si hay analítica
$('pv-analytics').textContent = analitica.disponible || (NATIVA && !PRUEBA)
  ? `${tr(NATIVA && !PRUEBA ? 'partida.priv.admob' : 'partida.priv.prueba')}${analitica.disponible ? ' ' + tr('partida.priv.analitica') : ''}`
  : tr('partida.priv.pruebaSinNada');
// anuncios reales en la app (AdMob): primero el consentimiento de Google; el botón de Ajustes
// solo sale si Google pide ofrecer cambiarlo (según el país)
$('btn-ads').classList.add('hidden');
async function startAds() {
  setAdProvider(await iniciarAdmob()); // null: sin permiso o sin AdMob, no hay botones de anuncio
  $('btn-ads').classList.toggle('hidden', !pideOpcionesPrivacidad());
}
if (NATIVA) {
  startAds();
  click('btn-ads', async () => {
    if (await abrirOpcionesPrivacidad().catch(() => false)) startAds();
  });
}
// al cerrar o salir de la página se abandona la partida; si el navegador la recupera, se avisa
let leftByPagehide = false;
window.addEventListener('pagehide', () => {
  recordQuit();
  leftByPagehide = !!(online || search);
  leaveOnline();
});
window.addEventListener('pageshow', (e) => {
  if (!e.persisted || !leftByPagehide) return;
  flowToken++;
  hud.clearBanner();
  openOnline(ERRORS.perdida);
  startAttract();
});
window.addEventListener('keydown', (e) => {
  // cualquier tecla salta la presentación (lo pulsado se olvida antes de pelear)
  if (intro) {
    if (!e.repeat) intro.skip();
    return;
  }
  if (e.code === 'Escape') togglePause();
  if (e.code === 'Enter' && state === 'title') $('btn-play').click();
});
// Android: atrás cierra lo que esté encima, pausa el combate o vuelve a la pantalla anterior
alPulsarAtras(() => {
  if (isShowingAd()) return;
  const aviso = document.querySelector('.modal .modal-actions button:last-child');
  if (aviso) return aviso.click();
  if (!$('chest-sheet').classList.contains('hidden')) return $('chest-sheet').classList.add('hidden');
  if (intro) return intro.skip();
  if (state === 'fight') return togglePause();
  const volver = [...document.querySelectorAll('.screen:not(.hidden) .btn-back, #screen-result:not(.hidden) #btn-menu')].find((b) => b.offsetParent);
  if (volver) return volver.click();
  if (state === 'title') minimizar();
});
document.addEventListener('visibilitychange', () => suspendAudio(document.hidden));
// un toque salta la presentación (Pointer Events: noZoom.js cancela los touchstart, no estos)
window.addEventListener('pointerdown', (e) => {
  if (intro && !e.target.closest?.('button')) intro.skip();
});
document.addEventListener('visibilitychange', () => {
  // online, con la app oculta no se dibuja: la presentación acaba ya para no hacer esperar al rival
  if (document.hidden && intro && online) intro.finish();
  if (!online) {
    if (document.hidden) togglePause(true);
    return;
  }
  if (!document.hidden) {
    clearPressed();
    touch.reset();
  }
  online.setHidden(document.hidden);
});
document.addEventListener('contextmenu', (e) => e.preventDefault());

// ------------------------------------------------------------ bucle principal
let last = performance.now();
function frame(now) {
  const elapsed = (now - last) / 1000;
  const dt = Math.min(0.1, elapsed);
  last = now;

  // el combate online avanza al ritmo de los mandos de los dos, dentro de update()
  online?.update(elapsed);
  if (intro && intro.token !== flowToken) intro = null; // el combate ya no es este
  // durante la presentación el combate espera, igual en local que online
  if (!intro && !(online && match === online.match) && !paused) match.advance(dt);
  ctx.setTransform(view.scale, 0, 0, view.scale, 0, 0);
  intro?.update(elapsed);
  if (intro) intro.draw(ctx, view);
  else match.draw(ctx, view);

  if (state === 'fight') {
    if (!paused) hud.update(match, dt);
    if (isTouch) touch.setCharge(match.fighters[online?.side ?? 0].energy / 100);
  } else if (state === 'select') {
    select.tick(dt);
  } else if (state === 'title') {
    chestRow.update(); // temporizadores de los cofres (solo repinta si cambia algo)
    hero.tick(dt);
  } else if (state === 'arcade') {
    arcadeUI.tick(dt);
  } else if (state === 'editor') {
    editor.tick(dt);
  } else if (state === 'fighters') {
    fightersUI.tick(dt);
  } else if (state === 'shop') {
    shop.tick(dt);
  } else if (state === 'road') {
    road.tick(dt);
  } else if (state === 'online') {
    lobby.tick(dt);
  }
  if (online?.phase === 'fight' && online.match === match && !testing) partidas.empezar(match, online);
  setText($('btn-pause'), online ? '✕' : 'II');
  onlineTexts();
  requestAnimationFrame(frame);
}

show('title');
setState('title');
startAttract();
requestAnimationFrame(frame);
// cabezazo de arranque sobre el inicio (no en los enlaces de prueba)
// tras cambiar de cuenta o cerrar sesión se recarga la página: se vuelve a Ajustes, sin la intro
const trasCuenta = sessionStorage.getItem('hf-abrir');
sessionStorage.removeItem('hf-abrir');
if (trasCuenta) {
  settingsCard.bienvenida = trasCuenta === 'bienvenida';
  openSettings();
} else if (!params.has('remate') && !params.has('entrada')) playIntroClash(ROSTER);
// ?remate=<id>: directo a un combate con ese personaje (Ñañi si no se dice) y el rival a un
// golpe, para probar su remate
if (params.has('remate')) {
  const me = ROSTER.find((c) => c.id === params.get('remate')) || ROSTER.find((c) => c.id === 'nani');
  const rivals = ROSTER.filter((c) => c !== me);
  flowToken++;
  choice = { mode: 'cpu', level: 0, cfgs: [me, rivals[Math.floor(Math.random() * rivals.length)]] };
  startMatch();
}
// ?entrada=<id> o ?entrada=<id>,<id>: directo a un combate para ver esas entradas (al azar las que
// falten); la revancha las repite
if (params.has('entrada') && !params.has('remate')) {
  const ids = (params.get('entrada') || '').split(',');
  const a = ROSTER.find((c) => c.id === ids[0]) || randomCfg();
  let b = ROSTER.find((c) => c.id === ids[1]);
  while (!b || (b === a && !ids[1])) b = randomCfg();
  flowToken++;
  choice = { mode: 'cpu', level: 1, cfgs: [a, b] };
  startMatch();
}
// enlace a una sala: …/?sala=ABCD
const invited = parseCode(params.get('sala') || '');
if (invited) {
  openOnline();
  lobby.invite(invited);
  // para que al recargar no vuelva a una sala vieja
  params.delete('sala');
  history.replaceState(null, '', params.size ? `?${params}` : location.pathname);
}

// en la app, tocar un enlace de invitación entra directamente en la sala
alAbrirEnlace((url) => {
  const code = parseCode(new URL(url).pathname.match(/^\/s\/(\w{4})$/)?.[1] || '');
  // el propio enlace no saca de la sala; un combate online en marcha tampoco se abandona
  if (!code || (online && (lobby.code === code || state !== 'online'))) return;
  closeModal();
  toTitle();
  startOnline({ code });
});

// Acceso para depuración desde la consola
window.HF = { get match() { return match; }, get online() { return online; }, get intro() { return intro; }, ROSTER, progreso };
// tipografías de los rótulos de entrada, en segundo plano
setTimeout(preloadEntranceFonts, 1500);
