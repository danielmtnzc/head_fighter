// Cola de «Buscar partida»: empareja a dos desconocidos y les da el id de una sala solo suya.
// Hay una única cola; procesa los mensajes y la alarma de uno en uno, así que cada búsqueda
// acaba en `rival` o en `bot`, nunca en los dos.
//
// WebSocket en /cola, mensajes JSON:
//   cliente → buscar{v, roster} · cancelar
//   cola    → rival{sala} · bot · error{code:'version'|'origen'|'abuso'}   (después cierra)
// El texto 'ping' se contesta con 'pong' sin despertarla; a quien deja de mandarlo no se le
// empareja. No guarda nada: todo va en el adjunto de cada conexión,
// { estado:'nuevo'|'busca'|'hecho', born, at, n, grupo, plazo }.
import { DurableObject } from 'cloudflare:workers';
import { PROTO, send, close } from './comun.js';

const MAX_MESSAGE = 256;
const MAX_MESSAGES = 4; // por conexión
const MAX_ROSTER = 40;

/** Id de sala imposible de adivinar: 22 caracteres. */
const matchId = () =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .slice(0, 22);

export class Cola extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const num = (name, fallback) => Number(env[name]) || fallback;
    this.minMs = num('COLA_MIN_MS', 8000); // el plazo antes del bot es al azar
    this.maxMs = num('COLA_MAX_MS', 15_000);
    this.freshMs = num('COLA_FRESH_MS', 10_000); // el cliente manda un ping cada 4 s
    this.size = num('COLA_SIZE', 200); // esperando a la vez
    this.helloMs = num('HELLO_MS', 30_000); // conexión que no llega a pedir nada
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    // tope de conexiones, pidan o no: cada mensaje las recorre todas
    if (this.ctx.getWebSockets().length >= this.size * 2) {
      server.accept();
      send(server, { t: 'bot' });
      close(server);
    } else {
      this.ctx.acceptWebSocket(server); // con hibernación: la espera no consume
      const now = Date.now();
      server.serializeAttachment({ estado: 'nuevo', born: now, at: now, n: 0 });
      await this.wakeBy(now + this.helloMs);
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  update(ws, changes) {
    ws.serializeAttachment({ ...ws.deserializeAttachment(), ...changes });
  }

  /** Última respuesta de una conexión: no vuelve a contar para nada. */
  finish(ws, msg) {
    this.update(ws, { estado: 'hecho' });
    if (msg) send(ws, msg);
    close(ws);
  }

  /** Conexiones abiertas que esperan rival. */
  searching() {
    return this.ctx
      .getWebSockets()
      .filter((ws) => ws.readyState === WebSocket.READY_STATE_OPEN && ws.deserializeAttachment().estado === 'busca');
  }

  /** El que más lleva esperando con la misma versión, dentro de plazo y que siga dando señales. */
  rivalFor(grupo, now) {
    const seen = (ws, at) => Math.max(at, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() || 0);
    return this.searching()
      .map((ws) => ({ ws, ...ws.deserializeAttachment() }))
      .filter((s) => s.grupo === grupo && s.plazo > now && now - seen(s.ws, s.at) < this.freshMs)
      .sort((a, b) => a.born - b.born)[0]?.ws;
  }

  async webSocketMessage(ws, raw) {
    const meta = ws.deserializeAttachment();
    if (meta.estado === 'hecho') return;
    const now = Date.now();
    const n = meta.n + 1;
    this.update(ws, { at: now, n });
    if (n > MAX_MESSAGES) return this.finish(ws, { t: 'error', code: 'abuso' });
    if (typeof raw !== 'string' || raw.length > MAX_MESSAGE) return;
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (msg?.t === 'cancelar') this.finish(ws);
    else if (msg?.t === 'buscar' && meta.estado === 'nuevo') await this.search(ws, msg, now);
  }

  async search(ws, { v, roster }, now) {
    if (v !== PROTO) return this.finish(ws, { t: 'error', code: 'version' });
    if (!['string', 'number'].includes(typeof roster) || String(roster).length > MAX_ROSTER) return;
    // versiones distintas del juego no se emparejan nunca
    const grupo = `${v}:${roster}`;
    const rival = this.rivalFor(grupo, now);
    if (rival) {
      const msg = { t: 'rival', sala: matchId() };
      this.finish(rival, msg);
      this.finish(ws, msg);
    } else if (this.searching().length >= this.size) {
      this.finish(ws, { t: 'bot' });
    } else {
      const plazo = now + this.minMs + Math.random() * Math.max(0, this.maxMs - this.minMs);
      this.update(ws, { estado: 'busca', grupo, plazo });
      await this.wakeBy(plazo);
    }
  }

  /**
   * Adelanta la alarma si hace falta. Solo entonces se escribe (cuenta para el cupo): una que
   * salte antes de tiempo no hace daño.
   */
  async wakeBy(time) {
    const at = Math.max(Date.now() + 100, time);
    const current = await this.ctx.storage.getAlarm();
    if (current === null || current > at) await this.ctx.storage.setAlarm(at);
  }

  async alarm() {
    const now = Date.now();
    let next = Infinity;
    for (const ws of this.ctx.getWebSockets()) {
      const { estado, plazo, born } = ws.deserializeAttachment();
      if (estado === 'busca' && now >= plazo) this.finish(ws, { t: 'bot' });
      else if (estado === 'nuevo' && now - born >= this.helloMs) this.finish(ws);
      else if (estado !== 'hecho') next = Math.min(next, estado === 'busca' ? plazo : born + this.helloMs);
    }
    if (next < Infinity) await this.wakeBy(next);
  }

  async webSocketClose(ws) {
    this.update(ws, { estado: 'hecho' });
    close(ws);
  }

  async webSocketError(ws) {
    await this.webSocketClose(ws);
  }
}
