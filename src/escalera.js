// Escalera de trofeos, camino con premios y arenas, pase de temporada y eventos con calendario.
// Todo local y sin servidor: los trofeos viven en localStorage (se pueden editar; vale mientras no
// haya ranking público, ver plan-enganche.md). No toca la simulación ni el protocolo online.
import * as progreso from './progreso.js';
import { STAGES } from './stages/index.js';
import { BETA_TODO_ABIERTO } from './coleccion.js';

// ------------------------------------------------------------ trofeos por combate
/** Trofeos que se ganan o pierden. Local por dificultad (fácil, normal, difícil). */
export const TROFEOS = {
  local: { victoria: [8, 15, 22], derrota: [4, 8, 12] },
  online: { victoria: 30, derrota: 20 },
  arcade: { victoria: 15, jefe: 40, derrota: 10, vuelta: 0.1 }, // ascensión: +10 % de trofeos al ganar por cada vuelta por encima de la 1.ª (tope ×2, desde la vuelta 11)
};

/**
 * Camino de trofeos: cada tramo da su premio una vez. Las arenas son escenarios: hasta tenerlos, no
 * salen en los combates locales ni contra el bot (online con una persona sale el que toque a los dos).
 * `suelo`: al llegar a una arena ya no se baja de su marca.
 */
export const CAMINO = [
  { trofeos: 50, premio: { tipo: 'cofre', cofre: 'plata' } },
  { trofeos: 100, premio: { tipo: 'arena', arena: 'playa' } },
  { trofeos: 160, premio: { tipo: 'monedas', n: 200 } },
  { trofeos: 230, premio: { tipo: 'personaje' } },
  { trofeos: 300, premio: { tipo: 'arena', arena: 'discoteca' } },
  { trofeos: 400, premio: { tipo: 'cofre', cofre: 'oro' } },
  { trofeos: 500, premio: { tipo: 'accesorio', accesorio: 'cinta-oro' } },
  { trofeos: 620, premio: { tipo: 'arena', arena: 'feria' } },
  { trofeos: 750, premio: { tipo: 'personaje' } },
  { trofeos: 900, premio: { tipo: 'cofre', cofre: 'epico' } },
  { trofeos: 1050, premio: { tipo: 'arena', arena: 'nevada' } },
  { trofeos: 1250, premio: { tipo: 'monedas', n: 600 } },
  { trofeos: 1500, premio: { tipo: 'cofre', cofre: 'epico' } },
  { trofeos: 2000, premio: { tipo: 'accesorio', accesorio: 'gafas-oro' } },
];
/** Arenas de inicio (siempre abiertas). */
export const ARENAS_INICIALES = ['azotea', 'estadio'];

export const arenaName = (id) => STAGES.find((s) => s.id === id)?.name ?? id;

/** Arenas abiertas: las iniciales y las de los tramos cobrados o alcanzados. */
export function arenas() {
  // En la beta todo está abierto (import circular con coleccion.js: solo se usa al llamar, no al cargar)
  if (BETA_TODO_ABIERTO) return STAGES.map((s) => s.id);
  const d = progreso.get();
  const open = [...ARENAS_INICIALES];
  for (const t of CAMINO) if (t.premio.tipo === 'arena' && d.trofeosMax >= t.trofeos) open.push(t.premio.arena);
  return open;
}

/** Escenario para un combate local o contra el bot: uno de tus arenas, sin repetir el anterior. */
let lastStage = null;
export function arenaStage() {
  const open = arenas();
  let list = STAGES.filter((s) => open.includes(s.id) && s !== lastStage);
  if (!list.length) list = STAGES.filter((s) => open.includes(s.id));
  lastStage = list[Math.floor(Math.random() * list.length)] || STAGES[0];
  return lastStage;
}

/** Suelo: la marca de la última arena alcanzada. */
export function floor() {
  const max = progreso.get().trofeosMax;
  let f = 0;
  for (const t of CAMINO) if (t.premio.tipo === 'arena' && max >= t.trofeos) f = t.trofeos;
  return f;
}

/** Tramos ya alcanzados sin cobrar. */
export const pendingRoad = () => CAMINO.filter((t, i) => i >= progreso.get().camino && progreso.get().trofeosMax >= t.trofeos).length;

/** Trofeos por ganar un combate del arcade en esta vuelta, sin evento. */
function arcadeBase(jefe, vuelta = 1) {
  const base = jefe ? TROFEOS.arcade.jefe : TROFEOS.arcade.victoria;
  return vuelta > 1 ? Math.round(base * (1 + TROFEOS.arcade.vuelta * (Math.min(11, vuelta) - 1))) : base;
}

/** Lo que se ganaría ahora mismo (con el evento del día), para enseñarlo antes del combate. */
export function arcadeTrofeos(jefe, vuelta) {
  const ev = eventBonus();
  const n = arcadeBase(jefe, vuelta);
  return ev.trofeos && ev.aplica({ arcade: true, jefe, vuelta, resultado: 'victoria' }) ? Math.round(n * ev.trofeos) : n;
}

/**
 * Cambia los trofeos tras un combate (dentro de progreso.mutate). Añade al premio `trofeos` (+/-),
 * `trofeosAhora` y `arenaNueva`.
 */
