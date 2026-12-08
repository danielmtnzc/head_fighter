// API de cuentas, amigos y copia del progreso (D1). Todas las rutas llevan
// `Authorization: Bearer <token de Firebase>` y actúan solo sobre la cuenta de ese token.
//   POST   /api/yo            crea la cuenta si no existe → {codigo, nombre, trofeos} · GET no crea
//   PUT    /api/nombre        {nombre} (src/nombreUsuario.js); 400 `nombre-formato` o `prohibido`, 409 `espera`
//          /api/yo da además {nombreGratis, nombreLibre}: cambios sin plazo y desde cuándo puede el siguiente
//   POST   /api/codigo        cambia tu código de amigo (si se ha difundido)
//   DELETE /api/cuenta        borra todo lo guardado → {usuario}: si también el de Firebase (usuario.js)
//   GET    /api/progreso      → {json, actualizado}
//   PUT    /api/progreso?marca=&base=&previo=  (objeto JSON ≤ 32 KB) → {actualizado}; 409 `conflicto` si la
//          copia guardada no es la `base` ni el `previo` intento de quien escribe (otro dispositivo)
//   GET    /api/amigos        → {amigos:[{codigo, nombre, trofeos}]}
//   POST   /api/amigos        {codigo} · DELETE /api/amigos/CODIGO
//   POST   /api/partida       combate online que empieza: {sala, token, emparejado, n} o {} (bot) → {id}
//   POST   /api/resultado     {id, resultado} → {estado, trofeos}  (liga.js)
//   GET    /api/liga          tú y tus amigos esta semana
//   POST   /api/denuncia      {id} de una partida: denuncia el nombre del rival (denuncias.js)
// Errores: {error}. Sin D1 o sin FIREBASE_PROJECT_ID responde 503.
import { originAllowed, within } from './comun.js';
import { Fail } from './fallo.js';
import { startMatch, report, league } from './liga.js';
import { deleteAuthUser } from './usuario.js';
import { accuse } from './denuncias.js';
import { revisar, nombreAlAzar, CAMBIOS_GRATIS, ESPERA_MS } from '../../src/nombreUsuario.js';

const MAX_SAVE = 32 * 1024;
export const MAX_FRIENDS = 100;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32: sin 0/O ni 1/I
const CODE = new RegExp(`^[${ALPHABET}]{8}$`);
const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));
const newCode = () => Array.from(randomBytes(8), (b) => ALPHABET[b & 31]).join('');
const newName = () => nombreAlAzar(() => randomBytes(1)[0] / 256);

/** Cuerpo de la petición como objeto JSON, sin leer más de `max` bytes. */
async function readObject(request, max) {
  const reader = request.body?.getReader();
  const chunks = [];
  let size = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw new Fail(413, 'grande');
    }
    chunks.push(value);
  }
  let data;
  try {
    data = JSON.parse(await new Blob(chunks).text());
  } catch {
    throw new Fail(400, 'formato');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Fail(400, 'formato');
  return data;
}

async function player(db, uid) {
  const row = await db.prepare('SELECT codigo, nombre, trofeos, nombre_cambios, nombre_desde FROM jugadores WHERE uid = ?').bind(uid).first();
  if (!row) return null;
  const { nombre_cambios: changes, nombre_desde: since, ...me } = row;
  const free = Math.max(0, CAMBIOS_GRATIS - changes);
  return { ...me, nombreGratis: free, nombreLibre: free ? 0 : since + ESPERA_MS };
}

async function createPlayer(db, uid) {
  for (let i = 0; i < 5; i++) {
    const found = await player(db, uid);
    if (found) return found;
    // OR IGNORE: si el código está cogido (o llegan dos peticiones a la vez) se vuelve a mirar
    await db.prepare('INSERT OR IGNORE INTO jugadores (uid, codigo, nombre, creado) VALUES (?, ?, ?, ?)').bind(uid, newCode(), newName(), Date.now()).run();
  }
  throw new Fail(500, 'interno');
}

const friendCount = async (db, uid) => (await db.prepare('SELECT COUNT(*) AS n FROM amigos WHERE uid = ?').bind(uid).first()).n;

