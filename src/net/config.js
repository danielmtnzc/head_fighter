// Ajustes del modo online.
export const PROTO = 1; // versión del protocolo; la sala y el rival deben tener la misma
// Versión de las reglas del combate: súbela si un cambio de código altera la simulación (o la
// duración de un remate). Va dentro del hash de la plantilla, así que no se empareja a quien tenga
// otra y no hay que tocar el Worker.
export const RULES = 7;

// Worker publicado (`npm run deploy` en worker/).
const PRODUCTION_URL = 'wss://head-fighter-salas.headfighter.workers.dev';
/** Enlace de invitación: abre la app y entra en la sala. */
export const enlaceSala = (code) => `${PRODUCTION_URL.replace('wss:', 'https:')}/s/${code}`;
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\]|10(\.\d+){3}|192\.168(\.\d+){2}|172\.(1[6-9]|2\d|3[01])(\.\d+){2})$/;

const host = globalThis.location?.hostname || 'localhost';

// la app se sirve desde https://localhost y tiene que usar el publicado
const nativa = !!globalThis.Capacitor?.isNativePlatform?.();

/** En el PC o en la red local se usa el Worker de desarrollo (`npm run dev` en worker/). */
export const WORKER_URL = !nativa && LOCAL_HOST.test(host) ? `ws://${host}:8787` : PRODUCTION_URL;
