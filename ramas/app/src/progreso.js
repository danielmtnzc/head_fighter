// Progreso del jugador guardado en el dispositivo: monedas, estadísticas, rachas y topes diarios.
// Único módulo que toca localStorage. JSON con versión; tolera datos viejos, rotos o ausentes y
// sigue en memoria si el navegador bloquea el almacenamiento. No afecta a la simulación ni al online.
// Plan y economía: docs/claude/plan-enganche.md.

import { limpiarFicha } from './characters/piezas.js';
import { tr } from './i18n/index.js';

// Las ramas de prueba (…/ramas/<rama>/) comparten dominio con la web de los amigos (main y progreso):
// cada una guarda aparte, partiendo de una copia, para que un guardado más nuevo no les afecte.
const MAIN_KEY = 'hf.progreso';
const branch = globalThis.location?.pathname.match(/\/ramas\/([^/]+)\//)?.[1];
const KEY = branch && branch !== 'progreso' ? `${MAIN_KEY}.${branch}` : MAIN_KEY;
export const VERSION = 5;

/** Monedas por combate. Ver la tabla de docs/claude/plan-enganche.md. */
export const REWARDS = {
  local: { victoria: [5, 10, 20], derrota: [2, 3, 5] }, // por dificultad: fácil, normal, difícil
  online: { victoria: 20, derrota: 6 },
  remate: 5,
  perfecta: 10,
  rachaPaso: 2, // por cada victoria seguida desde la 2.ª
  rachaMax: 10,
  primeraDelDia: 50,
};

/** Racha mínima que se puede salvar con un anuncio al perderla. */
export const RACHA_SALVABLE = 3;

const blankMode = () => ({ partidas: 0, victorias: 0, derrotas: 0, empates: 0, abandonos: 0, remates: 0, perfectas: 0 });

function blank() {
  return {
    v: VERSION,
    creado: today(),
    monedas: 0,
    monedasTotal: 0, // ganadas en total (no baja al gastar)
    local: { ...blankMode(), porNivel: [0, 1, 2].map(() => ({ partidas: 0, victorias: 0 })) },
    online: blankMode(),
    racha: { local: { actual: 0, mejor: 0 }, online: { actual: 0, mejor: 0 } },
    personajes: {}, // id → { partidas, victorias, mxp } con él como luchador propio (mxp: puntos de maestría)
    dia: blankDay(),
    anuncios: { vistos: 0 },
    // v2: colección (src/coleccion.js)
    semilla: 1 + Math.floor(Math.random() * 2 ** 30), // azar propio del jugador (orden del ciclo de cofres, retos)
    nivel: 1,
    xp: 0, // dentro del nivel actual
    fichas: {}, // id → fichas sin gastar
    desbloqueados: {}, // id → 1 (además de los iniciales)
    objetivo: '', // bloqueado elegido: los cofres le dan fichas hasta desbloquearlo
    compras: {}, // 'id:atuendo' → 1
    equipado: {}, // id → atuendo puesto
    cofres: { huecos: [0, 1, 2, 3].map(() => ({ tipo: '', abre: 0 })), ciclo: 0, gratis: 0, remates: 0, curso: { tipo: '', abre: 0 } }, // curso: el que se está abriendo, fuera de los huecos
    arcade: { mejor: 0, completado: false, partidas: 0, vueltaMax: 0, escalera: null }, // vueltaMax: la vuelta (ascensión) más alta completada; escalera: la que está a medias
    // v3: escalera de trofeos, temporada y personalización (src/escalera.js, src/coleccion.js)
    trofeos: 0,
    trofeosMax: 0,
    camino: 0, // tramos del camino de trofeos ya cobrados (del primero en adelante)
    temporada: { id: '', puntos: 0, cobrados: 0 }, // pase de la temporada en curso (niveles ya cobrados)
    accesorio: {}, // id → accesorio puesto
    entrada: {}, // id → entrada puesta (clave de ENTRANCES)
    // v4: ascensión del arcade (arcade.vueltaMax) y luchador del inicio
    inicio: '', // id del luchador elegido para el inicio ('' = el más usado)
    // v5: ficha del luchador propio (characters/piezas.js)
    luchador: limpiarFicha(),
    ajustes: { silencio: false, analitica: '', cuenta: false, copia: false, base: 0, intento: 0, nombre: '', ocultos: '', reloj: '' }, // del dispositivo: no viajan en la copia (src/cuenta.js)
  };
}

/** Lo que vuelve a empezar cada día. */
function blankDay() {
  return {
    fecha: today(),
    primeraVictoria: false,
    visto: false, // ya se ha entrado hoy en HOY (quita el aviso de «nuevo» del botón)
    anuncios: {},
    retos: [],
    cambios: 0,
    locura: { victorias: 0, cobrado: false },
    ruleta: 0, // tiradas de hoy
    tienda: {}, // ofertas compradas hoy
    vendido: {}, // oferta comprada → qué artículo era (para seguir enseñándolo)
  };
}

/** Fecha local AAAA-MM-DD: los topes diarios cambian a medianoche del móvil. */
export function today(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ------------------------------------------------------------ carga tolerante
const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);
const count = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

/** Copia un objeto de claves libres: solo claves válidas y valores que `val` acepte (lo falso se descarta). */
function dyn(src, val, keyRe = /^[\w-]{1,32}$/) {
  const out = {};
  if (!isObj(src)) return out;
  for (const [k, v] of Object.entries(src)) {
    const x = keyRe.test(k) ? val(v) : null;
    if (x) out[k] = x;
  }
  return out;
}

/**
 * Rellena `def` con lo que haya en `src` del mismo tipo. Los números se sanean (enteros ≥ 0); lo que
 * falte o no cuadre se queda con el valor por defecto. Los objetos de `dyn` admiten claves nuevas.
 */
function fill(def, src) {
  if (!isObj(src)) return def;
  for (const k of Object.keys(def)) {
    const d = def[k];
    const s = src[k];
    if (typeof d === 'number') def[k] = count(s);
    else if (typeof d === 'boolean') def[k] = s === true;
    else if (typeof d === 'string') def[k] = typeof s === 'string' ? s : d;
    else if (Array.isArray(d)) def[k] = d.map((x, i) => (isObj(x) ? fill(x, Array.isArray(s) ? s[i] : null) : x));
    else if (isObj(d)) def[k] = fill(d, s);
  }
  return def;
}

/** Migraciones: `MIGRATIONS[n]` pasa un guardado de la versión n a la n+1. */
const MIGRATIONS = {
  1: (d) => ({ ...d, v: 2 }), // v2 solo añade campos: los pone `fill` con sus valores por defecto
  2: (d) => ({ ...d, v: 3 }), // v3 también
  // v4: ascensión del arcade y luchador del inicio; quien ya lo había completado tiene hecha la vuelta 1
  3: (d) => ({ ...d, v: 4, arcade: { ...(d.arcade || {}), vueltaMax: d.arcade?.completado === true ? 1 : 0 } }),
  4: (d) => ({ ...d, v: 5 }), // v5 solo añade el luchador propio
};

let persist = true; // false si localStorage no funciona (o el guardado es de una versión futura): se sigue en memoria

function normalize(raw) {
  let data = raw;
  if (!isObj(data)) return blank();
  let v = count(data.v) || 1;
  if (v > VERSION) {
    // guardado de una versión más nueva (p. ej. abriendo una rama vieja): no se toca, se juega en memoria
    persist = false;
    return blank();
  }
  while (v < VERSION) data = MIGRATIONS[v++]?.(data) ?? data;
  const out = fill(blank(), data);
  // claves libres (id de personaje, punto de anuncio…): se copian saneadas
  out.personajes = dyn(data.personajes, (c) => isObj(c) && { partidas: count(c.partidas), victorias: count(c.victorias), mxp: count(c.mxp) });
  out.dia.anuncios = dyn(data.dia?.anuncios, count);
  out.fichas = dyn(data.fichas, count);
  out.desbloqueados = dyn(data.desbloqueados, (n) => (n ? 1 : 0));
  out.compras = dyn(data.compras, (n) => (n ? 1 : 0), /^[\w-]{1,32}:[\w-]{1,32}$/);
  const idStr = (s) => (typeof s === 'string' && /^[\w-]{1,32}$/.test(s) ? s : null);
  out.equipado = dyn(data.equipado, idStr);
  out.accesorio = dyn(data.accesorio, idStr);
  out.entrada = dyn(data.entrada, idStr);
  out.inicio = idStr(data.inicio) || '';
  out.objetivo = idStr(data.objetivo) || '';
  out.luchador = limpiarFicha(data.luchador);
  out.arcade.escalera = ladder(data.arcade?.escalera, idStr);
  out.dia.tienda = dyn(data.dia?.tienda, (n) => (n ? 1 : 0));
  out.dia.vendido = dyn(data.dia?.vendido, (s) => (typeof s === 'string' && /^[\w:-]{1,65}$/.test(s) ? s : null));
  out.dia.retos = Array.isArray(data.dia?.retos)
    ? data.dia.retos.slice(0, 3).filter((r) => isObj(r) && typeof r.id === 'string').map((r) => ({ id: r.id.slice(0, 40), n: count(r.n), cobrado: r.cobrado === true, cambios: count(r.cambios) }))
    : [];
  // guardados anteriores: el que estaba en cuenta atrás seguía en su hueco
  const { huecos, curso } = out.cofres;
  const enMarcha = huecos.filter((h) => h.tipo && h.abre).sort((a, b) => b.abre - a.abre)[0];
  if (!curso.tipo && enMarcha) {
    Object.assign(curso, enMarcha);
    Object.assign(enMarcha, { tipo: '', abre: 0 });
  }
  huecos.sort((a, b) => !a.tipo - !b.tipo); // seguidos desde el primero, en su orden
  out.nivel = Math.max(1, out.nivel);
  out.semilla ||= 1 + Math.floor(Math.random() * 2 ** 30);
  out.v = VERSION;
  return out;
}

/** Escalera del arcade a medias (src/arcade.js), o null si falta o no cuadra. */
function ladder(e, idStr) {
  if (!isObj(e) || !idStr(e.me) || !Array.isArray(e.rivales) || e.rivales.length !== 9 || !e.rivales.every(idStr)) return null;
  const idx = count(e.idx);
  if (idx >= e.rivales.length) return null;
  return { me: e.me, rivales: [...e.rivales], idx, continues: count(e.continues), vuelta: count(e.vuelta) || 1, caido: e.caido === true };
}

function read() {
  try {
    const text = localStorage.getItem(KEY) ?? localStorage.getItem(MAIN_KEY);
    return normalize(text ? JSON.parse(text) : null);
  } catch {
    // bloqueado (modo privado, permisos) o JSON roto
    try {
      localStorage.getItem(KEY);
    } catch {
      persist = false;
    }
    return blank();
  }
}

let data = read();

function save() {
  if (!persist) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    persist = false;
  }
}

