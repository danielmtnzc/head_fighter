// Colección y progresión: personajes bloqueados (con rotación y prueba), atuendos, nivel, maestría y
// cofres. Todo es local y estético: no cambia la simulación online ni el protocolo (los atuendos solo
// se ven en el propio móvil). Economía y decisiones: docs/claude/plan-enganche.md.
import { ROSTER } from './characters/roster.js';
import { ID_PROPIO, LUCHADOR_PROPIO } from './characters/custom.js';
import { PIEZAS, clavePieza } from './characters/piezas.js';
import * as progreso from './progreso.js';
import { applyPase } from './escalera.js';
import { ahora } from './reloj.js';
import { dia } from './calendario.js';
import { tr } from './i18n/index.js';

const params = new URLSearchParams(location.search);

/** Beta entre amigos: todos los personajes abiertos. `?bloqueo=1` prueba el bloqueo de la app. */
export const BETA_TODO_ABIERTO = params.get('bloqueo') !== '1';

/** Los que tiene cualquiera desde el principio (cuando hay bloqueo). */
export const INICIALES = ['rayo', 'brasas', 'tanque', 'chispa', 'nani', 'kalong', 'jd', 'pipo'];
export const PRECIO_PERSONAJE = 2500;
export const FICHAS_PERSONAJE = 30;
/** Parte de las fichas de cada cofre que va al objetivo. */
const PARTE_OBJETIVO = 1 / 4;
/** Fichas de un personaje tuyo: cada una son estos puntos de maestría. */
export const MXP_POR_FICHA = 10;

// ------------------------------------------------------------ azar con semilla (fechas, ciclo)
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** Generador pequeño (mulberry32): mismo resultado para la misma semilla. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const daySeed = (extra = '') => hash(progreso.today() + extra);
function shuffle(list, rnd) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const between = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

// ------------------------------------------------------------ personajes
const owned = (id) => INICIALES.includes(id) || !!progreso.get().desbloqueados[id];

/** Es tuyo para siempre (en la beta, todos). */
export const isUnlocked = (id) => BETA_TODO_ABIERTO || id === ID_PROPIO || owned(id);
/** Los tuyos: de ellos salen las ofertas, las fichas de cofres y ruleta y los retos. */
export const unlockedRoster = () => ROSTER.filter((c) => isUnlocked(c.id));

/** Dos invitados del día, los mismos para todos (sorteo con el día UTC del servidor). Solo valen en el entrenamiento. */
export function rotation() {
  const locked = ROSTER.filter((c) => !INICIALES.includes(c.id)).map((c) => c.id);
  return shuffle(locked, seeded(hash(`invitados${dia(ahora())}`))).slice(0, 2);
}

/** El bloqueado que se está consiguiendo con fichas, o '' (si ya es tuyo, deja de serlo). */
export function target() {
  const id = progreso.get().objetivo;
  return ROSTER.some((c) => c.id === id) && !isUnlocked(id) ? id : '';
}
/** Elige objetivo (tocarlo otra vez lo quita). Las fichas ya ganadas de cada uno se conservan. */
export function toggleTarget(id) {
  if (isUnlocked(id)) return false;
  return progreso.mutate((d) => !!(d.objetivo = d.objetivo === id ? '' : id));
}

let trial = null; // id con prueba de un combate (anuncio «probar»), solo en memoria
export function grantTrial(id) {
  trial = id;
}
/** Se puede usar en un combate: tuyo, en prueba o, solo en el entrenamiento (JUGAR), invitado del día. */
export const canPlay = (id, entrenamiento = false) => isUnlocked(id) || trial === id || (entrenamiento && rotation().includes(id));
export const isTrial = (id) => !isUnlocked(id) && !rotation().includes(id) && trial === id;
/** Empieza un combate con él: la prueba se gasta. */
export function useTrial(id, entrenamiento = false) {
  if (trial === id && !isUnlocked(id) && !(entrenamiento && rotation().includes(id))) trial = null;
}

