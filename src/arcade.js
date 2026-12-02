// Modo arcade: 8 rivales de dificultad creciente y El Buitre, el jefe. Solo local.
// La escalera vive en memoria; en el progreso se guarda el mejor puesto y si se ha completado.
import { ROSTER } from './characters/roster.js';
import tanque from './characters/defs/tanque.js';
import * as progreso from './progreso.js';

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
  tagline: 'El jefe de la Quinta. Nadie le ha ganado… todavía.',
  color: '#ffcf40',
  groups: ['quinta'],
  head: { ...tanque.head, size: 1.12, art: { ...tanque.head.art, hairColor: '#222', brows: '#111', extra: ['mustache', 'thickBrows', 'glasses', 'stubble'] } },
  body: { ...tanque.body, shirt: '#1d1d1d', shorts: '#111111', shoes: '#ffcf40', detail: 'trap', detailColor: '#ffcf40', innerColor: '#7a0019', scale: 1.25 },
  stats: { health: 230, speed: 0.95, jump: 0.95, power: 1.25, weight: 1.6 },
  entrance: 'thunder',
};

let run = null; // { me, ladder: [cfg], idx, continues }

export const current = () => run;

/** Empieza una escalera nueva con este luchador propio. */
export function startRun(me) {
  const others = ROSTER.filter((c) => c.id !== me.id).sort(() => Math.random() - 0.5).slice(0, 8);
  run = { me, ladder: [...others, BOSS], idx: 0, continues: CONTINUES, over: false, won: false };
  progreso.mutate((d) => d.arcade.partidas++);
  return run;
}

export const rival = () => run?.ladder[run.idx];
export const level = () => NIVELES[run?.idx ?? 0];
export const isBoss = () => run && run.idx === run.ladder.length - 1;

/**
 * Resultado de un combate del arcade.
 * @returns { siguiente } si queda escalera, { campeon, premio } al vencer al jefe, { perdido } al perder
 */
export function result(win) {
  if (!run) return null;
  if (!win) return { perdido: true, puedeSeguir: run.continues > 0 };
  const reached = run.idx + 1;
  progreso.mutate((d) => (d.arcade.mejor = Math.max(d.arcade.mejor, reached)));
  if (run.idx < run.ladder.length - 1) {
    run.idx++;
    return { siguiente: true };
  }
  run.over = run.won = true;
  const first = !progreso.get().arcade.completado;
  progreso.mutate((d) => {
    d.arcade.completado = true;
    const p = first ? PREMIO_FINAL.primera : PREMIO_FINAL.siguientes;
    d.monedas += p.monedas;
    d.monedasTotal += p.monedas;
  });
  return { campeon: true, premio: first ? PREMIO_FINAL.primera : PREMIO_FINAL.siguientes };
}

/** Seguir tras perder (anuncio «continuar»): el mismo rival otra vez. */
export function useContinue() {
  if (!run || run.continues <= 0) return false;
  run.continues--;
  return true;
}

export function endRun() {
  run = null;
}
