// Biblioteca del luchador propio. La «ficha» solo guarda ids de aquí: es lo que se guarda en el
// móvil y lo que viaja al rival online, así que `limpiarFicha` acepta cualquier entrada.
// Estilos, ultis y remates afectan al combate y entran en el hash online; lo demás es imagen.
// Solo se vende aspecto (`precio`). Módulo sin dependencias.

export const PIELES = ['#ffd9b8', '#f2c79b', '#e8b48a', '#c98a5e', '#9c6b45', '#6b4630'];
export const TONOS_PELO = ['#1c1416', '#3b2619', '#6a4326', '#b5793a', '#ffe45c', '#c0392b', '#e8e6ea', '#7b3fb0'];
export const OJOS = ['#5a3418', '#2f80ed', '#2f9e6e', '#3a3a46'];
export const TINTES = ['#e63946', '#ff9f1c', '#ffd23f', '#2fbf71', '#2ec4b6', '#3a86ff', '#7b3fb0', '#ff5d8f', '#f4f5f7', '#8d93a5', '#2b2d42', '#151018'];

const p = (id, nombre, precio = 0) => ({ id, nombre, precio });

/** Grupos de piezas con nombre. La primera de cada grupo es gratis y es la que se usa por defecto. */
export const PIEZAS = {
  cara: [p('normal', 'Redonda'), p('larga', 'Alargada')],
  sonrisa: [p('normal', 'Normal'), p('teeth', 'Dientes'), p('flat', 'Seria'), p('wide', 'Ancha')],
  pelo: [
    p('short', 'Corto'), p('spikes', 'Pinchos'), p('crop', 'Degradado'), p('quiff', 'Tupé'), p('fringe', 'Flequillo'),
    p('bangs', 'Cazo'), p('curtain', 'Raya'), p('buzz', 'Rapado'), p('bald', 'Calvo'), p('pigtails', 'Coletas'),
    p('long', 'Melena', 300), p('curly', 'Rizos', 300), p('wavy', 'Ondas', 300), p('mop', 'Revuelto', 300),
    p('pomp', 'Pompadour', 400), p('tousled', 'Despeinado', 400), p('military', 'Militar', 400),
    p('ringlets', 'Tirabuzones', 500), p('balayage', 'Mechas', 700), p('flame', 'Llamas', 1200),
  ],
  barba: [p('ninguna', 'Sin barba'), p('stubble', 'De tres días'), p('mustache', 'Bigote'), p('goatee', 'Perilla'), p('thinMustache', 'Bigotillo'), p('beard', 'Barba')],
  acc: [
    p('ninguno', 'Nada'), p('glasses', 'Gafas'), p('headband', 'Cinta'), p('earbud', 'Auricular', 300), p('hoop', 'Aro', 300),
    p('hexGlasses', 'Gafas finas', 400), p('sweatband', 'Cinta ancha', 500), p('studs', 'Pendiente de oro', 500), p('drillCap', 'Gorra', 800),
  ],
  ropa: [
    p('crew', 'Sudadera'), p('stripe', 'Raya'), p('star', 'Estrella'), p('bolt', 'Rayo', 300), p('heart', 'Corazón', 300),
    p('flame', 'Llamas', 500), p('hoodie', 'Capucha', 500), p('football', 'Fútbol', 600), p('basket', 'Baloncesto', 600),
    p('vest', 'Chaleco', 600), p('blazer', 'Americana', 700), p('overalls', 'Peto', 700), p('trackJacket', 'Chándal', 800),
    p('labcoat', 'Bata', 900), p('trap', 'Cadenón', 900),
  ],
  complexion: [
    p('normal', 'Normal'), p('delgado', 'Delgada'), p('medioDelgado', 'Fina'), p('medioFuerte', 'Atlética'), p('fuerte', 'Fuerte'),
    p('medioRelleno', 'Rellena'), p('pocoGordo', 'Grande'), p('muyGordo', 'Enorme'),
  ],
};

/** Grupos de color: campo de la ficha → paleta (se guarda la posición). */
export const COLORES = {
  piel: PIELES, colorPelo: TONOS_PELO, ojos: OJOS,
  camiseta: TINTES, detalle: TINTES, pantalon: TINTES, zapas: TINTES, guantes: TINTES,
};

// ------------------------------------------------------------ lo que afecta al combate (gratis)
// Estilos con el mismo «presupuesto»: lo que ganan en algo lo pierden en otra cosa.
export const ESTILOS = {
  equilibrado: { nombre: 'Equilibrado', stats: { health: 150, speed: 1, jump: 1, power: 1, weight: 1 } },
  rapido: { nombre: 'Rápido', stats: { health: 145, speed: 1.2, jump: 1.1, power: 0.93, weight: 0.92 } },
  pegador: { nombre: 'Pegador', stats: { health: 148, speed: 0.95, jump: 0.98, power: 1.14, weight: 1.05 } },
  tanque: { nombre: 'Aguante', stats: { health: 158, speed: 0.84, jump: 0.9, power: 1.03, weight: 1.22 } },
};