export function buyCharacter(id) {
  if (isUnlocked(id)) return false;
  return progreso.mutate((d) => {
    if (d.monedas < PRECIO_PERSONAJE) return false;
    d.monedas -= PRECIO_PERSONAJE;
    d.desbloqueados[id] = 1;
    return true;
  });
}

// ------------------------------------------------------------ atuendos (solo se ven en este móvil)
/**
 * Paletas genéricas del cuerpo, válidas para cualquier personaje (no hace falta el visto bueno de
 * cada amigo y escalan con la plantilla). `maestria`: se regala al llegar a ese nivel con él.
 */
export const ATUENDOS = [
  { id: 'clasico', nombre: tr('datos.atuendo.clasico'), precio: 0, body: null },
  { id: 'ninja', nombre: tr('datos.atuendo.ninja'), precio: 600, body: { shirt: '#22222e', shorts: '#22222e', shoes: '#111118', detailColor: '#e0263c' } },
  { id: 'pijama', nombre: tr('datos.atuendo.pijama'), precio: 700, body: { shirt: '#9ad1f5', shorts: '#9ad1f5', shoes: '#f7a8c4', detailColor: '#ffffff' } },
  { id: 'playa', nombre: tr('datos.atuendo.playa'), precio: 800, body: { shirt: '#ff9f1c', shorts: '#2ec4b6', shoes: '#f4e409', detailColor: '#ffffff' } },
  { id: 'seleccion', nombre: tr('datos.atuendo.seleccion'), precio: 1000, body: { shirt: '#c60b1e', shorts: '#1f3a93', shoes: '#111111', detailColor: '#ffc400' } },
  { id: 'neon', nombre: tr('datos.atuendo.neon'), precio: 1500, maestria: 5, body: { shirt: '#ff2bd6', shorts: '#1a1026', shoes: '#39ff14', detailColor: '#39ff14' } },
  { id: 'dorado', nombre: tr('datos.atuendo.dorado'), precio: 0, maestria: 10, body: { shirt: '#ffcf40', shorts: '#b8860b', shoes: '#ffcf40', detailColor: '#fff3a8' } },
];
const atuendo = (id) => ATUENDOS.find((a) => a.id === id);

export function hasOutfit(charId, id) {
  const a = atuendo(id);
  if (!a) return false;
  if (a.id === 'clasico') return true;
  if (a.maestria && mastery(charId).nivel >= a.maestria) return true;
  return !!progreso.get().compras[`${charId}:${id}`];
}

export function buyOutfit(charId, id) {
  const a = atuendo(id);
  if (!a || !a.precio || hasOutfit(charId, id)) return false;
  return progreso.mutate((d) => {
    if (d.monedas < a.precio) return false;
    d.monedas -= a.precio;
    d.compras[`${charId}:${id}`] = 1;
    d.equipado[charId] = id;
    return true;
  });
}

export function equipOutfit(charId, id) {
  if (!hasOutfit(charId, id)) return false;
  progreso.mutate((d) => (d.equipado[charId] = id));
  return true;
}

export const equipped = (charId) => {
  const id = progreso.get().equipado[charId];
  return id && hasOutfit(charId, id) ? id : 'clasico';
};

// ------------------------------------------------------------ accesorios y entradas (de la cuenta)
/**
 * Accesorios de cabeza: añaden un `extra` de los que ya dibuja heads.js, así valen para cualquier
 * cabeza dibujada. Se compran una vez y se ponen a quien se quiera. `origen`: no se venden, se ganan
 * en el camino de trofeos o en el pase de temporada.
 */