/** Comprueba en la sala que el token de asiento es de quien dice jugar ahí. */
async function roomSeat(env, { sala, token, emparejado }) {
  const valid = emparejado ? /^[A-Za-z0-9_-]{22}$/ : /^[A-HJ-NP-Z]{4}$/;
  if (typeof sala !== 'string' || !valid.test(sala) || typeof token !== 'string' || token.length > 64) throw new Fail(400, 'formato');
  const seat = await env.ROOMS.get(env.ROOMS.idFromName(emparejado ? `p:${sala}` : sala)).seatOf(token);
  if (!seat) throw new Fail(403, 'sala');
  return seat;
}

async function route(request, env, uid, path) {
  const db = env.DB;
  const is = (method, p) => request.method === method && path === p;
  if (is('POST', '/yo')) return createPlayer(db, uid);
  if (is('DELETE', '/cuenta')) {
    await db.batch([
      db.prepare('DELETE FROM amigos WHERE amigo = ?').bind(uid),
      db.prepare('DELETE FROM amigos WHERE uid = ?').bind(uid),
      db.prepare('DELETE FROM progreso WHERE uid = ?').bind(uid),
      db.prepare('DELETE FROM partidas WHERE a = ?1 OR b = ?1').bind(uid),
      db.prepare('DELETE FROM parejas WHERE a = ?1 OR b = ?1').bind(uid),
      db.prepare('DELETE FROM denuncias WHERE denunciado = ?1 OR denunciante = ?1').bind(uid),
      db.prepare('DELETE FROM jugadores WHERE uid = ?').bind(uid),
    ]);
    return { ok: true, usuario: await deleteAuthUser(env, uid) };
  }

  if (!(await player(db, uid))) throw new Fail(404, 'sin-cuenta');

  if (is('GET', '/yo')) return player(db, uid);
  if (is('GET', '/liga')) return league(db, uid);
  if (is('POST', '/resultado')) return report(db, uid, await readObject(request, 256));
  if (is('POST', '/denuncia')) return accuse(db, uid, await readObject(request, 256), newName);
  if (is('POST', '/partida')) {
    const body = await readObject(request, 256);
    if (!body.sala) return startMatch(db, uid, null, 0);
    if (!Number.isSafeInteger(body.n) || body.n < 0) throw new Fail(400, 'formato');
    return startMatch(db, uid, await roomSeat(env, body), body.n);
  }

  if (is('PUT', '/nombre')) {
    const { nombre, error } = revisar((await readObject(request, 256)).nombre);
    if (error) throw new Fail(400, error === 'formato' ? 'nombre-formato' : error);
    const now = Date.now();
    // el plazo va en el WHERE: dos peticiones a la vez no se lo saltan
    await db
      .prepare('UPDATE jugadores SET nombre = ?1, nombre_cambios = nombre_cambios + 1, nombre_desde = ?3 WHERE uid = ?2 AND nombre <> ?1 AND (nombre_cambios < ?4 OR nombre_desde <= ?5)')
      .bind(nombre, uid, now, CAMBIOS_GRATIS, now - ESPERA_MS)
      .run();
    const me = await player(db, uid);
    if (me.nombre !== nombre) throw new Fail(409, 'espera');
    return me;
  }
  if (is('POST', '/codigo')) {
    for (let i = 0; i < 5; i++) {
      const code = newCode();
      await db.prepare('UPDATE OR IGNORE jugadores SET codigo = ? WHERE uid = ?').bind(code, uid).run();
      const me = await player(db, uid);
      if (me.codigo === code) return me;
    }
    throw new Fail(500, 'interno');
  }
  if (is('GET', '/progreso')) {
    return (await db.prepare('SELECT json, actualizado FROM progreso WHERE uid = ?').bind(uid).first()) || { json: null };
  }
  if (is('PUT', '/progreso')) {
    const save = JSON.stringify(await readObject(request, MAX_SAVE));
    const query = new URL(request.url).searchParams;
    const [marca, base, previo] = ['marca', 'base', 'previo'].map((k) => Number(query.get(k)) || 0);
    if (!Number.isSafeInteger(marca) || marca <= 0) throw new Fail(400, 'formato');
    const row = await db.prepare('SELECT json, actualizado FROM progreso WHERE uid = ?').bind(uid).first();
    if (row?.json === save) return { actualizado: row.actualizado }; // sin cambios: no gasta escritura
    if (row && row.actualizado !== base && row.actualizado !== previo) throw new Fail(409, 'conflicto');
    await db
      .prepare('INSERT INTO progreso (uid, json, actualizado) SELECT ?1, ?2, ?3 WHERE EXISTS (SELECT 1 FROM jugadores WHERE uid = ?1) ON CONFLICT(uid) DO UPDATE SET json = excluded.json, actualizado = excluded.actualizado')
      .bind(uid, save, marca)
      .run();
    return { actualizado: marca };
  }
  if (is('GET', '/amigos')) {
    const { results } = await db
      .prepare('SELECT j.codigo, j.nombre, j.trofeos FROM amigos a JOIN jugadores j ON j.uid = a.amigo WHERE a.uid = ? ORDER BY j.trofeos DESC')
      .bind(uid)
      .all();
    return { amigos: results };
  }

  const removing = request.method === 'DELETE' && path.startsWith('/amigos/');
  if (is('POST', '/amigos') || removing) {
    const code = removing ? path.slice('/amigos/'.length) : (await readObject(request, 256)).codigo;
    if (typeof code !== 'string' || !CODE.test(code)) throw new Fail(400, 'formato');
    const friend = await db.prepare('SELECT uid, codigo, nombre, trofeos FROM jugadores WHERE codigo = ?').bind(code).first();
    if (!friend) throw new Fail(404, 'no-existe');
    const pair = [[uid, friend.uid], [friend.uid, uid]];
    if (removing) {
      await db.batch(pair.map((p) => db.prepare('DELETE FROM amigos WHERE uid = ? AND amigo = ?').bind(...p)));
      return { ok: true };
    }
    if (friend.uid === uid) throw new Fail(400, 'eres-tu');
    const already = await db.prepare('SELECT 1 AS si FROM amigos WHERE uid = ? AND amigo = ?').bind(uid, friend.uid).first();
    if (!already) {
      // el tope es aproximado: dos altas a la vez pueden pasarlo por poco
      if ((await friendCount(db, uid)) >= MAX_FRIENDS || (await friendCount(db, friend.uid)) >= MAX_FRIENDS) throw new Fail(409, 'lleno');
      // solo si los dos siguen existiendo: uno puede estar borrando su cuenta
      const add = 'INSERT OR IGNORE INTO amigos (uid, amigo) SELECT ?1, ?2 WHERE (SELECT COUNT(*) FROM jugadores WHERE uid IN (?1, ?2)) = 2';
      await db.batch(pair.map((p) => db.prepare(add).bind(...p)));
    }
    return { codigo: friend.codigo, nombre: friend.nombre, trofeos: friend.trofeos };
  }
  throw new Fail(404, 'no-encontrado');
}