/** Cambia de día si hace falta: primera victoria y topes de anuncios vuelven a empezar. */
function rollDay() {
  const t = today();
  if (data.dia.fecha === t) return;
  data.dia = blankDay();
  save();
}

// ------------------------------------------------------------ lectura
/** Datos actuales (solo lectura: para cambiarlos, las funciones de abajo). */
export function get() {
  rollDay();
  return data;
}

export const isPersistent = () => persist;

/** Cambia los datos con `fn(data)` y guarda. Lo usan los módulos de colección, arcade y retos. */
export function mutate(fn) {
  rollDay();
  const r = fn(data);
  save();
  return r;
}

/** Trofeos que dice el servidor: son los del camino. Lo ya alcanzado (`trofeosMax`) no se pierde. */
export function setTrofeos(n, max = 0) {
  if (!Number.isFinite(n)) return;
  mutate((d) => {
    d.trofeos = Math.max(0, Math.round(n));
    d.trofeosMax = Math.max(d.trofeosMax, d.trofeos, Math.round(max) || 0);
  });
}

/** Estado completo, para deshacer un registro si el resultado de un combate cambia después. */
export const snapshot = () => JSON.stringify(data);
export function restore(snap) {
  try {
    data = normalize(JSON.parse(snap));
    save();
  } catch {
    /* instantánea rota: se deja como está */
  }
}