export const ACCESORIOS = [
  { id: 'ninguno', nombre: tr('datos.acc.ninguno'), precio: 0 },
  { id: 'gafas', nombre: tr('datos.acc.gafas'), precio: 500, extra: 'glasses' },
  { id: 'cinta', nombre: tr('datos.acc.cinta'), precio: 600, extra: 'headband', art: { extraColor: '#e63946' } },
  { id: 'punto', nombre: tr('datos.acc.punto'), precio: 800, extra: 'sweatband', art: { bandColor: '#3a86ff' } },
  { id: 'gorra', nombre: tr('datos.acc.gorra'), precio: 1200, extra: 'drillCap' },
  { id: 'auricular', nombre: tr('datos.acc.auricular'), precio: 400, extra: 'earbud' },
  { id: 'aro', nombre: 'Aro', precio: 400, extra: 'hoop' },
  { id: 'cinta-oro', nombre: tr('datos.acc.cintaOro'), origen: tr('datos.origen.camino', { n: 500 }), extra: 'sweatband', art: { bandColors: ['#ffcf40', '#fff3a8', '#ffcf40'] } },
  { id: 'gafas-oro', nombre: tr('datos.acc.gafasOro'), origen: tr('datos.origen.camino', { n: 2000 }), extra: 'hexGlasses', art: { frameColor: '#ffcf40' } },
  { id: 'cinta-botijo', nombre: tr('datos.acc.cintaBotijo'), origen: tr('datos.origen.pase'), extra: 'sweatband', art: { bandColors: ['#2ec4b6', '#ffffff', '#2ec4b6'] } },
  { id: 'cinta-verbena', nombre: tr('datos.acc.cintaVerbena'), origen: tr('datos.origen.pase'), extra: 'sweatband', art: { bandColors: ['#ff3d5a', '#ffd23f', '#2fbf71'] } },
  { id: 'cinta-jamon', nombre: tr('datos.acc.cintaJamon'), origen: tr('datos.origen.pase'), extra: 'sweatband', art: { bandColors: ['#c0392b', '#f5d0c5', '#c0392b'] } },
  { id: 'cinta-sierra', nombre: tr('datos.acc.cintaSierra'), origen: tr('datos.origen.pase'), extra: 'sweatband', art: { bandColors: ['#9ad1f5', '#ffffff', '#9ad1f5'] } },
];
/** Entradas alternativas: de la biblioteca de src/entrances/ que no dependen del personaje. */
export const ENTRADAS = [
  { id: 'propia', nombre: 'La suya', precio: 0 },
  { id: 'thunder', nombre: tr('datos.ent.thunder'), precio: 2000 },
  { id: 'wildfire', nombre: tr('datos.ent.wildfire'), precio: 2000 },
  { id: 'crane', nombre: tr('datos.ent.crane'), precio: 2000 },
  { id: 'arcade', nombre: tr('datos.ent.arcade'), precio: 2000 },
  { id: 'portaloo', nombre: tr('datos.ent.portaloo'), precio: 2000 },
  { id: 'spotlight', nombre: tr('datos.ent.spotlight'), precio: 1000 },
];
const accesorio = (id) => ACCESORIOS.find((a) => a.id === id);
const entrada = (id) => ENTRADAS.find((e) => e.id === id);

export const hasAccessory = (id) => id === 'ninguno' || !!progreso.get().compras[`acc:${id}`];
export const hasEntrance = (id) => id === 'propia' || !!progreso.get().compras[`ent:${id}`];
/** Da un accesorio (premio): dentro de progreso.mutate. */
export function giveAccessory(d, id) {
  if (accesorio(id)) d.compras[`acc:${id}`] = 1;
}

/** Compra (si hace falta) y pone un accesorio o una entrada a un personaje. */
export function buyOrEquipExtra(kind, charId, id) {
  const item = kind === 'acc' ? accesorio(id) : entrada(id);
  if (!item) return 'no';
  const has = kind === 'acc' ? hasAccessory(id) : hasEntrance(id);
  if (!has && !item.precio) return 'origen';
  return progreso.mutate((d) => {
    if (!has) {
      if (d.monedas < item.precio) return 'monedas';
      d.monedas -= item.precio;
      d.compras[`${kind}:${id}`] = 1;
    }
    (kind === 'acc' ? d.accesorio : d.entrada)[charId] = id;
    return has ? 'puesto' : 'comprado';
  });
}
export const equippedAccessory = (charId) => {
  const id = progreso.get().accesorio[charId];
  return id && hasAccessory(id) ? id : 'ninguno';
};
export const equippedEntrance = (charId) => {
  const id = progreso.get().entrada[charId];
  return id && hasEntrance(id) ? id : 'propia';
};