/** @param verify (token, projectId) → uid o null (ver firebase.js) */
export async function handleApi(request, env, verify) {
  const origin = request.headers.get('Origin');
  const headers = { 'Cache-Control': 'no-store', Vary: 'Origin' };
  const reply = (status, body) => Response.json(body, { status, headers });
  if (!originAllowed(origin, env)) return reply(403, { error: 'origen' });
  if (origin) headers['Access-Control-Allow-Origin'] = origin;
  if (request.method === 'OPTIONS') {
    headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE';
    headers['Access-Control-Allow-Headers'] = 'Authorization, Content-Type';
    headers['Access-Control-Max-Age'] = '86400';
    return new Response(null, { status: 204, headers });
  }
  if (!env.DB || !env.FIREBASE_PROJECT_ID) return reply(503, { error: 'sin-configurar' });
  try {
    if (!(await within(env.API_LIMIT, request.headers.get('CF-Connecting-IP') || 'local'))) throw new Fail(429, 'abuso');
    const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1];
    const uid = token && (await verify(token, env.FIREBASE_PROJECT_ID));
    if (!uid) throw new Fail(401, 'sesion');
    return reply(200, await route(request, env, uid, new URL(request.url).pathname.slice('/api'.length)));
  } catch (e) {
    if (e instanceof Fail) return reply(e.status, { error: e.message });
    console.error(`API: ${e.message}`);
    return reply(500, { error: 'interno' });
  }
}
