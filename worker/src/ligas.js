// Ligas privadas. Se entra con un código; la clasificación de una liga son los puntos de sus miembros
// en la temporada en curso (liga.js los guarda por jugador y semana). Nunca se enseña el uid de nadie:
// dentro de la liga cada miembro es un `alias`.
//   GET    /api/ligas                    mis ligas (con mi puesto y mis puntos), la temporada y mi cupo de hoy
//   POST   /api/ligas                    {nombre} crea una y entra
//   POST   /api/ligas/unirse             {codigo}
//   GET    /api/ligas/CODIGO             clasificación, ganadores de jornada y campeón anterior (solo miembros)
//   PUT    /api/ligas/CODIGO             {nombre} · solo el creador
//   POST   /api/ligas/CODIGO/codigo      código nuevo · solo el creador
//   DELETE /api/ligas/CODIGO/yo          salir
//   DELETE /api/ligas/CODIGO/miembros/ALIAS   expulsar y vetar · solo el creador
// Errores: 400 formato · 403 `no-creador`/`vetado` · 404 `no-existe` · 409 `llena`/`maximo` · 429 `abuso`.
// Cada alta en una liga va en un solo INSERT…SELECT con los topes dentro: D1 ejecuta cada `batch` como
// una transacción, así que valen también con peticiones a la vez.
import { Fail } from './fallo.js';
import { within } from './comun.js';
import { quota, settleStale } from './liga.js';
import { semana, temporada, inicioTemporada, finTemporada, SEMANAS_TEMPORADA } from '../../src/calendario.js';
import { revisar, mostrable } from '../../src/nombreUsuario.js';

export const MAX_MEMBERS = 50;
export const MAX_LEAGUES = 4;
export const MIN_WEEKS = 2; // con menos semanas en la temporada no se nombra campeón
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32: sin 0/O ni 1/I
const CODE = new RegExp(`^[${ALPHABET}]{8}$`);
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => ALPHABET[b & 31]).join('');

async function byCode(db, code) {
  if (typeof code !== 'string' || !CODE.test(code)) throw new Fail(400, 'formato');
  const liga = await db.prepare('SELECT * FROM ligas WHERE codigo = ?').bind(code).first();
  if (!liga) throw new Fail(404, 'no-existe');
  return liga;
}

/** La liga con ese código, si el jugador es miembro; si no, es como si no existiera. */
async function mine(db, uid, code) {
  const liga = await byCode(db, code);
  const member = await db.prepare('SELECT alias FROM liga_miembros WHERE liga = ? AND uid = ?').bind(liga.id, uid).first();
  if (!member) throw new Fail(404, 'no-existe');
  return liga;
}

function ownedBy(liga, uid) {
  if (liga.creador !== uid) throw new Fail(403, 'no-creador');
}

const season = (now) => ({ n: temporada(now), semana: semana(now) - inicioTemporada(temporada(now)), fin: finTemporada(now) });

/** Sentencias que sacan a `uid` de una liga: cargo al más antiguo y, si queda vacía, se borra. */
export function leaveStatements(db, ligaId, uid) {
  return [
    db.prepare('DELETE FROM liga_miembros WHERE liga = ?1 AND uid = ?2').bind(ligaId, uid),
    db.prepare('DELETE FROM liga_extra WHERE liga = ?1 AND uid = ?2').bind(ligaId, uid),
    db
      .prepare(
        `UPDATE ligas SET miembros = (SELECT COUNT(*) FROM liga_miembros WHERE liga = ?1),
          creador = CASE WHEN creador = ?2 THEN IFNULL((SELECT uid FROM liga_miembros WHERE liga = ?1 ORDER BY entro, alias LIMIT 1), creador) ELSE creador END
        WHERE id = ?1`,
      )
      .bind(ligaId, uid),
    db.prepare('DELETE FROM ligas WHERE id = ?1 AND miembros = 0').bind(ligaId),
    ...['liga_extra', 'liga_vetos', 'palmares'].map((t) => db.prepare(`DELETE FROM ${t} WHERE liga = ?1 AND NOT EXISTS (SELECT 1 FROM ligas WHERE id = ?1)`).bind(ligaId)),
  ];
}

/**
 * Para borrar una cuenta: salir de todas sus ligas. Sin leer antes (una alta a la vez no deja nada suelto):
 * cada sentencia decide por sí misma con lo que hay en ese momento.
 */