const lookCache = new Map();
/**
 * Configuración con atuendo, accesorio y entrada puestos (misma id y estadísticas: solo imagen).
 * Solo para tu lado en local; online se juega con la configuración original.
 */
export function withOutfit(cfg, id = equipped(cfg.id), acc = equippedAccessory(cfg.id), ent = equippedEntrance(cfg.id)) {
  const a = atuendo(id);
  const x = accesorio(acc);
  if (!a?.body && !x?.extra && ent === 'propia') return cfg;
  const key = `${cfg.id}:${id}:${acc}:${ent}`;
  if (!lookCache.has(key)) {
    let look = { ...cfg };
    if (a?.body) look.body = { ...cfg.body, ...a.body };
    // las fotos recortadas no tienen `art`: a ellas no se les pone accesorio
    if (x?.extra && cfg.head.art) {
      const art = cfg.head.art;
      look.head = { ...cfg.head, art: { ...art, ...x.art, extra: [...(art.extra || []).filter((e) => e !== x.extra), x.extra] } };
    }
    if (ent !== 'propia') look.entrance = ent;
    lookCache.set(key, look);
  }
  return lookCache.get(key);
}

// ------------------------------------------------------------ nivel de cuenta y maestría
export const XP = { victoria: 20, derrota: 8, empate: 12 };
/** XP para pasar del nivel n al n+1. */
export const xpNeeded = (n) => 60 + 40 * n;
/** Nivel con el que se abre el 4.º hueco de cofre. */
export const NIVEL_HUECO_4 = 5;
export const PREMIO_NIVEL = 100;

export const MAESTRIA = [0, 40, 100, 180, 280, 400, 550, 730, 950, 1200];
/** Premios de maestría: nivel → texto (los atuendos con `maestria` se dan solos). */
export const PREMIOS_MAESTRIA = { 3: tr('datos.maestria.marcoPlata'), 5: tr('datos.maestria.neon'), 7: tr('datos.maestria.marcoOro'), 10: tr('datos.maestria.dorado') };

export function mastery(charId) {
  const mxp = progreso.get().personajes[charId]?.mxp || 0;
  let nivel = 1;
  while (nivel < MAESTRIA.length && mxp >= MAESTRIA[nivel]) nivel++;
  const lo = MAESTRIA[nivel - 1];
  const hi = MAESTRIA[nivel] ?? lo;
  return { nivel, mxp, k: hi > lo ? (mxp - lo) / (hi - lo) : 1, max: nivel >= MAESTRIA.length };
}

/** Suma XP dentro de `progreso.mutate`; cada nivel da monedas. @returns el nivel nuevo o 0 */
export function gainXp(d, n) {
  let up = 0;
  d.xp += n;
  while (d.xp >= xpNeeded(d.nivel)) {
    d.xp -= xpNeeded(d.nivel);
    d.nivel++;
    up = d.nivel;
    d.monedas += PREMIO_NIVEL;
    d.monedasTotal += PREMIO_NIVEL;
  }
  return up;
}

/** Puntos de maestría de un combate (sin abandono): jugar, más ganar, más rematar. */
export const MXP = { combate: 8, victoria: 6, remate: 4 };

export function addMxp(d, id, n) {
  const p = (d.personajes[id] ||= { partidas: 0, victorias: 0, mxp: 0 });
  p.mxp += n;
}

// ------------------------------------------------------------ cofres
export const COFRES = {
  madera: { nombre: tr('datos.cofre.madera'), seg: 15 * 60, monedas: [20, 40], fichas: 3, atuendo: 0 },
  plata: { nombre: tr('datos.cofre.plata'), seg: 3600, monedas: [50, 90], fichas: 8, atuendo: 0 },
  oro: { nombre: tr('datos.cofre.oro'), seg: 3 * 3600, monedas: [120, 200], fichas: 20, atuendo: 0.1 },
  epico: { nombre: tr('datos.cofre.epico'), seg: 8 * 3600, monedas: [300, 500], fichas: 50, atuendo: 1 },
};
const CICLO_BASE = [...Array(12).fill('madera'), ...Array(6).fill('plata'), 'oro', 'epico'];
export const GRATIS_CADA = 4 * 3600 * 1000;
export const REMATES_COFRE = 10;
export const ACELERAR_MS = 30 * 60 * 1000;

