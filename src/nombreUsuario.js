// Nombre de usuario: lo usan el juego (para no mostrar lo que no deba de un rival) y el Worker
// (que es quien decide si se guarda). Sin DOM ni dependencias del navegador.
import { NOMBRES, APODOS } from './characters/piezas.js';

export const MIN = 3;
export const MAX = 14;
export const CAMBIOS_GRATIS = 2; // el primer nombre y una corrección
export const ESPERA_MS = 30 * 86400_000; // después, un cambio cada 30 días

// letras del español, números y un separador suelto entre medias: nada que sirva para inyectar HTML
// ni letras de otros alfabetos que se parezcan a estas y se salten el filtro
const FORMATO = /^[A-Za-zÁÉÍÓÚÜÑÇáéíóúüñç0-9](?:[ ._-]?[A-Za-zÁÉÍÓÚÜÑÇáéíóúüñç0-9])*$/;

// En cualquier parte del nombre (aunque lleve separadores, números por letras o letras repetidas).
// La ñ se escribe «ny». Ningún filtro lo para todo: faltan las denuncias.
const DENTRO = [
  'puta', 'puto', 'mierda', 'joder', 'jodete', 'cabron', 'gilipoll', 'polla', 'conyo', 'follar', 'folla', 'zorra', 'maricon',
  'pendejo', 'chinga', 'culero', 'mamon', 'subnormal', 'retrasad', 'mongolo', 'negrata', 'sudaca', 'nazi', 'hitler',
  'violador', 'pedofil', 'porno', 'fuck', 'shit', 'bitch', 'nigger', 'nigga', 'faggot', 'whore', 'cunt', 'dick', 'cock', 'penis',
  'vagina', 'pussy', 'moderador', 'aevloop', 'headfighter',
];
// Solo como palabra suelta: dentro de otras son inocentes («vehículo», «Mariano»)
const SUELTAS = ['verga', 'culo', 'ano', 'pene', 'teta', 'tetas', 'sexo', 'sex', 'rape', 'kkk', 'admin', 'soporte', 'oficial', 'sistema'];

const patron = (palabra) => [...palabra].map((c) => `${c}+`).join('');
const dentro = new RegExp(DENTRO.map(patron).join('|'));
const suelta = new RegExp(`^(?:${SUELTAS.map(patron).join('|')})$`);

const LETRAS = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' };
const llano = (t) =>
  t.toLowerCase().replace(/ñ/g, 'ny').normalize('NFD').replace(/\p{M}/gu, '').replace(/[013457]/g, (d) => LETRAS[d]);

function prohibido(nombre) {
  const trozos = (t) => {
    const palabras = llano(t).split(/[ ._-]+/);
    return [...palabras, palabras.join('')];
  };
  // las sueltas se miran también sin los números, para que no valga «Admin2»
  const todos = [...trozos(nombre), ...trozos(nombre.replace(/[0-9]/g, ''))];
  return todos.some((p) => dentro.test(p) || suelta.test(p));
}

/** → { nombre } ya limpio, o { error: 'formato' | 'prohibido' } */
export function revisar(texto) {
  if (typeof texto !== 'string') return { error: 'formato' };
  const nombre = texto.normalize('NFC').trim().replace(/\s+/g, ' ');
  if (nombre.length < MIN || nombre.length > MAX || !FORMATO.test(nombre)) return { error: 'formato' };
  return prohibido(nombre) ? { error: 'prohibido' } : { nombre };
}

/** El nombre si se puede enseñar (elegido y válido, o de los que se dan al azar); si no, ''. */
export function mostrable(texto) {
  if (typeof texto !== 'string') return '';
  const partes = texto.split(' '); // exactamente dos: con un trozo de más no vale el atajo
  if (partes.length === 2 && NOMBRES.includes(partes[0]) && APODOS.includes(partes[1])) return texto;
  return revisar(texto).nombre === texto ? texto : '';
}

export const nombreAlAzar = (azar = Math.random) =>
  `${NOMBRES[Math.floor(azar() * NOMBRES.length)]} ${APODOS[Math.floor(azar() * APODOS.length)]}`;