// ------------------------------------------------------------ combates
/**
 * Registra un combate propio y da sus monedas.
 * @param {{ modo: 'local'|'online', nivel?: number, yo: string, rival?: string,
 *   resultado: 'victoria'|'derrota'|'empate', motivo?: string, remate?: boolean, perfecta?: boolean }} c
 * @returns el premio: { modo, monedas, desglose: [{ texto, monedas }], racha, rachaAntes, rachaPerdida, abandono }
 */
export function recordMatch(c) {
  rollDay();
  const modo = c.modo === 'online' ? 'online' : 'local';
  const st = data[modo];
  const racha = data.racha[modo];
  const abandono = c.motivo === 'abandono' && c.resultado === 'derrota';
  const rachaAntes = racha.actual;
  st.partidas++;
  const me = (data.personajes[c.yo] ||= { partidas: 0, victorias: 0, mxp: 0 });
  me.partidas++;
  const lvl = modo === 'local' ? data.local.porNivel[Math.max(0, Math.min(2, c.nivel | 0))] : null;
  if (lvl) lvl.partidas++;

  const desglose = [];
  const add = (texto, monedas) => monedas > 0 && desglose.push({ texto, monedas });
  const lv = Math.max(0, Math.min(2, c.nivel | 0));
  if (c.resultado === 'victoria') {
    st.victorias++;
    me.victorias++;
    if (lvl) lvl.victorias++;
    racha.actual++;
    racha.mejor = Math.max(racha.mejor, racha.actual);
    add(tr('datos.premio.victoria'), modo === 'online' ? REWARDS.online.victoria : REWARDS.local.victoria[lv]);
    if (c.remate) {
      st.remates++;
      add(tr('datos.premio.remate'), REWARDS.remate);
    }
    if (c.perfecta) {
      st.perfectas++;
      add(tr('datos.premio.perfecta'), REWARDS.perfecta);
    }
    if (racha.actual >= 2) add(tr('datos.premio.racha', { n: racha.actual }), Math.min(REWARDS.rachaMax, (racha.actual - 1) * REWARDS.rachaPaso));
    if (!data.dia.primeraVictoria) {
      data.dia.primeraVictoria = true;
      add(tr('datos.premio.primera'), REWARDS.primeraDelDia);
    }
  } else if (c.resultado === 'derrota') {
    st.derrotas++;
    if (abandono) st.abandonos++;
    racha.actual = 0;
    if (!abandono) add(tr('datos.premio.derrota'), modo === 'online' ? REWARDS.online.derrota : REWARDS.local.derrota[lv]);
  } else {
    st.empates++;
    const win = modo === 'online' ? REWARDS.online.victoria : REWARDS.local.victoria[lv];
    add(tr('datos.premio.empate'), Math.ceil(win / 2));
  }
  const monedas = desglose.reduce((s, d) => s + d.monedas, 0);
  data.monedas += monedas;
  data.monedasTotal += monedas;
  save();
  return {
    modo,
    monedas,
    desglose,
    racha: racha.actual,
    rachaAntes,
    rachaPerdida: c.resultado === 'derrota' && rachaAntes >= RACHA_SALVABLE,
    abandono,
  };
}