export function deleteAccountStatements(db, uid) {
  const mineLeagues = 'SELECT liga FROM liga_miembros WHERE uid = ?1';
  return [
    db
      .prepare(
        `UPDATE ligas SET miembros = miembros - 1,
          creador = CASE WHEN creador = ?1 THEN IFNULL((SELECT uid FROM liga_miembros WHERE liga = ligas.id AND uid <> ?1 ORDER BY entro, alias LIMIT 1), creador) ELSE creador END
        WHERE id IN (${mineLeagues})`,
      )
      .bind(uid),
    ...['liga_extra', 'liga_vetos', 'palmares'].map((t) => db.prepare(`DELETE FROM ${t} WHERE liga IN (SELECT id FROM ligas WHERE miembros = 0 AND id IN (${mineLeagues}))`).bind(uid)),
    db.prepare(`DELETE FROM ligas WHERE miembros = 0 AND id IN (${mineLeagues})`).bind(uid),
    db.prepare('DELETE FROM liga_miembros WHERE uid = ?1').bind(uid),
  ];
}

async function list(db, uid, now) {
  await settleStale(db, uid, now);
  const { results } = await db
    .prepare('SELECT l.id, l.desde, l.codigo, l.nombre, l.miembros, l.creador = ?1 AS soyCreador FROM liga_miembros m JOIN ligas l ON l.id = m.liga WHERE m.uid = ?1 ORDER BY m.entro')
    .bind(uid)
    .all();
  // así el campeón de la temporada que acaba de cerrarse se guarda aunque nadie abra la liga a tiempo
  for (const l of results) await previousChampions(db, l, now);
  // tu puesto y tus puntos en cada liga, para enseñarlos en la tarjeta
  const ligas = [];
  for (const l of results) {
    const { sorted } = await table(db, l, now);
    const i = sorted.findIndex((r) => r.uid === uid);
    ligas.push({ codigo: l.codigo, nombre: l.nombre, miembros: l.miembros, soyCreador: !!l.soyCreador, puesto: i + 1, puntos: sorted[i]?.puntos ?? 0, lider: sorted[0]?.puntos ?? 0 });
  }
  return {
    temporada: season(now),
    cupo: (await quota(db, uid, now)).liga,
    ligas,
  };
}

async function create(db, uid, nombreEscrito, now) {
  const { nombre, error } = revisar(nombreEscrito);
  if (error) throw new Fail(400, error === 'formato' ? 'nombre-formato' : error);
  for (let i = 0; i < 5; i++) {
    const code = newCode();
    const [made] = await db.batch([
      db
        .prepare('INSERT OR IGNORE INTO ligas (codigo, nombre, creador, desde, creada) SELECT ?1, ?2, ?3, ?4, ?5 WHERE EXISTS (SELECT 1 FROM jugadores WHERE uid = ?3) AND (SELECT COUNT(*) FROM liga_miembros WHERE uid = ?3) < ?6')
        .bind(code, nombre, uid, semana(now), now, MAX_LEAGUES),
      db.prepare('INSERT INTO liga_miembros (liga, uid, alias, entro) SELECT id, ?2, 1, ?3 FROM ligas WHERE codigo = ?1 AND creador = ?2 AND miembros = 0').bind(code, uid, now),
      db.prepare('UPDATE ligas SET miembros = 1 WHERE codigo = ?1 AND creador = ?2 AND miembros = 0 AND EXISTS (SELECT 1 FROM liga_miembros m WHERE m.liga = ligas.id)').bind(code, uid),
    ]);
    if (made.meta.changes) return { codigo: code, nombre };
    const { n } = await db.prepare('SELECT COUNT(*) AS n FROM liga_miembros WHERE uid = ?').bind(uid).first();
    if (n >= MAX_LEAGUES) throw new Fail(409, 'maximo');
  }
  throw new Fail(500, 'interno');
}

async function join(db, uid, code, now) {
  const liga = await byCode(db, code);
  if (await db.prepare('SELECT 1 AS si FROM liga_vetos WHERE liga = ? AND uid = ?').bind(liga.id, uid).first()) throw new Fail(403, 'vetado');
  const [added] = await db.batch([
    db
      .prepare(
        `INSERT OR IGNORE INTO liga_miembros (liga, uid, alias, entro)
        SELECT ?1, ?2, (SELECT alias_sig FROM ligas WHERE id = ?1), ?3
        WHERE EXISTS (SELECT 1 FROM ligas WHERE id = ?1) AND EXISTS (SELECT 1 FROM jugadores WHERE uid = ?2)
          AND (SELECT COUNT(*) FROM liga_miembros WHERE liga = ?1) < ?4 AND (SELECT COUNT(*) FROM liga_miembros WHERE uid = ?2) < ?5`,
      )
      .bind(liga.id, uid, now, MAX_MEMBERS, MAX_LEAGUES),
    db.prepare('UPDATE ligas SET alias_sig = alias_sig + 1 WHERE id = ?1 AND EXISTS (SELECT 1 FROM liga_miembros WHERE liga = ?1 AND uid = ?2 AND entro = ?3 AND alias = ligas.alias_sig)').bind(liga.id, uid, now),
    db.prepare('UPDATE ligas SET miembros = (SELECT COUNT(*) FROM liga_miembros WHERE liga = ?1) WHERE id = ?1').bind(liga.id),
  ]);
  if (!added.meta.changes) {
    if (await db.prepare('SELECT 1 AS si FROM liga_miembros WHERE liga = ? AND uid = ?').bind(liga.id, uid).first()) return { codigo: liga.codigo, nombre: liga.nombre }; // ya estaba
    const { n } = await db.prepare('SELECT COUNT(*) AS n FROM liga_miembros WHERE liga = ?').bind(liga.id).first();
    throw new Fail(409, n >= MAX_MEMBERS ? 'llena' : 'maximo');
  }
  return { codigo: liga.codigo, nombre: liga.nombre };
}

