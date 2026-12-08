// Denuncias de nombres. Solo se denuncia a quien ha jugado contigo (la partida lo demuestra) y se
// guarda el nombre que tiene en el servidor, no el que diga el móvil. Con REPORTS denunciantes
// distintos el nombre se cambia solo por uno al azar y no se puede elegir otro en una semana. Solo
// cuentan las cuentas con más de un día, para que no valga crearlas en el momento.
// Para revisarlas: npx wrangler d1 execute head-fighter --remote --command "SELECT * FROM denuncias"
import { Fail } from './fallo.js';
import { mostrable, CAMBIOS_GRATIS, ESPERA_MS } from '../../src/nombreUsuario.js';

export const REPORTS = 3;
export const PENALTY_MS = 7 * 86400_000;
export const MIN_AGE_MS = 86400_000;

/** @param newName () → nombre al azar */
export async function accuse(db, uid, { id }, newName, now = Date.now()) {
  if (typeof id !== 'string' || id.length > 80) throw new Fail(400, 'formato');
  const match = await db.prepare('SELECT a, b FROM partidas WHERE id = ?').bind(id).first();
  if (!match || (match.a !== uid && match.b !== uid)) throw new Fail(404, 'no-existe');
  const rival = match.a === uid ? match.b : match.a;
  const row = rival && (await db.prepare('SELECT nombre FROM jugadores WHERE uid = ?').bind(rival).first());
  if (!row || !mostrable(row.nombre)) return { ok: true }; // sin cuenta no hay nombre que revisar
  await db.prepare('INSERT OR IGNORE INTO denuncias (denunciado, nombre, denunciante, creada) VALUES (?, ?, ?, ?)').bind(rival, row.nombre, uid, now).run();
  const { n } = await db
    .prepare('SELECT COUNT(*) AS n FROM denuncias d JOIN jugadores j ON j.uid = d.denunciante WHERE d.denunciado = ? AND d.nombre = ? AND j.creado <= ?')
    .bind(rival, row.nombre, now - MIN_AGE_MS)
    .first();
  if (n >= REPORTS) {
    await db
      .prepare('UPDATE jugadores SET nombre = ?1, nombre_cambios = ?2, nombre_desde = MAX(nombre_desde, ?3) WHERE uid = ?4 AND nombre = ?5')
      .bind(newName(), CAMBIOS_GRATIS, now - ESPERA_MS + PENALTY_MS, rival, row.nombre)
      .run();
  }
  return { ok: true };
}
