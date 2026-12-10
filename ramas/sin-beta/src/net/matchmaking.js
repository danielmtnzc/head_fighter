// Cliente de la cola de «Buscar partida» (worker/src/cola.js). Cada búsqueda acaba una sola vez:
// con la sala del rival o avisando de que toca bot. Con la app en segundo plano se sale de la
// cola, para no emparejar a alguien que no está mirando, y al volver se busca de nuevo.
import { PROTO, WORKER_URL } from './config.js';

const PING_MS = 4000; // la cola solo empareja a quien da señales
const GIVE_UP_MS = 20_000; // el servidor contesta antes; si no, está caído o inaccesible
const ROOM_ID = /^[A-Za-z0-9_-]{22}$/;

/**
 * @param roster   hash de los personajes: solo se emparejan juegos iguales
 * @param onRival  (sala) → hay rival: unirse a esa sala
 * @param onBot    (motivo) → no lo hay: 'plazo' | 'conexion' | 'version' | 'abuso' | 'origen'
 * @returns {{ cancel: () => void }}
 */
export function findMatch({ roster, onRival, onBot, url = WORKER_URL, pingMs = PING_MS, giveUpMs = GIVE_UP_MS }) {
  const page = globalThis.document;
  let ws = null;
  let pinger = null;
  let giveUp = null;
  let done = false;

  /** Deja la cola, avisando si la conexión sigue abierta. */
  const leave = () => {
    clearInterval(pinger);
    clearTimeout(giveUp);
    const old = ws;
    ws = null; // lo que llegue ya no cuenta
    if (old?.readyState === WebSocket.OPEN) old.send(JSON.stringify({ t: 'cancelar' }));
    old?.close();
  };

  const cancel = () => {
    done = true;
    leave();
    page?.removeEventListener('visibilitychange', visibility);
  };

  const end = (fn, value) => {
    if (done) return;
    cancel();
    fn(value);
  };

  const open = () => {
    if (!url) return end(onBot, 'conexion');
    const socket = new WebSocket(`${url}/cola`);
    ws = socket;
    giveUp = setTimeout(() => end(onBot, 'conexion'), giveUpMs);
    socket.onopen = () => {
      if (socket !== ws) return;
      socket.send(JSON.stringify({ t: 'buscar', v: PROTO, roster }));
      pinger = setInterval(() => socket.readyState === WebSocket.OPEN && socket.send('ping'), pingMs);
    };
    socket.onmessage = (e) => {
      if (socket !== ws || e.data === 'pong') return;
      let msg;
      try {
        msg = JSON.parse(e.data);
      } catch {
        return;
      }
      if (msg.t === 'rival' && ROOM_ID.test(msg.sala)) end(onRival, msg.sala);
      else if (msg.t === 'bot') end(onBot, 'plazo');
      else if (msg.t === 'error') end(onBot, msg.code);
    };
    socket.onclose = () => socket === ws && end(onBot, 'conexion');
  };

  function visibility() {
    if (page.hidden) leave();
    else if (!ws) open();
  }

  page?.addEventListener('visibilitychange', visibility);
  if (!page?.hidden) open();
  return { cancel };
}
