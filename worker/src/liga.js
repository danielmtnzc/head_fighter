// Resultados online: trofeos y puntos de liga. Solo el servidor los suma.
// Con dos cuentas puntúa cuando los dos informan lo mismo (o uno solo, pasados 5 minutos), hasta
// PAIR_CAP partidas por pareja y día. Con una sola cuenta (bot o rival sin perfil) se cree a quien
// informa. Por eso nadie suma más de DAY_CAP victorias o empates al día, juegue contra quien juegue:
// es lo máximo que puede inflar un tramposo (bots, cuentas de relleno…).
// A la liga solo van las LEAGUE_CAP primeras partidas puntuadas de cada día. Ganar a alguien con
// quien se comparte liga suma DUEL_EXTRA más, solo en las ligas compartidas.
// D1 ejecuta cada `batch` como una transacción: así los topes valen también con peticiones a la vez.
import { Fail } from './fallo.js';
import { dia, semana } from '../../src/calendario.js';

export const WIN_TROPHIES = 30;
const OPPOSITE = { victoria: 'derrota', derrota: 'victoria', empate: 'empate' };
const POINTS = { victoria: 3, empate: 1, derrota: 0 };
export const DUEL_EXTRA = 2;
export const LEAGUE_CAP = 10;
export const PAIR_CAP = 3;
export const DAY_CAP = 15; // al llegar, ese jugador ya no suma ni resta ese día
export const MIN_MS = 15_000; // antes de esto no se admite una victoria contra el bot
export const ALONE_MS = 5 * 60_000; // un informe sin respuesta vale pasado esto
export const LEFT_MS = 10 * 60_000; // contra el bot, sin informar pasado esto es derrota
const START_MS = 5_000; // entre dos altas del mismo jugador
const KEEP_MS = 24 * 3600_000;
const KEEP_WEEKS = 8;

// perder quita más cuanto más arriba se está
const CHANGE = `(CASE ?1 WHEN 'victoria' THEN ${WIN_TROPHIES} WHEN 'derrota' THEN -(CASE WHEN trofeos < 150 THEN 5 WHEN trofeos < 300 THEN 10 ELSE 15 END) ELSE 0 END)`;
// la partida de esta transacción le ha puntuado y entra en el cupo del día (?1 = uid, ?2 = sello)
const IN_QUOTA = `EXISTS (SELECT 1 FROM jugadores WHERE uid = ?1 AND ultima = ?2 AND jugadas_dia <= ${LEAGUE_CAP})`;

/** Suma a un jugador si esa transacción cerró la partida y no ha llegado a los topes. */
function score(db, uid, result, now, id, seal, pair) {
  const today = (column) => `(CASE WHEN dia = ?3 THEN ${column} ELSE 0 END)`;
  const limit = pair ? ' AND (SELECT jugadas FROM parejas WHERE a = ?8 AND b = ?9) <= ?10' : '';
  return db
    .prepare(
      `UPDATE jugadores SET trofeos = MAX(0, trofeos + ${CHANGE}), trofeos_max = MAX(trofeos_max, trofeos + ${CHANGE}),
        ganadas_dia = ${today('ganadas_dia')} + ?2, jugadas_dia = ${today('jugadas_dia')} + 1, dia = ?3, ultima = ?7
      WHERE uid = ?4 AND ${today('ganadas_dia')} < ?5 AND EXISTS (SELECT 1 FROM partidas WHERE id = ?6 AND sello = ?7)${limit}`,
    )
    .bind(result, result === 'derrota' ? 0 : 1, dia(now), uid, DAY_CAP, id, seal, ...(pair ? [...pair, PAIR_CAP] : []));
}

/** Puntos de liga de la semana; va detrás de `score` en la misma transacción. */
const weekPoints = (db, uid, result, now, seal) =>
  db
    .prepare(
      `INSERT INTO semanas (uid, semana, puntos, ganadas) SELECT ?1, ?3, ?4, ?5 WHERE ${IN_QUOTA}
      ON CONFLICT(uid, semana) DO UPDATE SET puntos = puntos + ?4, ganadas = ganadas + ?5`,
    )
    .bind(uid, seal, semana(now), POINTS[result], result === 'victoria' ? 1 : 0);

/** El extra del duelo directo, en cada liga que comparten. */
const duelPoints = (db, winner, loser, now, seal) =>
  db
    .prepare(
      `INSERT INTO liga_extra (liga, uid, semana, puntos)
      SELECT m.liga, ?1, ?3, ?4 FROM liga_miembros m JOIN liga_miembros r ON r.liga = m.liga AND r.uid = ?5
      WHERE m.uid = ?1 AND ${IN_QUOTA}
      ON CONFLICT(liga, uid, semana) DO UPDATE SET puntos = puntos + ?4`,
    )
    .bind(winner, seal, semana(now), DUEL_EXTRA, loser);

/** Cierra la partida una sola vez, aunque lleguen dos peticiones a la vez. */
const claim = (db, id, seal) => db.prepare("UPDATE partidas SET estado = 'hecha', sello = ?2 WHERE id = ?1 AND estado = 'abierta'").bind(id, seal);

