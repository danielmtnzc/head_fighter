// Modo arcade: 8 rivales de dificultad creciente y El Buitre, el jefe. Solo local.
// La escalera se guarda en el progreso desde el primer combate, así que se puede salir y seguir luego.
// También se guardan el mejor puesto y si se ha completado.
import { ROSTER } from './characters/roster.js';
import { PLANTILLA } from './characters/custom.js';
import tanque from './characters/defs/tanque.js';
import * as progreso from './progreso.js';
import { LOCURAS } from './diario.js';
import { tr } from './i18n/index.js';

/** Dificultad de la CPU en cada peldaño (el 9.º es el jefe). */
export const NIVELES = [0, 0, 1, 1, 1, 2, 2, 2, 2];
export const CONTINUES = 2;
export const PREMIO_FINAL = { primera: { cofre: 'epico', monedas: 200 }, siguientes: { cofre: 'oro', monedas: 50 } };

/**
 * El jefe: El Buitre, el que da nombre a La Quinta. Personaje ficticio (no es ningún amigo) hecho a
 * partir de Tanque: más grande, más vida y más pegada, de negro y oro. Solo existe en el arcade.
 */
export const BOSS = {
  ...tanque,
  id: 'buitre',
  name: 'EL BUITRE',
  tagline: tr('datos.buitre.tagline'),
  color: '#ffcf40',
  groups: ['quinta'],
  head: { ...tanque.head, size: 1.12, art: { ...tanque.head.art, hairColor: '#222', brows: '#111', extra: ['mustache', 'thickBrows', 'glasses', 'stubble'] } },
  body: { ...tanque.body, shirt: '#1d1d1d', shorts: '#111111', shoes: '#ffcf40', detail: 'trap', detailColor: '#ffcf40', innerColor: '#7a0019', scale: 1.25 },
  stats: { health: 230, speed: 0.95, jump: 0.95, power: 1.25, weight: 1.6 },
  entrance: 'thunder',
};

// ------------------------------------------------------------ ascensión
// Tras completar el arcade se abren vueltas más duras, sin fin. La vuelta 1 es el arcade de siempre.
// Solo local: los rivales son copias de su configuración con más vida y pegada, y algunas vueltas
// llevan una Locura (`mods` de Match que ya existen): no cambia ninguna regla del motor ni el online.
export const VUELTA_LINEAL = 10; // hasta aquí crece poco a poco; después, rápido (el «muro»)
export const VUELTA_TOPE = 999; // solo para que el número no crezca sin control en el guardado

/** Tramos de la curva, para enseñarlos en la pantalla. */
export const tramo = (v) => (v <= 1 ? 'NORMAL' : v <= 5 ? 'ASUMIBLE' : v <= VUELTA_LINEAL ? 'DURA' : v <= 15 ? 'EL MURO' : 'IMPOSIBLE');

/**
 * Dureza de una vuelta. k = vuelta − 1.
 * - Vueltas 2–10, lineal: vida de los rivales +10 % por vuelta (jefe +15 %), pegada +6 % (jefe +8 %).
 * - Desde la 11, el muro: sobre lo de la 10, ×1,18 de vida y ×1,12 de pegada por vuelta.
 * - Topes, para que nada se desborde: vida ×12 (jefe ×15) y pegada ×6 (jefe ×7), hacia las vueltas 22–23.
 * - CPU: desde la vuelta 2, todos en difícil (la IA solo tiene 3 niveles; no se fuerza más).
 * - Trofeos al ganar: +10 % por vuelta, con tope ×2 (vuelta 11).
 */
export function dureza(vuelta) {
  const v = Math.max(1, Math.min(VUELTA_TOPE, vuelta | 0));
  const k = Math.min(VUELTA_LINEAL, v) - 1;
  const extra = Math.max(0, v - VUELTA_LINEAL);
  const g = (base, por, crece, tope) => Math.min(tope, (1 + por * k) * crece ** extra);
  return {
    vida: g(1, 0.1, 1.18, 12),
    pegada: g(1, 0.06, 1.12, 6),
    vidaJefe: g(1, 0.15, 1.18, 15),
    pegadaJefe: g(1, 0.08, 1.12, 7),
    trofeos: Math.min(2, 1 + 0.1 * (v - 1)),
    locura: locuraDe(v),
  };
}

/**
 * Locura de la vuelta: cada 3 vueltas (3, 6, 9…), por turno. Solo las simétricas, que no cambian
 * de luchador ni dejan a nadie con un tercio de vida (sin Espejo, Ruleta ni Muerte súbita).
 * El Especial infinito entra a menudo: da un respiro, porque los especiales no suben con la pegada.
 */
export const LOCURAS_VUELTA = ['cabezones', 'lunar', 'energia', 'hielo', 'jamones', 'turbo'];
export function locuraDe(v) {
  if (v < 3 || v % 3) return null;
  const id = LOCURAS_VUELTA[(v / 3 - 1) % LOCURAS_VUELTA.length];
  return LOCURAS.find((l) => l.id === id) || null;
}

/**
 * Premio por vencer al jefe en la vuelta `v`. La vuelta 1 sigue igual (épico la primera vez, oro después).
 * Desde la 2, la primera vez: oro (2–3) o épico (4+) y 100 + 50·k monedas, con tope 600 (vuelta 11).
 * Repetir una vuelta: oro y 50 + 15·k, con tope 200.
 */
