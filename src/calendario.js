// Semanas y temporadas, en UTC. Lo usan el juego y el Worker: sin DOM ni dependencias.
// La semana empieza el lunes; la temporada son 4 semanas seguidas.
const WEEK0 = Date.UTC(2026, 0, 5); // lunes
const DAY_MS = 86400_000;
export const SEMANAS_TEMPORADA = 4;

export const dia = (ms) => Math.floor(ms / DAY_MS);
export const semana = (ms) => Math.floor((ms - WEEK0) / (7 * DAY_MS));
export const temporada = (ms) => Math.floor(semana(ms) / SEMANAS_TEMPORADA);
/** Primera semana de una temporada. */
export const inicioTemporada = (n) => n * SEMANAS_TEMPORADA;
/** Instante en que acaba la temporada en curso (lunes a las 00:00). */
export const finTemporada = (ms) => WEEK0 + inicioTemporada(temporada(ms) + 1) * 7 * DAY_MS;