/** Puntos de los miembros entre dos semanas: { uid → { uid, alias, nombre, trofeos, puntos, ganadas, semanas: Map semana → {puntos, ganadas} } } */
async function standings(db, ligaId, from, to, joinedBefore = Infinity) {
  const [members, weeks, extras] = await Promise.all([
    db.prepare('SELECT m.uid, m.alias, m.entro, j.nombre, j.trofeos FROM liga_miembros m JOIN jugadores j ON j.uid = m.uid WHERE m.liga = ?').bind(ligaId).all(),
    db
      .prepare('SELECT s.uid, s.semana, s.puntos, s.ganadas FROM liga_miembros m JOIN semanas s ON s.uid = m.uid AND s.semana BETWEEN ?2 AND ?3 WHERE m.liga = ?1')
      .bind(ligaId, from, to)
      .all(),
    db.prepare('SELECT uid, semana, puntos FROM liga_extra WHERE liga = ?1 AND semana BETWEEN ?2 AND ?3').bind(ligaId, from, to).all(),
  ]);
  const rows = new Map(members.results.filter((m) => m.entro < joinedBefore).map((m) => [m.uid, { uid: m.uid, alias: m.alias, nombre: mostrable(m.nombre) || 'Jugador', trofeos: m.trofeos, puntos: 0, ganadas: 0, semanas: new Map() }]));
  const week = (r, w) => r.semanas.get(w) || r.semanas.set(w, { puntos: 0, ganadas: 0 }).get(w);
  for (const x of weeks.results) {
    const r = rows.get(x.uid);
    if (!r) continue;
    r.puntos += x.puntos;
    r.ganadas += x.ganadas;
    Object.assign(week(r, x.semana), { puntos: x.puntos, ganadas: x.ganadas });
  }
  for (const x of extras.results) {
    const r = rows.get(x.uid);
    if (!r) continue;
    r.puntos += x.puntos;
    week(r, x.semana).puntos += x.puntos;
  }
  return rows;
}

/** Quien va primero (puntos, luego victorias, luego trofeos); si sigue el empate, todos los empatados. Sin puntos, nadie. */
function leaders(entries) {
  const top = [...entries].sort((a, b) => b.puntos - a.puntos || b.ganadas - a.ganadas || b.trofeos - a.trofeos);
  if (!top.length || top[0].puntos <= 0) return [];
  return top.filter((e) => e.puntos === top[0].puntos && e.ganadas === top[0].ganadas && e.trofeos === top[0].trofeos);
}

/** Campeones de la temporada anterior: se calculan una vez, la primera vez que alguien mira la liga, y se guardan. */
async function previousChampions(db, liga, now) {
  const last = temporada(now) - 1;
  const from = Math.max(inicioTemporada(last), liga.desde);
  const to = inicioTemporada(last + 1) - 1;
  if (from > to) return []; // la liga no existía
  let saved = (await db.prepare('SELECT nombre FROM palmares WHERE liga = ? AND temporada = ?').bind(liga.id, last).all()).results;
  if (!saved.length) {
    // solo cuentan quienes estaban cuando empezó la temporada siguiente: entrar después no da títulos de antes
    const rows = [...(await standings(db, liga.id, from, to, finTemporada(now) - SEMANAS_TEMPORADA * 7 * 86400_000)).values()];
    const champions = to - from + 1 >= MIN_WEEKS && rows.filter((r) => r.puntos > 0).length >= 2 ? leaders(rows) : [];
    // sin campeón se guarda una fila vacía, para no volver a calcularlo
    await db.batch(
      (champions.length ? champions : [{ uid: '', nombre: '' }]).map((c) =>
        db.prepare('INSERT OR IGNORE INTO palmares (liga, temporada, uid, nombre) VALUES (?, ?, ?, ?)').bind(liga.id, last, c.uid, c.nombre),
      ),
    );
    saved = champions;
  }
  return saved.map((s) => s.nombre).filter(Boolean);
}