export function premioVuelta(v, primera) {
  if (v <= 1) return primera ? PREMIO_FINAL.primera : PREMIO_FINAL.siguientes;
  const k = v - 1;
  return primera ? { cofre: v >= 4 ? 'epico' : 'oro', monedas: Math.min(600, 100 + 50 * k) } : { cofre: 'oro', monedas: Math.min(200, 50 + 15 * k) };
}

/** Vuelta más alta con la que se puede empezar: la siguiente a la mejor completada. */
export const vueltaAbierta = () => Math.min(VUELTA_TOPE, (progreso.get().arcade.vueltaMax || 0) + 1);

/** Copia del rival endurecida para la vuelta (misma id: solo cambian vida y pegada). */
function harden(cfg, vuelta, boss) {
  if (vuelta <= 1) return cfg;
  const h = dureza(vuelta);
  const s = cfg.stats || {};
  return {
    ...cfg,
    stats: { ...s, health: Math.round((s.health || 100) * (boss ? h.vidaJefe : h.vida)), power: +((s.power || 1) * (boss ? h.pegadaJefe : h.pegada)).toFixed(3) },
  };
}

let run = null; // { me, ladder: [cfg], idx, continues, vuelta, caido }

export const current = () => run;

/** Empieza una escalera nueva con este luchador propio, en la vuelta indicada (si está abierta). */
export function startRun(me, vuelta = 1) {
  const v = Math.max(1, Math.min(vueltaAbierta(), vuelta | 0));
  const others = ROSTER.filter((c) => c.id !== me.id).sort(() => Math.random() - 0.5).slice(0, 8);
  run = { me, ladder: [...others.map((c) => harden(c, v, false)), harden(BOSS, v, true)], idx: 0, continues: CONTINUES, over: false, won: false, vuelta: v, caido: false };
  progreso.mutate((d) => {
    d.arcade.partidas++;
    d.arcade.escalera = null;
  });
  return run;
}

/** ¿Hay una escalera a medias? Hasta el primer combate no se guarda (aún se puede cambiar). */
export const saved = () => !!progreso.get().arcade.escalera;

function save() {
  progreso.mutate((d) => {
    d.arcade.escalera = { me: run.me.id, rivales: run.ladder.map((c) => c.id), idx: run.idx, continues: run.continues, vuelta: run.vuelta, caido: run.caido };
  });
}

/** Recupera la escalera guardada. null si no hay o si ya no se puede rehacer. */
export function resume() {
  const e = progreso.get().arcade.escalera;
  if (!e) return null;
  const find = (id) => (id === BOSS.id ? BOSS : PLANTILLA.find((c) => c.id === id));
  const me = find(e.me);
  const rivals = e.rivales.map(find);
  // personaje que ya no existe, o caído sin continuaciones: se descarta
  if (!me || rivals.includes(undefined) || (e.caido && !e.continues)) {
    endRun();
    return null;
  }
  run = { me, ladder: rivals.map((c) => harden(c, e.vuelta, c === BOSS)), idx: e.idx, continues: e.continues, vuelta: e.vuelta, caido: e.caido };
  return run;
}

/**
 * Empieza un combate de la escalera. Queda apuntado como perdido hasta que haya resultado: salir o
 * cerrar el juego a medias cuenta como derrota.
 */
export function fight() {
  if (!run || run.caido) return false;
  run.caido = true;
  save();
  return true;
}

/** Empate: se repite el combate sin penalización. */
export function draw() {
  if (!run) return;
  run.caido = false;
  save();
}

export const rival = () => run?.ladder[run.idx];
export const level = () => (run?.vuelta > 1 ? 2 : NIVELES[run?.idx ?? 0]);
export const isBoss = () => run && run.idx === run.ladder.length - 1;
export const vuelta = () => run?.vuelta ?? 1;
/** Locura de la vuelta en curso (o null). */
export const locura = () => (run ? locuraDe(run.vuelta) : null);

/**
 * Resultado de un combate del arcade.
 * @returns { siguiente } si queda escalera, { campeon, premio } al vencer al jefe, { perdido } al perder
 */
export function result(win) {
  if (!run) return null;
  if (!win) {
    const puedeSeguir = run.continues > 0;
    // sin continuaciones se acabó la escalera: no queda nada que guardar
    if (!puedeSeguir) progreso.mutate((d) => (d.arcade.escalera = null));
    return { perdido: true, puedeSeguir };
  }
  run.caido = false;
  const reached = run.idx + 1;
  progreso.mutate((d) => (d.arcade.mejor = Math.max(d.arcade.mejor, reached)));
  if (run.idx < run.ladder.length - 1) {
    run.idx++;
    save();
    return { siguiente: true };
  }
  run.over = run.won = true;
  const v = run.vuelta;
  const a = progreso.get().arcade;
  const first = v <= 1 ? !a.completado : v > (a.vueltaMax || 0);
  const premio = premioVuelta(v, first);
  progreso.mutate((d) => {
    d.arcade.completado = true;
    d.arcade.escalera = null;
    d.arcade.vueltaMax = Math.max(d.arcade.vueltaMax || 0, v);
    d.monedas += premio.monedas;
    d.monedasTotal += premio.monedas;
  });
  return { campeon: true, premio, primera: first, vuelta: v, otra: v < VUELTA_TOPE ? v + 1 : 0 };
}

/** Seguir tras perder (anuncio «continuar»): el mismo rival otra vez. */
export function useContinue() {
  if (!run || run.continues <= 0) return false;
  run.continues--;
  run.caido = false;
  save();
  return true;
}

/** Descarta la escalera, también la guardada. */
export function endRun() {
  run = null;
  progreso.mutate((d) => (d.arcade.escalera = null));
}