export const slotCount = () => (progreso.get().nivel >= NIVEL_HUECO_4 ? 4 : 3);

/** `i` es un hueco (0–3) o 'curso': el sitio aparte del que se está abriendo, que deja libre su hueco. */
const hueco = (d, i) => (i === 'curso' ? d.cofres.curso : d.cofres.huecos[i]);
/** Vacía el sitio; en los huecos, los de detrás avanzan para que no queden agujeros en medio. */
function vaciar(d, i) {
  if (i === 'curso') return Object.assign(d.cofres.curso, { tipo: '', abre: 0 });
  d.cofres.huecos.splice(i, 1);
  d.cofres.huecos.push({ tipo: '', abre: 0 });
}

/** Estado de un hueco: vacio | cerrado | abriendo | listo, con lo que falta en ms. */
export function slotState(i, now = Date.now()) {
  const h = hueco(progreso.get(), i);
  if (!h?.tipo) return { estado: 'vacio' };
  if (!h.abre) return { estado: 'cerrado', tipo: h.tipo };
  const left = h.abre - now;
  return left > 0 ? { estado: 'abriendo', tipo: h.tipo, left } : { estado: 'listo', tipo: h.tipo };
}
/** El sitio de apertura está ocupado (abriéndose o listo sin recoger). */
export const unlocking = () => slotState('curso').estado !== 'vacio';

/** Empieza a abrir un cofre (uno cada vez, como en Clash Royale). */
export function startUnlock(i) {
  if (slotState(i).estado !== 'cerrado' || unlocking()) return false;
  progreso.mutate((d) => {
    const { tipo } = d.cofres.huecos[i];
    d.cofres.curso = { tipo, abre: Date.now() + COFRES[tipo].seg * 1000 };
    vaciar(d, i);
  });
  return true;
}
/** Anuncio «acelerar»: −30 min al que se está abriendo. */
export function speedUp(i) {
  if (slotState(i).estado !== 'abriendo') return false;
  progreso.mutate((d) => (hueco(d, i).abre -= ACELERAR_MS));
  return true;
}

/** Saca el cofre del hueco y da su contenido. */
export function openSlot(i) {
  const s = slotState(i);
  if (s.estado !== 'listo') return null;
  return progreso.mutate((d) => {
    vaciar(d, i);
    return roll(d, s.tipo);
  });
}

/** Cofre gratis cada 4 h (de madera, se abre al momento). */
export const freeLeft = (now = Date.now()) => Math.max(0, progreso.get().cofres.gratis - now);
export function openFree() {
  if (freeLeft() > 0) return null;
  return progreso.mutate((d) => {
    d.cofres.gratis = Date.now() + GRATIS_CADA;
    return roll(d, 'madera');
  });
}
/** Cofre de remates: uno de oro cada 10 remates. */
export function openFinisherChest() {
  if (progreso.get().cofres.remates < REMATES_COFRE) return null;
  return progreso.mutate((d) => {
    d.cofres.remates -= REMATES_COFRE;
    return roll(d, 'oro');
  });
}
/** Cofre que se abre al momento (premios de retos, arcade, Locura). */
export const openPrize = (tipo) => progreso.mutate((d) => roll(d, tipo));

/** Probabilidad de que un cofre traiga una pieza. */
const PIEZA_COFRE = { plata: 0.15, oro: 0.5, epico: 1 };
/** Piezas de pago del luchador propio que aún no se tienen. */
const lockedPieces = (d) =>
  Object.entries(LUCHADOR_PROPIO ? PIEZAS : {}).flatMap(([grupo, list]) => list.filter((x) => x.precio && !d.compras[clavePieza(grupo, x.id)]).map((x) => ({ grupo, ...x })));