export const ULTIS = {
  trueno: {
    name: 'Embestida', description: 'Carga un instante y cruza la pantalla como un relámpago.', type: 'dash', damage: 20, cooldown: 7,
    params: { startup: 0.28, speed: 1250, duration: 0.3, recovery: 0.3 },
    fx: { color: '#ffe45c', color2: '#7df9ff', text: '¡ZAS!', trail: 'bolt' }, ai: { min: 150, max: 430 },
  },
  fuego: {
    name: 'Bola de fuego', description: 'Lanza una bola de fuego que recorre toda la arena.', type: 'projectile', damage: 19, cooldown: 6,
    params: { startup: 0.3, recovery: 0.35, speed: 720, radius: 22 },
    fx: { color: '#ff7a1a', color2: '#ffe45c', text: '¡FUEGO!' }, ai: { min: 220, max: 900 },
  },
  terremoto: {
    name: 'Terremoto', description: 'Salta y aplasta el suelo: explosión y ondas a ambos lados.', type: 'explosion', damage: 22, cooldown: 10,
    params: { leap: 780, blastRadius: 120, waveSpeed: 560, waveRange: 400, waveDamage: 0.6, recovery: 0.5 },
    fx: { color: '#2ec4b6', color2: '#c9a27a', text: '¡BRUUM!' }, ai: { min: 0, max: 330 },
  },
  tortas: {
    name: 'Metralleta de tortas', description: 'Ráfaga de puñetazos rematada con un gancho.', type: 'multihit', damage: 28, cooldown: 6.5,
    params: { startup: 0.12, hits: 6, interval: 0.075, finisher: 0.4, recovery: 0.4, advance: 170 },
    fx: { color: '#ff5d8f', color2: '#ffd23f', text: '¡TOMA!' }, ai: { min: 0, max: 104 },
  },
  taponazo: {
    name: 'Taponazo', description: 'Apunta con una escopeta de feria y dispara un tapón.', type: 'shotgun', damage: 20, cooldown: 8,
    params: { startup: 0.5, recovery: 0.45, speed: 1350, radius: 14 },
    fx: { color: '#ff9f45', color2: '#fff3a8', text: '¡PREMIO!' }, ai: { min: 140, max: 800 },
  },
  cartones: {
    name: 'Lluvia de cartas', description: 'Lanza cartas de colores que marean al rival.', type: 'cards', damage: 21, cooldown: 7.5,
    params: { startup: 0.5, recovery: 0.35, count: 4, interval: 0.09, speed: 760, size: 32, spawnX: 50, spawnY: -72, spread: 12, dizzy: 2.5 },
    fx: { color: '#ff4f8b', color2: '#ffd23f', text: '¡MAREO!' }, ai: { min: 120, max: 750 },
  },
  chicle: {
    name: 'Pierna de chicle', description: 'Estira la pierna por todo el escenario; va y vuelve.', type: 'rubberLeg', damage: 17, cooldown: 8,
    params: { startup: 0.7, recovery: 0.45, speed: 900, backSpeed: 1000, bounce: 10, wait: 0.3 },
    fx: { color: '#d9a21b', color2: '#fff3c4', text: '¡PIERNAZO!' }, ai: { min: 120, max: 900 },
  },
};

export const REMATES = {
  blackout: { type: 'blackout', name: 'El apagón', combo: ['punch', 'kick', 'special'] },
  barbecue: { type: 'barbecue', name: 'La barbacoa', combo: ['kick', 'special', 'punch'] },
  meteor: { type: 'meteor', name: 'El meteorito', combo: ['special', 'punch', 'kick'] },
  thousandSlaps: { type: 'thousandSlaps', name: 'Las cien tortas', combo: ['special', 'kick', 'punch'] },
};

export const ENTRADAS_PROPIAS = { spotlight: 'Foco', thunder: 'Rayo', wildfire: 'Llamas', crane: 'Grúa', arcade: 'Recreativa' };

// nombres de lista: no hay texto libre que moderar
export const NOMBRES = ['Botijo', 'Jamón', 'Tractor', 'Cometa', 'Pimiento', 'Trueno', 'Melón', 'Búho', 'Rayo', 'Garbanzo', 'Yunque', 'Erizo'];
export const APODOS = ['Veloz', 'Feroz', 'Legendario', 'Imparable', 'Valiente', 'Sigiloso', 'Colosal', 'Eléctrico', 'Audaz', 'Brillante', 'Tenaz', 'Estelar'];

const TABLAS = { estilo: ESTILOS, ulti: ULTIS, remate: REMATES, entrada: ENTRADAS_PROPIAS };
const COLOR_INICIAL = { piel: 1, colorPelo: 1, ojos: 0, camiseta: 5, detalle: 8, pantalon: 10, zapas: 8, guantes: 0 };

/** Ficha completa y válida a partir de lo que sea: lo desconocido vuelve a su valor inicial. */
export function limpiarFicha(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  for (const [k, list] of Object.entries(PIEZAS)) out[k] = list.some((x) => x.id === src[k]) ? src[k] : list[0].id;
  for (const [k, list] of Object.entries(COLORES)) out[k] = Number.isInteger(src[k]) && src[k] >= 0 && src[k] < list.length ? src[k] : COLOR_INICIAL[k];
  for (const [k, table] of Object.entries(TABLAS)) out[k] = typeof src[k] === 'string' && Object.hasOwn(table, src[k]) ? src[k] : Object.keys(table)[0];
  out.nombre = Number.isInteger(src.nombre) && NOMBRES[src.nombre] ? src.nombre : 0;
  out.apodo = Number.isInteger(src.apodo) && APODOS[src.apodo] ? src.apodo : 0;
  return out;
}

/** Clave con la que se guarda una pieza comprada (progreso.compras). */
export const clavePieza = (grupo, id) => `pz:${grupo}-${id}`;