/** Recompensa del anuncio «x2»: vuelve a dar las monedas de ese combate. */
export function doubleReward(premio) {
  if (!premio || premio.doblado || premio.monedas <= 0) return false;
  premio.doblado = true;
  data.monedas += premio.monedas;
  data.monedasTotal += premio.monedas;
  save();
  return true;
}

/** Recompensa del anuncio «Salvar racha»: la racha vuelve a donde estaba antes de perder. */
export function saveStreak(premio) {
  if (!premio?.rachaPerdida || premio.rachaSalvada) return false;
  const racha = data.racha[premio.modo];
  // solo si no se ha jugado otro combate desde entonces
  if (racha.actual !== 0) return false;
  premio.rachaSalvada = true;
  racha.actual = premio.rachaAntes;
  save();
  return true;
}

// ------------------------------------------------------------ anuncios
export function adsToday(point) {
  rollDay();
  return data.dia.anuncios[point] || 0;
}
export function adsTodayTotal() {
  rollDay();
  return Object.values(data.dia.anuncios).reduce((s, n) => s + n, 0);
}
export function countAd(point) {
  rollDay();
  data.dia.anuncios[point] = (data.dia.anuncios[point] || 0) + 1;
  data.anuncios.vistos++;
  save();
}

/**
 * Progreso nuevo de invitado, al cerrar sesión: el de la cuenta no pasa a la siguiente. Se quedan los ajustes
 * del dispositivo (con `ajustes` encima) y el día, para que salir no reinicie los topes de anuncios ni los premios diarios.
 */
export function empezarDeCero(ajustes) {
  data = { ...blank(), dia: data.dia, ajustes: { ...data.ajustes, ...ajustes } };
  save();
}

/** Sin nada jugado ni ganado: lo que queda tras cerrar sesión. */
export function esNuevo() {
  const d = get();
  return d.nivel === 1 && d.xp === 0 && d.monedasTotal === 0 && d.local.partidas === 0 && d.online.partidas === 0;
}

// para depurar desde la consola: HF.progreso
export function reset() {
  data = blank();
  save();
}