/** → true si le ha sumado (o restado), false si lo frena un tope, null si ya estaba cerrada */
async function settleSolo(db, row, uid, result, now) {
  const seal = crypto.randomUUID();
  const [closed, mine] = await db.batch([claim(db, row.id, seal), score(db, uid, result, now, row.id, seal), weekPoints(db, uid, result, now, seal)]);
  return closed.meta.changes ? mine.meta.changes === 1 : null;
}

/** @param resultA resultado visto por `row.a` → { [uid]: true si le ha sumado }, o null si ya estaba cerrada */
async function settlePair(db, row, resultA, now) {
  const seal = crypto.randomUUID();
  const pair = row.a < row.b ? [row.a, row.b] : [row.b, row.a];
  const resultB = OPPOSITE[resultA];
  const count = db
    .prepare(
      `INSERT INTO parejas (a, b, dia, jugadas) SELECT ?1, ?2, ?3, 1 WHERE EXISTS (SELECT 1 FROM partidas WHERE id = ?4 AND sello = ?5)
      ON CONFLICT(a, b) DO UPDATE SET jugadas = CASE WHEN dia = ?3 THEN jugadas + 1 ELSE 1 END, dia = ?3`,
    )
    .bind(...pair, dia(now), row.id, seal);
  const [closed, , a, b] = await db.batch([
    claim(db, row.id, seal),
    count,
    score(db, row.a, resultA, now, row.id, seal, pair),
    score(db, row.b, resultB, now, row.id, seal, pair),
    weekPoints(db, row.a, resultA, now, seal),
    weekPoints(db, row.b, resultB, now, seal),
    ...(resultA === 'empate' ? [] : [duelPoints(db, ...(resultA === 'victoria' ? [row.a, row.b] : [row.b, row.a]), now, seal)]),
  ]);
  return closed.meta.changes ? { [row.a]: a.meta.changes === 1, [row.b]: b.meta.changes === 1 } : null;
}

const isRoom = (id) => id.includes(':');
const openMatches = async (db, uid) =>
  (await db.prepare("SELECT * FROM partidas WHERE (a = ?1 OR b = ?1) AND estado = 'abierta'").bind(uid).all()).results;

/**
 * Partidas de sala con un solo informe desde hace rato: el otro cerró sin avisar o no tiene cuenta.
 * No se cierran antes para que nadie pueda estropear la partida de otro dándola de alta él solo.
 */
export async function settleStale(db, uid, now = Date.now()) {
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
  for (const table of ['semanas', 'liga_extra']) await db.prepare(`DELETE FROM ${table} WHERE uid = ?1 AND semana < ?2`).bind(uid, semana(now) - KEEP_WEEKS).run();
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

/** Trofeos y cupo de liga de un jugador: → { trofeos, liga: { puntos (esta semana), hoy, cupo } } */
export async function quota(db, uid, now = Date.now()) {
  const me = await db
    .prepare(
      `SELECT trofeos, CASE WHEN dia = ?2 THEN MIN(jugadas_dia, ?4) ELSE 0 END AS hoy,
        IFNULL((SELECT puntos FROM semanas WHERE uid = ?1 AND semana = ?3), 0) AS puntos FROM jugadores WHERE uid = ?1`,
    )
    .bind(uid, dia(now), semana(now), LEAGUE_CAP)
    .first();
  return { trofeos: me.trofeos, liga: { puntos: me.puntos, hoy: me.hoy, cupo: LEAGUE_CAP } };
}

/** → { estado: 'hecha' | 'tope' | 'pendiente' | 'disputa', trofeos, liga: { puntos, hoy, cupo } } */
export async function report(db, uid, { id, resultado }, now = Date.now()) {
  if (typeof id !== 'string' || id.length > 80 || !Object.hasOwn(OPPOSITE, resultado)) throw new Fail(400, 'formato');
  let row = await db.prepare('SELECT * FROM partidas WHERE id = ?').bind(id).first();
  if (!row || (row.a !== uid && row.b !== uid)) throw new Fail(404, 'no-existe');
  const answer = async (estado) => ({ estado, ...(await quota(db, uid, now)) });
  if (row.estado !== 'abierta') return answer('hecha');
  if (!isRoom(id)) {
    if (resultado !== 'derrota' && now - row.creada < MIN_MS) throw new Fail(409, 'pronto');
    return answer((await settleSolo(db, row, uid, resultado, now)) === false ? 'tope' : 'hecha');
  }
  await db.prepare(`UPDATE partidas SET ${row.a === uid ? 'inf_a' : 'inf_b'} = ?2 WHERE id = ?1`).bind(id, resultado).run();
  row = await db.prepare('SELECT * FROM partidas WHERE id = ?').bind(id).first();
  if (!row.inf_a || !row.inf_b) return answer('pendiente');
  // si discrepan queda abierta: el invitado puede corregir su informe
  if (row.inf_a !== OPPOSITE[row.inf_b]) return answer('disputa');
  return answer((await settlePair(db, row, row.inf_a, now))?.[uid] === false ? 'tope' : 'hecha');
}