/** Contenido de un cofre: monedas, fichas (2–3 personajes), quizá un atuendo y una pieza. */
export function roll(d, tipo) {
  const c = COFRES[tipo];
  const out = { tipo, monedas: between(...c.monedas), fichas: [], atuendo: null, pieza: null, objetivo: null, sinObjetivo: false };
  d.monedas += out.monedas;
  d.monedasTotal += out.monedas;
  // fichas: una parte para el objetivo; el resto, de luchadores tuyos, sube su maestría
  const mine = unlockedRoster();
  const parts = tipo === 'madera' ? 1 : tipo === 'plata' ? 2 : 3;
  let left = c.fichas;
  const goal = target();
  if (goal) {
    const n = Math.max(1, Math.round(c.fichas * PARTE_OBJETIVO));
    left -= n;
    const total = (d.fichas[goal] || 0) + n;
    out.objetivo = { id: goal, n, total: Math.min(total, FICHAS_PERSONAJE), nuevo: total >= FICHAS_PERSONAJE };
    d.fichas[goal] = total;
    if (out.objetivo.nuevo) {
      d.desbloqueados[goal] = 1;
      d.objetivo = '';
      delete d.fichas[goal];
      addMxp(d, goal, (total - FICHAS_PERSONAJE) * MXP_POR_FICHA); // las que sobran
    }
  } else out.sinObjetivo = mine.length < ROSTER.length;
  for (let p = 0; p < parts && left > 0; p++) {
    const n = p === parts - 1 ? left : Math.max(1, Math.round(left * (0.4 + Math.random() * 0.2)));
    left -= n;
    const cfg = pickOne(mine.filter((r) => !out.fichas.some((f) => f.id === r.id))) || pickOne(mine);
    out.fichas.push({ id: cfg.id, n });
    addMxp(d, cfg.id, n * MXP_POR_FICHA);
  }
  if (Math.random() < c.atuendo) {
    const options = [];
    for (const r of mine) for (const a of ATUENDOS) if (a.precio && !a.maestria && !d.compras[`${r.id}:${a.id}`]) options.push([r.id, a.id]);
    if (options.length) {
      const [id, at] = pickOne(options);
      d.compras[`${id}:${at}`] = 1;
      out.atuendo = { id, atuendo: at };
    } else {
      d.monedas += 300;
      out.monedas += 300;
    }
  }
  // los cofres de oro y épico pueden traer además una pieza para tu luchador
  const pieces = lockedPieces(d);
  if (pieces.length && Math.random() < (PIEZA_COFRE[tipo] || 0)) {
    out.pieza = pickOne(pieces);
    d.compras[clavePieza(out.pieza.grupo, out.pieza.id)] = 1;
  }
  return out;
}

// ------------------------------------------------------------ después de cada combate
/**
 * XP, maestría y cofre de un combate propio (lo llama main.js tras progreso.recordMatch). Añade al
 * premio: xp, subeNivel, cofre ('madera'…, 'lleno' o null), mxp.
 */
export function afterMatch(c, premio) {
  progreso.mutate((d) => {
    const win = c.resultado === 'victoria';
    const xp = premio.abandono ? 0 : XP[c.resultado] || 0;
    premio.xp = xp;
    premio.subeNivel = gainXp(d, xp);
    // tu luchador no tiene maestría: no está en Luchadores y sus atuendos no se le podrían poner
    if (!premio.abandono && c.yo !== ID_PROPIO) {
      const before = mastery(c.yo).nivel;
      addMxp(d, c.yo, MXP.combate + (win ? MXP.victoria : 0) + (c.remate ? MXP.remate : 0));
      const after = mastery(c.yo).nivel;
      premio.maestria = after > before ? after : 0;
    }
    applyPase(d, c, premio);
    if (c.remate && win) d.cofres.remates++;
    premio.cofre = null;
    if (win && !c.sinCofre) {
      const slots = d.nivel >= NIVEL_HUECO_4 ? 4 : 3;
      const free = d.cofres.huecos.slice(0, slots).findIndex((h) => !h.tipo);
      if (free < 0) premio.cofre = 'lleno';
      else {
        const order = shuffle(CICLO_BASE, seeded(d.semilla));
        const tipo = order[d.cofres.ciclo % order.length];
        d.cofres.ciclo++;
        d.cofres.huecos[free] = { tipo, abre: 0 };
        premio.cofre = tipo;
      }
    }
  });
}
