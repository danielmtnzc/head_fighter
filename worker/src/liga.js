// Resultados online: trofeos, liga semanal y cara a cara. Solo el servidor los suma.
// Con dos cuentas puntúa cuando los dos informan lo mismo (o uno solo, pasados 5 minutos), hasta
// PAIR_CAP partidas por pareja y semana. Con una sola cuenta (bot o rival sin perfil) se cree a quien
// informa. Por eso nadie suma más de DAY_CAP victorias o empates al día, juegue contra quien juegue:
// es lo máximo que puede inflar un tramposo (bots, cuentas de relleno…).
// D1 ejecuta cada `batch` como una transacción: así los topes valen también con peticiones a la vez.
import { Fail } from './fallo.js';

export const TROPHIES = { victoria: 30, derrota: -20, empate: 0 };
const POINTS = { victoria: 3, empate: 1, derrota: 0 };
const OPPOSITE = { victoria: 'derrota', derrota: 'victoria', empate: 'empate' };
export const PAIR_CAP = 5;
export const DAY_CAP = 15; // al llegar, ese jugador ya no suma ni resta ese día
export const MIN_MS = 15_000; // antes de esto no se admite una victoria contra el bot
export const ALONE_MS = 5 * 60_000; // un informe sin respuesta vale pasado esto
export const LEFT_MS = 10 * 60_000; // contra el bot, sin informar pasado esto es derrota
const START_MS = 5_000; // entre dos altas del mismo jugador
const KEEP_MS = 24 * 3600_000;

const WEEK0 = Date.UTC(2026, 0, 5); // lunes
export const weekOf = (now) => Math.floor((now - WEEK0) / (7 * 86400_000));
const dayOf = (now) => Math.floor(now / 86400_000);
const daysLeft = (now) => 7 - (Math.floor((now - WEEK0) / 86400_000) % 7);

/** Suma a un jugador si esa transacción cerró la partida y no ha llegado a los topes. */
function score(db, uid, result, now, id, seal, pair) {
  const today = '(CASE WHEN dia = ?5 THEN ganadas_dia ELSE 0 END)';
  const limit = pair ? ' AND (SELECT jugadas FROM parejas WHERE a = ?10 AND b = ?11) <= ?12' : '';
  return db
    .prepare(
      `UPDATE jugadores SET trofeos = MAX(0, trofeos + ?1), liga_puntos = CASE WHEN liga_semana = ?2 THEN liga_puntos + ?3 ELSE ?3 END,
        liga_semana = ?2, ganadas_dia = ${today} + ?4, dia = ?5
      WHERE uid = ?6 AND ${today} < ?7 AND EXISTS (SELECT 1 FROM partidas WHERE id = ?8 AND sello = ?9)${limit}`,
    )
    .bind(TROPHIES[result], weekOf(now), POINTS[result], result === 'derrota' ? 0 : 1, dayOf(now), uid, DAY_CAP, id, seal, ...(pair ? [...pair, PAIR_CAP] : []));
}

/** Cierra la partida una sola vez, aunque lleguen dos peticiones a la vez. */
const claim = (db, id, seal) => db.prepare("UPDATE partidas SET estado = 'hecha', sello = ?2 WHERE id = ?1 AND estado = 'abierta'").bind(id, seal);

/** → true si le ha sumado (o restado) */
async function settleSolo(db, row, uid, result, now) {
  const seal = crypto.randomUUID();
  const [, mine] = await db.batch([claim(db, row.id, seal), score(db, uid, result, now, row.id, seal)]);
  return mine.meta.changes === 1;
}

/** @param resultA resultado visto por `row.a` → { [uid]: true si le ha sumado } */
async function settlePair(db, row, resultA, now) {
  const seal = crypto.randomUUID();
  const pair = row.a < row.b ? [row.a, row.b] : [row.b, row.a];
  const winner = resultA === 'victoria' ? row.a : resultA === 'derrota' ? row.b : null;
  // el cara a cara cuenta siempre; los trofeos y la liga, hasta los topes
  const record = db
    .prepare(
      `INSERT INTO parejas (a, b, semana, jugadas, victorias_a, victorias_b)
      SELECT ?1, ?2, ?3, 1, ?4, ?5 WHERE EXISTS (SELECT 1 FROM partidas WHERE id = ?6 AND sello = ?7)
      ON CONFLICT(a, b) DO UPDATE SET jugadas = CASE WHEN semana = ?3 THEN jugadas + 1 ELSE 1 END, semana = ?3,
        victorias_a = victorias_a + ?4, victorias_b = victorias_b + ?5`,
    )
    .bind(...pair, weekOf(now), winner === pair[0] ? 1 : 0, winner === pair[1] ? 1 : 0, row.id, seal);
  const [, , a, b] = await db.batch([
    claim(db, row.id, seal),
    record,
    score(db, row.a, resultA, now, row.id, seal, pair),
    score(db, row.b, OPPOSITE[resultA], now, row.id, seal, pair),
  ]);
  return { [row.a]: a.meta.changes === 1, [row.b]: b.meta.changes === 1 };
}

const isRoom = (id) => id.includes(':');
const openMatches = async (db, uid) =>
  (await db.prepare("SELECT * FROM partidas WHERE (a = ?1 OR b = ?1) AND estado = 'abierta'").bind(uid).all()).results;

/**
 * Partidas de sala con un solo informe desde hace rato: el otro cerró sin avisar o no tiene cuenta.
 * No se cierran antes para que nadie pueda estropear la partida de otro dándola de alta él solo.
 */
