// Camino con premios y arenas, pase de temporada y eventos con calendario.
// El camino va por los trofeos del servidor (worker/src/liga.js): `trofeos` y `trofeosMax` del guardado
// se copian de él (progreso.setTrofeos) y el móvil no los suma. Aquí solo se suman los puntos del pase,
// y solo en online y arcade: JUGAR es entrenamiento y no da puntos.
import * as progreso from './progreso.js';
import { ahora } from './reloj.js';
import { temporada, finTemporada } from './calendario.js';
import { STAGES } from './stages/index.js';
import { BETA_TODO_ABIERTO } from './coleccion.js';
import { tr } from './i18n/index.js';

// ------------------------------------------------------------ trofeos por combate
/** Puntos del pase por combate. Arcade: la ascensión da +10 % al ganar por cada vuelta por encima de la 1.ª (tope ×2, desde la vuelta 11). */
export const PASE = {
  jugar: 3,
  online: { victoria: 10 },
  arcade: { victoria: 15, jefe: 40, vuelta: 0.1 },
};

/**
 * Camino de trofeos: cada tramo da su premio una vez. Las arenas son escenarios: hasta tenerlos, no
 * salen en los combates locales ni contra el bot (online con una persona sale el que toque a los dos).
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

/** Tramos ya alcanzados sin cobrar. */
export const pendingRoad = () => CAMINO.filter((t, i) => i >= progreso.get().camino && progreso.get().trofeosMax >= t.trofeos).length;

/** Puntos del pase por ganar un combate del arcade en esta vuelta, sin evento. */
function arcadeBase(jefe, vuelta = 1) {
  const base = jefe ? PASE.arcade.jefe : PASE.arcade.victoria;
  return vuelta > 1 ? Math.round(base * (1 + PASE.arcade.vuelta * (Math.min(11, vuelta) - 1))) : base;
}

/** Lo que se ganaría ahora mismo (con el evento del día), para enseñarlo antes del combate. */
export function arcadePuntos(jefe, vuelta) {
  const ev = eventBonus();
  const n = arcadeBase(jefe, vuelta);
  return ev.trofeos && ev.aplica({ arcade: true, jefe, vuelta, resultado: 'victoria' }) ? Math.round(n * ev.trofeos) : n;
}

/** Suma los puntos del pase de un combate (dentro de progreso.mutate). Añade al premio `pase`. */
export function applyPase(d, c, premio) {
  seasonSync(d);
  let pase = 0;
  if (!premio.abandono && (c.modo === 'online' || c.arcade)) {
    const win = c.resultado === 'victoria';
    pase = win ? (c.arcade ? arcadeBase(c.jefe, c.vuelta) : PASE.online.victoria) : PASE.jugar;
    const ev = eventBonus();
    if (win && ev.trofeos && ev.aplica(c)) pase = Math.round(pase * ev.trofeos);
  }
  d.temporada.puntos += pase;
  premio.pase = pase;
}

// ------------------------------------------------------------ nivel del bot
/** Nivel de la CPU del bot de «Buscar partida» según tus trofeos (con un poco de azar). Sin perfil, según tu historial online. */
export function botLevel() {
  const { trofeos, ajustes, online } = progreso.get();
  const t = ajustes.cuenta ? trofeos : 30 * online.victorias - 20 * online.derrotas;
  const base = t < 150 ? 0 : t < 600 ? 1 : 2;
  const r = Math.random();
  return Math.max(0, Math.min(2, base + (r < 0.2 ? -1 : r > 0.85 ? 1 : 0)));
}

// ------------------------------------------------------------ temporadas
/** Temporadas de 4 semanas (src/calendario.js), con tema propio, a la hora del servidor (src/reloj.js). El camino no se reinicia. */
export const TEMAS = [
  { nombre: tr('datos.temp.botijo'), color: '#2ec4b6', accesorio: 'cinta-botijo' },
  { nombre: tr('datos.temp.verbena'), color: '#ff3d5a', accesorio: 'cinta-verbena' },
  { nombre: tr('datos.temp.jamon'), color: '#c0392b', accesorio: 'cinta-jamon' },
  { nombre: tr('datos.temp.sierra'), color: '#9ad1f5', accesorio: 'cinta-sierra' },
];
export const PASE_NIVELES = 20;
export const PASE_PUNTOS = 50; // puntos por nivel del pase

export function season(ms = ahora()) {
  const n = Math.max(0, temporada(ms));
  const tema = TEMAS[n % TEMAS.length];
  return { id: `t${n + 1}`, numero: n + 1, ...tema, diasQuedan: Math.ceil((finTemporada(ms) - ms) / 86400_000) };
}

/** Al empezar una temporada nueva, el pase vuelve a cero (el camino no). */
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
  { id: 'navidad', nombre: tr('datos.evento.navidad'), texto: tr('datos.evento.navidadTxt'), color: '#9ad1f5', cuando: (d) => (d.getMonth() === 11 && d.getDate() >= 20) || (d.getMonth() === 0 && d.getDate() <= 6), trofeos: 1.5, aplica: () => true },
  { id: 'finde', nombre: tr('datos.evento.finde'), texto: tr('datos.evento.findeTxt'), color: '#c77dff', cuando: (d) => [0, 5, 6].includes(d.getDay()), trofeos: 1.5, aplica: (c) => c.modo === 'online' || c.arcade },
  { id: 'arcade', nombre: tr('datos.evento.arcade'), texto: tr('datos.evento.arcadeTxt'), color: '#ff3d5a', cuando: (d) => d.getDay() === 3, trofeos: 2, aplica: (c) => c.arcade },
  { id: 'online', nombre: tr('datos.evento.online'), texto: tr('datos.evento.onlineTxt'), color: '#7df9ff', cuando: (d) => d.getDay() === 2, trofeos: 1.5, aplica: (c) => c.modo === 'online' },
];
const NONE = { trofeos: 0, aplica: () => false };

/** Evento de hoy (el primero que toque: Navidad manda sobre los semanales). */
export const todayEvent = (date = new Date()) => EVENTOS.find((e) => e.cuando(date)) || null;
const eventBonus = () => todayEvent() || NONE;
