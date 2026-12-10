// Nombres de rivales que este jugador ha denunciado u ocultado: no los vuelve a ver.
import * as progreso from './progreso.js';
import { NOMBRES, APODOS } from './characters/piezas.js';

const MAX = 100;
const lista = () => progreso.get().ajustes.ocultos.split('|').filter(Boolean);

export const oculto = (nombre) => lista().includes(nombre);

/** Solo tiene sentido con nombres escritos por alguien: los que se dan al azar no ofenden. */
export function denunciable(nombre) {
  if (!nombre || oculto(nombre)) return false;
  const [a, b] = nombre.split(' ');
  return !(NOMBRES.includes(a) && APODOS.includes(b));
}

export function ocultar(nombre) {
  progreso.mutate((d) => (d.ajustes.ocultos = [...lista(), nombre].slice(-MAX).join('|')));
}