export function applyTrophies(d, c, premio) {
  const ev = eventBonus();
  let delta = 0;
  const lv = Math.max(0, Math.min(2, c.nivel | 0));
  if (c.arcade) delta = c.resultado === 'victoria' ? arcadeBase(c.jefe, c.vuelta) : c.resultado === 'derrota' ? -TROFEOS.arcade.derrota : 0;
  else if (c.modo === 'online') delta = c.resultado === 'victoria' ? TROFEOS.online.victoria : c.resultado === 'derrota' ? -TROFEOS.online.derrota : 0;
  else delta = c.resultado === 'victoria' ? TROFEOS.local.victoria[lv] : c.resultado === 'derrota' ? -TROFEOS.local.derrota[lv] : 0;
  if (delta > 0 && ev.trofeos && ev.aplica(c)) delta = Math.round(delta * ev.trofeos);
  const before = d.trofeos;
  const beforeArenas = arenas().length;
  d.trofeos = Math.max(floor(), d.trofeos + delta);
  d.trofeosMax = Math.max(d.trofeosMax, d.trofeos);
  premio.trofeos = d.trofeos - before;
  premio.trofeosAhora = d.trofeos;
  premio.arenaNueva = arenas().length > beforeArenas ? arenas().at(-1) : null;
  // pase de temporada: puntos por jugar (más por ganar)
  seasonSync(d);
  if (!premio.abandono) d.temporada.puntos += c.resultado === 'victoria' ? 10 : 3;
}

// ------------------------------------------------------------ nivel del bot
/** Nivel de la CPU del bot de «Buscar partida» según tus trofeos (con un poco de azar). */
export function botLevel() {
  const t = progreso.get().trofeos;
  const base = t < 150 ? 0 : t < 600 ? 1 : 2;
  const r = Math.random();
  return Math.max(0, Math.min(2, base + (r < 0.2 ? -1 : r > 0.85 ? 1 : 0)));
}

// ------------------------------------------------------------ temporadas
/** Temporadas de 28 días desde el lunes 5 de enero de 2026, con tema propio. Los trofeos no se reinician. */
const EPOCH = Date.UTC(2026, 0, 5);
const SEASON_DAYS = 28;
export const TEMAS = [
  { nombre: 'TEMPORADA DEL BOTIJO', color: '#2ec4b6', accesorio: 'cinta-botijo' },
  { nombre: 'TEMPORADA DE LA VERBENA', color: '#ff3d5a', accesorio: 'cinta-verbena' },
  { nombre: 'TEMPORADA DEL JAMÓN', color: '#c0392b', accesorio: 'cinta-jamon' },
  { nombre: 'TEMPORADA DE LA SIERRA', color: '#9ad1f5', accesorio: 'cinta-sierra' },
];
export const PASE_NIVELES = 20;
export const PASE_PUNTOS = 50; // puntos por nivel del pase

function dayIndex(date = new Date()) {
  const local = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((local - EPOCH) / 86400000);
}

export function season(date = new Date()) {
  const n = Math.max(0, Math.floor(dayIndex(date) / SEASON_DAYS));
  const tema = TEMAS[n % TEMAS.length];
  const left = SEASON_DAYS - (dayIndex(date) - n * SEASON_DAYS);
  return { id: `t${n + 1}`, numero: n + 1, ...tema, diasQuedan: left };
}

/** Al empezar una temporada nueva, el pase vuelve a cero (los trofeos no). */
function seasonSync(d) {
  const s = season();
  if (d.temporada.id !== s.id) d.temporada = { id: s.id, puntos: 0, cobrados: 0 };
}

/** Premio de cada nivel del pase (1–20). El último, el accesorio de la temporada. */
export function passReward(nivel) {
  if (nivel === PASE_NIVELES) return { tipo: 'accesorio', accesorio: season().accesorio };
  if (nivel % 5 === 0) return { tipo: 'cofre', cofre: nivel >= 15 ? 'epico' : 'oro' };
  if (nivel % 2 === 0) return { tipo: 'cofre', cofre: 'plata' };
  return { tipo: 'monedas', n: 50 + nivel * 10 };
}

export function passState() {
  progreso.mutate(seasonSync);
  const t = progreso.get().temporada;
  return { ...season(), puntos: t.puntos, nivel: Math.min(PASE_NIVELES, Math.floor(t.puntos / PASE_PUNTOS)), cobrados: t.cobrados };
}
export const pendingPass = () => {
  const p = passState();
  return Math.max(0, p.nivel - p.cobrados);
};

// ------------------------------------------------------------ eventos con calendario fijo
/**
 * Eventos: se calculan con la fecha, sin servidor. `trofeos`/`monedas`: multiplicador para los
 * combates a los que `aplica`.
 */
export const EVENTOS = [
  { id: 'navidad', nombre: 'NAVIDAD EN LA SIERRA', texto: 'Trofeos x1,5 en todos los combates.', color: '#9ad1f5', cuando: (d) => (d.getMonth() === 11 && d.getDate() >= 20) || (d.getMonth() === 0 && d.getDate() <= 6), trofeos: 1.5, aplica: () => true },
  { id: 'finde', nombre: 'FINDE LOCO', texto: 'La Locura del día da el doble de trofeos.', color: '#c77dff', cuando: (d) => [0, 5, 6].includes(d.getDay()), trofeos: 2, aplica: (c) => c.locura },
  { id: 'arcade', nombre: 'MIÉRCOLES DE ARCADE', texto: 'El arcade da el doble de trofeos.', color: '#ff3d5a', cuando: (d) => d.getDay() === 3, trofeos: 2, aplica: (c) => c.arcade },
  { id: 'online', nombre: 'MARTES ONLINE', texto: 'Online, +50 % de trofeos.', color: '#7df9ff', cuando: (d) => d.getDay() === 2, trofeos: 1.5, aplica: (c) => c.modo === 'online' },
];
const NONE = { trofeos: 0, aplica: () => false };

/** Evento de hoy (el primero que toque: Navidad manda sobre los semanales). */
export const todayEvent = (date = new Date()) => EVENTOS.find((e) => e.cuando(date)) || null;
const eventBonus = () => todayEvent() || NONE;