/** Clasificación de la temporada en curso de una liga, ya ordenada. */
async function table(db, liga, now) {
  const from = Math.max(inicioTemporada(temporada(now)), liga.desde);
  const to = semana(now);
  const rows = await standings(db, liga.id, from, to);
  const sorted = [...rows.values()].sort((a, b) => b.puntos - a.puntos || b.ganadas - a.ganadas || b.trofeos - a.trofeos || a.alias - b.alias);
  return { from, to, rows, sorted };
}

async function view(db, uid, code, now) {
  const liga = await mine(db, uid, code);
  const t = temporada(now);
  const { from, to, rows, sorted } = await table(db, liga, now);
  const filas = sorted
    .map((r) => ({ alias: r.alias, nombre: r.nombre, trofeos: r.trofeos, puntos: r.puntos, semana: r.semanas.get(to)?.puntos ?? 0, yo: r.uid === uid }));
  const jornadas = [];
  for (let w = from; w < to; w++) {
    const winners = leaders([...rows.values()].map((r) => ({ ...r, ...(r.semanas.get(w) || { puntos: 0, ganadas: 0 }) })));
    if (winners.length) jornadas.push({ semana: w - inicioTemporada(t), alias: winners.map((x) => x.alias) });
  }
  return {
    codigo: liga.codigo,
    nombre: liga.nombre,
    soyCreador: liga.creador === uid,
    miembros: filas.length,
    temporada: { ...season(now), desde: from - inicioTemporada(t) },
    filas,
    jornadas,
    campeonAnterior: await previousChampions(db, liga, now),
  };
}

/** Rutas bajo /ligas; `undefined` si la ruta no es de ligas. */
export async function leagueRoute({ db, env, request, uid, path, body, now = Date.now() }) {
  const m = path.match(/^\/ligas(?:\/([^/]+))?(?:\/(yo|codigo|miembros\/\d{1,9}))?$/);
  if (!m) return undefined;
  const [, code, sub] = m;
  const method = request.method;
  const limited = async () => {
    if (!(await within(env.LIGA_LIMIT, uid))) throw new Fail(429, 'abuso');
  };
  if (!code) {
    if (method === 'GET') return list(db, uid, now);
    if (method === 'POST') {
      await limited();
      return create(db, uid, (await body(256)).nombre, now);
    }
    return undefined;
  }
  if (code === 'unirse' && !sub && method === 'POST') {
    await limited();
    return join(db, uid, (await body(256)).codigo, now);
  }
  if (!sub && method === 'GET') return view(db, uid, code, now);
  if (!sub && method === 'PUT') {
    await limited();
    const liga = await mine(db, uid, code);
    ownedBy(liga, uid);
    const { nombre, error } = revisar((await body(256)).nombre);
    if (error) throw new Fail(400, error === 'formato' ? 'nombre-formato' : error);
    await db.prepare('UPDATE ligas SET nombre = ? WHERE id = ?').bind(nombre, liga.id).run();
    return { codigo: liga.codigo, nombre };
  }
  if (sub === 'codigo' && method === 'POST') {
    await limited();
    const liga = await mine(db, uid, code);
    ownedBy(liga, uid);
    for (let i = 0; i < 5; i++) {
      const fresh = newCode();
      const { meta } = await db.prepare('UPDATE OR IGNORE ligas SET codigo = ? WHERE id = ?').bind(fresh, liga.id).run();
      if (meta.changes) return { codigo: fresh, nombre: liga.nombre };
    }
    throw new Fail(500, 'interno');
  }
  if (sub === 'yo' && method === 'DELETE') {
    const liga = await mine(db, uid, code);
    await db.batch(leaveStatements(db, liga.id, uid));
    return { ok: true };
  }
  if (sub?.startsWith('miembros/') && method === 'DELETE') {
    const liga = await mine(db, uid, code);
    ownedBy(liga, uid);
    const target = await db.prepare('SELECT uid FROM liga_miembros WHERE liga = ? AND alias = ?').bind(liga.id, Number(sub.slice('miembros/'.length))).first();
    if (!target) throw new Fail(404, 'no-existe');
    if (target.uid === uid) throw new Fail(400, 'eres-tu');
    await db.batch([db.prepare('INSERT OR IGNORE INTO liga_vetos (liga, uid) VALUES (?, ?)').bind(liga.id, target.uid), ...leaveStatements(db, liga.id, target.uid)]);
    return { ok: true };
  }
  return undefined;
}
