// La hora del servidor. Las semanas y temporadas se cuentan con ella (src/calendario.js), no con el reloj
// del móvil. Cada respuesta del servidor lleva `ahora`; aquí se guarda cuánto se aparta del reloj local y
// se usa sin conexión. Sin haber hablado nunca con el servidor, el desfase es 0.
// Quien cambie la hora del móvil sin conexión puede adelantar su pase: el pase es local y no se protege.
import * as progreso from './progreso.js';

const TOLERANCIA_MS = 2000; // por debajo de esto no se guarda de nuevo

/** Desfase guardado, en ms (cadena: los ajustes numéricos no admiten negativos). */
const desfase = () => Number(progreso.get().ajustes.reloj) || 0;

/** La hora del servidor, estimada con la última respuesta recibida. */
export const ahora = () => Date.now() + desfase();

/** @param servidor `ahora` de la respuesta · enviado/recibido: el reloj local al enviar la petición y al recibir la respuesta */
export function sincronizar(servidor, enviado, recibido) {
  if (!Number.isFinite(servidor)) return;
  const nuevo = Math.round(servidor - (enviado + recibido) / 2);
  if (Math.abs(nuevo - desfase()) > TOLERANCIA_MS) progreso.mutate((d) => (d.ajustes.reloj = String(nuevo)));
}
