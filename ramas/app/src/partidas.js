// Avisa al servidor de cada combate online (también contra el bot) para que sume trofeos y liga
// (worker/src/liga.js). Solo con perfil. Un fallo aquí nunca molesta al juego.
import * as cuenta from './cuenta.js';

const MIN_MS = 16_000; // el servidor no admite una victoria sin rival antes de 15 s
let queue = Promise.resolve(); // en orden: el alta del siguiente no puede adelantarse al resultado
let current = null; // { match, id: promesa de { key, since } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** El combate ha empezado a pelearse. @param game OnlineGame o BotGame */
export function empezar(match, game) {
  if (current?.match === match || !cuenta.disponible || !cuenta.tienePerfil()) return;
  const s = game.signaling;
  const info = s?.token ? { sala: s.code, token: s.token, emparejado: s.role === 'emparejado', n: game.matchId } : {};
  // el plazo se cuenta desde que el servidor contesta, no desde que empieza el combate aquí
  const id = queue.then(() => cuenta.pedir('POST', '/partida', info)).then((r) => ({ key: r.id, since: Date.now() }), () => null);
  queue = id;
  current = { match, id };
}

/** Alta de ese combate, para denunciar después aunque ya haya empezado otro. */
export const registro = (match) => (current?.match === match ? current.id : null);

/** Denuncia el nombre del rival. → false si el combate no quedó registrado en el servidor. */
export async function denunciar(registrado) {
  const alta = await registrado;
  if (!alta) return false;
  await cuenta.pedir('POST', '/denuncia', { id: alta.key });
  return true;
}

/** → { estado, trofeos }, o null si ese combate no se registró o no hay conexión. */
export function terminar(match, resultado) {
  if (current?.match !== match) return Promise.resolve(null);
  const { id } = current;
  const done = queue
    .then(async () => {
      const alta = await id;
      if (!alta) return null;
      const wait = resultado === 'derrota' ? 0 : alta.since + MIN_MS - Date.now();
      if (wait > 0) await sleep(wait);
      const send = () => cuenta.pedir('POST', '/resultado', { id: alta.key, resultado });
      // un fallo suelto no debe costar la partida: se reintenta una vez
      return send().catch(() => sleep(5000).then(send));
    })
    .catch(() => null);
  queue = done;
  return done;
}
