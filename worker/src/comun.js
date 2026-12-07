// Lo que comparten las salas (index.js), la cola (cola.js) y la API (api.js).

export const PROTO = 1; // igual que en src/net/config.js

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\]|10(\.\d+){3}|192\.168(\.\d+){2}|172\.(1[6-9]|2\d|3[01])(\.\d+){2})$/;

/**
 * Impide que otras webs usen el servidor desde el navegador. Sin cabecera Origin (apps nativas,
 * scripts) se admite: no se puede comprobar. Contra el abuso están los límites por IP.
 */
export function originAllowed(origin, env) {
  if (!origin) return true;
  if ((env.ALLOWED_ORIGINS || '').split(',').some((o) => o.trim() === origin)) return true;
  try {
    return LOCAL_HOST.test(new URL(origin).hostname);
  } catch {
    return false;
  }
}

/** true si la clave sigue dentro del límite (o no hay limitador configurado). */
export const within = async (limiter, key) => !limiter || (await limiter.limit({ key })).success;

export const send = (ws, msg) => {
  try {
    ws.send(JSON.stringify(msg));
  } catch {
    /* conexión ya cerrada */
  }
};

export const close = (ws) => {
  try {
    ws.close(1000);
  } catch {
    /* ya cerrada */
  }
};