async function settleStale(db, uid, now) {
  for (const row of await openMatches(db, uid)) {
    if (!isRoom(row.id) || now - row.creada < ALONE_MS || !row.inf_a === !row.inf_b) continue;
    if (row.a && row.b) await settlePair(db, row, row.inf_a || OPPOSITE[row.inf_b], now);
    else await settleSolo(db, row, row.a || row.b, row.inf_a || row.inf_b, now);
  }
}

/**
 * Alta de un combate que empieza.
 * @param room { id, round, seat } comprobado en la sala, o null (contra el bot)
 */
export async function startMatch(db, uid, room, n, now = Date.now()) {
  const id = room ? `${room.id}:${room.round}:${n}` : crypto.randomUUID();
  const recent = await db
    .prepare('SELECT 1 AS si FROM partidas WHERE (a = ?1 OR b = ?1) AND id <> ?2 AND creada > ?3 AND creada <= ?4')
    .bind(uid, id, now - START_MS, now)
    .first();
  if (recent) throw new Fail(429, 'abuso');
  await settleStale(db, uid, now);
  // un combate contra el bot que se dejó sin informar es una derrota (con margen: otro dispositivo)
  for (const row of await openMatches(db, uid)) {
    if (!isRoom(row.id) && now - row.creada >= LEFT_MS) await settleSolo(db, row, uid, 'derrota', now);
  }
  await db.prepare('DELETE FROM partidas WHERE (a = ?1 OR b = ?1) AND creada < ?2').bind(uid, now - KEEP_MS).run();
  const [mine, other] = room?.seat === 1 ? ['b', 'a'] : ['a', 'b'];
  if (room) {
    // el asiento queda para la primera cuenta que lo usa: si no, un solo jugador podría sentar a
    // varias suyas contra el mismo rival (trofeos y denuncias). «;» es el carácter tras «:»
    const prefix = `${room.id}:${room.round}`;
    const taken = await db.prepare(`SELECT 1 AS si FROM partidas WHERE id >= ?1 AND id < ?2 AND ${mine} <> ?3`).bind(`${prefix}:`, `${prefix};`, uid).first();
    if (taken) throw new Fail(409, 'ocupada');
  }
  await db.prepare('INSERT OR IGNORE INTO partidas (id, creada) VALUES (?, ?)').bind(id, now).run();
  await db.prepare(`UPDATE partidas SET ${mine} = ?2 WHERE id = ?1 AND estado = 'abierta' AND ${mine} IS NULL AND IFNULL(${other}, '') <> ?2`).bind(id, uid).run();
  const row = await db.prepare('SELECT * FROM partidas WHERE id = ?').bind(id).first();
  if (row[mine] !== uid) throw new Fail(409, 'ocupada');
  return { id };
}

/** → { estado: 'hecha' | 'tope' | 'pendiente' | 'disputa', trofeos } */
export async function report(db, uid, { id, resultado }, now = Date.now()) {
  if (typeof id !== 'string' || id.length > 80 || !Object.hasOwn(OPPOSITE, resultado)) throw new Fail(400, 'formato');
  let row = await db.prepare('SELECT * FROM partidas WHERE id = ?').bind(id).first();
  if (!row || (row.a !== uid && row.b !== uid)) throw new Fail(404, 'no-existe');
  const answer = async (estado) => ({ estado, trofeos: (await db.prepare('SELECT trofeos FROM jugadores WHERE uid = ?').bind(uid).first()).trofeos });
  if (row.estado !== 'abierta') return answer('hecha');
  if (!isRoom(id)) {
    if (resultado !== 'derrota' && now - row.creada < MIN_MS) throw new Fail(409, 'pronto');
    return answer((await settleSolo(db, row, uid, resultado, now)) ? 'hecha' : 'tope');
  }
  await db.prepare(`UPDATE partidas SET ${row.a === uid ? 'inf_a' : 'inf_b'} = ?2 WHERE id = ?1`).bind(id, resultado).run();
  row = await db.prepare('SELECT * FROM partidas WHERE id = ?').bind(id).first();
  if (!row.inf_a || !row.inf_b) return answer('pendiente');
  // si discrepan queda abierta: el invitado puede corregir su informe
  if (row.inf_a !== OPPOSITE[row.inf_b]) return answer('disputa');
  return answer((await settlePair(db, row, row.inf_a, now))[uid] === false ? 'tope' : 'hecha');
}

/** Tú y tus amigos, ordenados por los puntos de esta semana. */
export async function league(db, uid, now = Date.now()) {
  await settleStale(db, uid, now);
  const { results } = await db
    .prepare(
      `SELECT j.codigo, j.nombre, j.trofeos, CASE WHEN j.liga_semana = ?2 THEN j.liga_puntos ELSE 0 END AS puntos, j.uid = ?1 AS yo,
        IFNULL(CASE WHEN p.a = ?1 THEN p.victorias_a ELSE p.victorias_b END, 0) AS ganadas,
        IFNULL(CASE WHEN p.a = ?1 THEN p.victorias_b ELSE p.victorias_a END, 0) AS perdidas
      FROM jugadores j LEFT JOIN parejas p ON p.a = MIN(?1, j.uid) AND p.b = MAX(?1, j.uid)
      WHERE j.uid = ?1 OR j.uid IN (SELECT amigo FROM amigos WHERE uid = ?1)
      ORDER BY puntos DESC, j.trofeos DESC, j.nombre`,
    )
    .bind(uid, weekOf(now))
    .all();
  return { filas: results, dias: daysLeft(now) };
}
