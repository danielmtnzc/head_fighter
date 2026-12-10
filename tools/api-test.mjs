// Prueba la API de cuentas sin Cloudflare ni Firebase: D1 simulado con node:sqlite y tokens
// firmados con una clave propia.   node tools/api-test.mjs
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { handleApi } from '../worker/src/api.js';
import { createVerifier } from '../worker/src/firebase.js';
import { REPORTS } from '../worker/src/denuncias.js';
import { revisar, mostrable } from '../src/nombreUsuario.js';
import { semana, temporada, finTemporada, inicioTemporada } from '../src/calendario.js';
import { leagueRoute, MAX_MEMBERS, MAX_LEAGUES } from '../worker/src/ligas.js';
import { startMatch, report, settleStale, PAIR_CAP, LEAGUE_CAP, DUEL_EXTRA, DAY_CAP, MIN_MS, ALONE_MS, LEFT_MS } from '../worker/src/liga.js';

let failures = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FALLO'} ${name}${ok ? '' : ` ${detail}`}`);
};

const sqlite = new DatabaseSync(':memory:');
for (const file of ['0001_cuentas.sql', '0002_liga.sql', '0003_nombre.sql', '0004_denuncias.sql', '0005_ligas.sql']) sqlite.exec(readFileSync(new URL(`../worker/migrations/${file}`, import.meta.url), 'utf8'));
/** Lo que usa la API de D1: prepare().bind().first/all/run y batch(). */
const DB = {
  prepare(sql) {
    let args = [];
    const numbered = /\?\d/.test(sql);
    const run = (method) => (numbered ? sqlite.prepare(sql)[method](Object.fromEntries(args.map((v, i) => [`?${i + 1}`, v]))) : sqlite.prepare(sql)[method](...args));
    const stmt = {
      bind: (...a) => ((args = a), stmt),
      first: async () => run('get') ?? null,
      all: async () => ({ results: run('all') }),
      run: async () => ({ meta: run('run') }),
    };
    return stmt;
  },
  // como en D1, cada batch es una transacción: no se mezcla con otro
  batch(list) {
    const done = queue.then(async () => {
      const out = [];
      for (const s of list) out.push(await s.run());
      return out;
    });
    queue = done.catch(() => {});
    return done;
  },
};
let queue = Promise.resolve();

const PROJECT = 'prueba';
const RSA = { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };
const good = await crypto.subtle.generateKey(RSA, true, ['sign', 'verify']);
const evil = await crypto.subtle.generateKey(RSA, true, ['sign', 'verify']);
const jwk = { ...(await crypto.subtle.exportKey('jwk', good.publicKey)), kid: 'k1' };
const verify = createVerifier(async () => ({ keys: [jwk], maxAge: 3600 }));

const b64 = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
async function token(sub, { claims = {}, head = {}, key = good.privateKey } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const data = `${b64({ alg: 'RS256', kid: 'k1', ...head })}.${b64({ aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, sub, iat: now, auth_time: now, exp: now + 3600, ...claims })}`;
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, Buffer.from(data));
  return `${data}.${Buffer.from(sig).toString('base64url')}`;
}

const env = { DB, FIREBASE_PROJECT_ID: PROJECT, ALLOWED_ORIGINS: 'https://juego.example' };
async function call(method, path, tok, body, { origin, e = env } = {}) {
  const headers = {};
  if (tok) headers.Authorization = `Bearer ${tok}`;
  if (origin) headers.Origin = origin;
  const res = await handleApi(new Request(`https://x/api${path}`, { method, headers, body: typeof body === 'object' ? JSON.stringify(body) : body }), e, verify);
  return { status: res.status, headers: res.headers, body: res.status === 204 ? null : await res.json() };
}

// sesión
const ana = await token('ana');
const bea = await token('bea');
const past = Math.floor(Date.now() / 1000) - 10;
const bad = {
  'sin token': null,
  'caducado': await token('ana', { claims: { exp: past } }),
  'de otro proyecto': await token('ana', { claims: { aud: 'otro' } }),
  'de otro emisor': await token('ana', { claims: { iss: 'https://securetoken.google.com/otro' } }),
  'sin sujeto': await token(''),
  'firmado por otro': await token('ana', { key: evil.privateKey }),
  'alg none': `${b64({ alg: 'none', kid: 'k1' })}.${ana.split('.')[1]}.`,
  'clave desconocida': await token('ana', { head: { kid: 'k2' } }),
  'cuerpo cambiado': `${ana.split('.')[0]}.${bea.split('.')[1]}.${ana.split('.')[2]}`,
  'basura': 'a.b.c',
};
for (const [name, t] of Object.entries(bad)) {
  const r = await call('POST', '/yo', t);
  check(`rechaza token ${name}`, r.status === 401, r.status);
}

// cuenta
check('sin configurar da 503', (await call('POST', '/yo', ana, undefined, { e: {} })).status === 503);
check('origen ajeno rechazado', (await call('POST', '/yo', ana, undefined, { origin: 'https://mala.example' })).status === 403);
const pre = await call('OPTIONS', '/yo', null, undefined, { origin: 'https://juego.example' });
check('preflight CORS', pre.status === 204 && pre.headers.get('Access-Control-Allow-Origin') === 'https://juego.example');
check('antes de crear, sin-cuenta', (await call('GET', '/progreso', ana)).status === 404);
const a1 = (await call('POST', '/yo', ana)).body;
const a2 = (await call('POST', '/yo', ana)).body;
const b1 = (await call('POST', '/yo', bea)).body;
check('crea la cuenta una sola vez', a1.nombre && a1.nombre === a2.nombre && a1.trofeos === 0 && b1.trofeosMax === 0);
check('las respuestas llevan la hora del servidor', Math.abs(a1.ahora - Date.now()) < 5000);
check('no enseña el uid', !('uid' in a1));
const rename = (nombre) => call('PUT', '/nombre', ana, { nombre });
check('de entrada, dos cambios sin plazo', a1.nombreGratis === 2 && a1.nombreLibre === 0);
check('nombre corto, largo o con símbolos', (await rename('ab')).status === 400 && (await rename('a'.repeat(15))).status === 400 && (await rename('<b>Ana</b>')).status === 400);
for (const malo of ['PutaAna', 'p.u.t.4', 'Mieeerda', 'el culo', 'Admin', 'Coño99', 'Admin2', 'Soporte9', 'Culo2']) check(`filtra «${malo}»`, (await rename(malo)).body.error === 'prohibido');
for (const bueno of ['Mariano', 'Vehículo', 'Icono', 'Vergara']) check(`admite «${bueno}»`, revisar(bueno).nombre === bueno);
check('un rival no cuela HTML tras un nombre al azar', mostrable('Botijo Veloz  <img src=x onerror=alert(1)>') === '' && mostrable('Botijo Veloz') === 'Botijo Veloz');
const n1 = (await rename('  Ana   Pro ')).body;
check('cambia el nombre y lo limpia', n1.nombre === 'Ana Pro' && n1.nombreGratis === 1, JSON.stringify(n1));
check('repetir el mismo no gasta cambio', (await rename('Ana Pro')).body.nombreGratis === 1);
const n2 = (await rename('Anita')).body;
check('segunda corrección: ya hay plazo', n2.nombreGratis === 0 && n2.nombreLibre > Date.now() + 29 * 86400_000);
check('antes del plazo no deja', (await rename('Otra')).status === 409);
sqlite.exec(`UPDATE jugadores SET nombre_desde = nombre_desde - ${31 * 86400_000}`);
check('pasado el plazo deja', (await rename('Otra')).body.nombre === 'Otra');

// progreso
check('sin copia aún', (await call('GET', '/progreso', ana)).body.json === null);
await call('PUT', '/progreso?marca=100', ana, { monedas: 5 });
check('guarda la copia', (await call('GET', '/progreso', ana)).body.json === '{"monedas":5}');
check('cada uno ve la suya', (await call('GET', '/progreso', bea)).body.json === null);
check('rechaza copia enorme', (await call('PUT', '/progreso?marca=101&base=100', ana, { x: 'a'.repeat(40_000) })).status === 413);
check('rechaza copia que no es objeto', (await call('PUT', '/progreso?marca=101&base=100', ana, '[1]')).status === 400);
check('escribir sin marca se rechaza', (await call('PUT', '/progreso', ana, { monedas: 6 })).status === 400);
check('otro dispositivo no la pisa', (await call('PUT', '/progreso?marca=200&base=50', ana, { monedas: 1 })).status === 409);
check('con la base correcta se escribe', (await call('PUT', '/progreso?marca=300&base=100', ana, { monedas: 7 })).body.actualizado === 300);
check('vale el intento anterior sin respuesta', (await call('PUT', '/progreso?marca=400&base=100&previo=300', ana, { monedas: 8 })).body.actualizado === 400);
check('sin cambios no reescribe', (await call('PUT', '/progreso?marca=500&base=400', ana, { monedas: 8 })).body.actualizado === 400);
check('GET /yo no crea la cuenta', (await call('GET', '/yo', await token('nadie'))).status === 404);
check('GET /yo devuelve la mía', (await call('GET', '/yo', ana)).body.nombre === 'Otra');

// claves de Google: una sola petición aunque lleguen muchas, y sin reintentos seguidos
let loads = 0;
const slow = createVerifier(async () => (loads++, { keys: [jwk], maxAge: 3600 }));
const unknown = await token('ana', { head: { kid: 'k9' } });
await Promise.all(Array.from({ length: 20 }, () => slow(unknown, PROJECT)));
await slow(unknown, PROJECT);
check('claves pedidas una vez', loads === 1, loads);
const down = createVerifier(async () => (loads++, Promise.reject(new Error('caído'))));
loads = 0;
for (let i = 0; i < 3; i++) await down(ana, PROJECT).catch(() => {});
check('con Google caído no se insiste', loads === 1, loads);

// calendario
check('la temporada son 4 semanas desde un lunes', temporada(Date.UTC(2026, 11, 7)) === 12 && temporada(Date.UTC(2026, 11, 7) - 1) === 11 && semana(Date.UTC(2026, 11, 7)) === inicioTemporada(12) && finTemporada(Date.UTC(2026, 11, 8)) === Date.UTC(2027, 0, 4));

// trofeos y liga
const row = (uid) => sqlite.prepare('SELECT * FROM jugadores WHERE uid = ?').get(uid);
const trophies = (uid) => row(uid).trofeos;
let now = Date.UTC(2027, 0, 4, 10); // lunes
const later = (ms = 60_000) => (now += ms);
const nextDay = () => later(86400_000);
const weekly = (uid) => sqlite.prepare('SELECT puntos FROM semanas WHERE uid = ? AND semana = ?').get(uid, semana(now))?.puntos ?? 0;
const extra = (liga, uid) => sqlite.prepare('SELECT puntos FROM liga_extra WHERE liga = ? AND uid = ? AND semana = ?').get(liga, uid, semana(now))?.puntos ?? 0;
// ana y bea comparten la liga 1; la 2 es solo de ana
for (const [liga, uid, alias] of [[1, 'ana', 1], [1, 'bea', 2], [2, 'ana', 1]]) sqlite.prepare('INSERT INTO liga_miembros VALUES (?, ?, ?, 0)').run(liga, uid, alias);
const room = (id, seat) => ({ id, round: 1, seat });
const fails = (promise, status) => promise.then(() => false, (e) => e.status === status);
async function duel(n, resultA, resultB) {
  const { id } = await startMatch(DB, 'ana', room('s', 0), n, later());
  await startMatch(DB, 'bea', room('s', 1), n, now);
  const first = resultA && (await report(DB, 'ana', { id, resultado: resultA }, later()));
  const second = resultB && (await report(DB, 'bea', { id, resultado: resultB }, now));
  return { id, first, second };
}
let d = await duel(1, 'victoria', 'derrota');
check('el primer informe queda pendiente', d.first.estado === 'pendiente' && d.second.estado === 'hecha', JSON.stringify(d));
check('suma al que gana y no baja de cero', trophies('ana') === 30 && trophies('bea') === 0);
check('3 de liga y gasta cupo los dos', weekly('ana') === 3 && weekly('bea') === 0 && d.second.liga.hoy === 1 && d.second.liga.cupo === LEAGUE_CAP, JSON.stringify(d.second));
check('el extra del duelo solo va a la liga compartida', extra(1, 'ana') === DUEL_EXTRA && extra(2, 'ana') === 0 && extra(1, 'bea') === 0);
await report(DB, 'ana', { id: d.id, resultado: 'victoria' }, later());
check('informar otra vez no suma', trophies('ana') === 30 && weekly('ana') === 3 && extra(1, 'ana') === DUEL_EXTRA);
d = await duel(2, 'victoria', 'victoria');
check('si discrepan no suma', d.second.estado === 'disputa' && trophies('ana') === 30);
await report(DB, 'bea', { id: d.id, resultado: 'derrota' }, later());
check('el que corrige su informe la resuelve', trophies('ana') === 60, trophies('ana'));
d = await duel(3, 'victoria', null);
await settleStale(DB, 'ana', later(ALONE_MS));
check('un solo informe vale pasados 5 minutos', trophies('ana') === 90, trophies('ana'));
d = await duel(4, 'victoria', 'derrota');
check('tope por pareja y día', PAIR_CAP === 3 && d.second.estado === 'tope' && trophies('ana') === 90 && weekly('ana') === 9 && extra(1, 'ana') === 3 * DUEL_EXTRA, `${d.second.estado} ${trophies('ana')} ${weekly('ana')}`);
check('lo bloqueado no gasta cupo', row('ana').jugadas_dia === 3, row('ana').jugadas_dia);
nextDay();
d = await duel(5, 'empate', 'empate');
check('al día siguiente la pareja vuelve a puntuar; el empate no tiene extra', weekly('ana') === 10 && weekly('bea') === 1 && extra(1, 'ana') === 3 * DUEL_EXTRA);

// bajada de trofeos por tramos
for (const [de, a] of [[149, 144], [150, 140], [299, 289], [300, 285], [3, 0]]) {
  nextDay();
  sqlite.prepare("UPDATE jugadores SET trofeos = ?, trofeos_max = 400 WHERE uid = 'bea'").run(de);
  const m = await startMatch(DB, 'bea', null, 0, later());
  await report(DB, 'bea', { id: m.id, resultado: 'derrota' }, later());
  check(`perder con ${de} trofeos deja ${a}`, trophies('bea') === a && row('bea').trofeos_max === 400, trophies('bea'));
}

// cupo del día, con los informes llegando a la vez
later(7 * 86400_000);
const quota = [];
for (let i = 0; i < LEAGUE_CAP + 3; i++) quota.push((await startMatch(DB, 'bea', null, 0, later(10_000))).id);
later();
await Promise.all(quota.map((id) => report(DB, 'bea', { id, resultado: 'victoria' }, now)));
check('a la liga solo van las primeras del día', weekly('bea') === 3 * LEAGUE_CAP && trophies('bea') === 30 * (LEAGUE_CAP + 3), `${weekly('bea')} ${trophies('bea')}`);
check('guarda el máximo de trofeos', row('bea').trofeos_max === 400);
const twice = (await startMatch(DB, 'bea', null, 0, nextDay())).id;
later();
const both = await Promise.all([1, 2].map(() => report(DB, 'bea', { id: twice, resultado: 'victoria' }, now)));
check('un informe repetido a la vez no dice «tope»', both.every((r) => r.estado === 'hecha'), JSON.stringify(both));
const ajeno = await startMatch(DB, 'ana', room('t', 0), 1, later());
check('nadie informa por otro', await fails(report(DB, 'bea', { id: ajeno.id, resultado: 'victoria' }, later()), 404));
check('un asiento no cambia de cuenta en la misma sala', await fails(startMatch(DB, 'carla', room('t', 0), 2, later()), 409));
check('la misma cuenta no ocupa los dos asientos', await fails(startMatch(DB, 'ana', room('t', 1), 1, later()), 409));
await startMatch(DB, 'ana', null, 0, later());
check('dos altas seguidas se frenan', await fails(startMatch(DB, 'ana', null, 0, now + 1000), 429));

// alta adelantada de la partida del otro: no puede cerrarla él solo
nextDay(); // otro día: la pareja vuelve a puntuar
const early = await startMatch(DB, 'ana', room('u', 0), 9, later());
await report(DB, 'ana', { id: early.id, resultado: 'derrota' }, later());
const mine = trophies('bea');
await startMatch(DB, 'bea', room('u', 1), 9, later());
await report(DB, 'bea', { id: early.id, resultado: 'victoria' }, later());
check('adelantarse no le quita la victoria al otro', trophies('bea') === mine + 30);

// rival sin cuenta
later(2 * 86400_000);
const alone = await startMatch(DB, 'bea', room('v', 0), 1, later());
const base = trophies('bea');
check('sin rival con cuenta espera', (await report(DB, 'bea', { id: alone.id, resultado: 'victoria' }, later())).estado === 'pendiente' && trophies('bea') === base);
await settleStale(DB, 'bea', later(ALONE_MS));
check('y suma a los 5 minutos', trophies('bea') === base + 30);

// contra el bot
later(2 * 86400_000);
const before = trophies('bea');
let solo = await startMatch(DB, 'bea', null, 0, later());
check('victoria demasiado rápida se rechaza', await fails(report(DB, 'bea', { id: solo.id, resultado: 'victoria' }, now + 1000), 409));
await report(DB, 'bea', { id: solo.id, resultado: 'victoria' }, later(MIN_MS));
check('el bot puntúa como online', trophies('bea') === before + 30);
await startMatch(DB, 'bea', null, 0, later());
await startMatch(DB, 'bea', null, 0, later());
check('uno reciente sin informar aún no resta', trophies('bea') === before + 30);
await startMatch(DB, 'bea', null, 0, later(LEFT_MS));
check('dejarlo a medias acaba contando como derrota', trophies('bea') < before + 30, trophies('bea') - before);
later(2 * 86400_000);
await startMatch(DB, 'bea', null, 0, later()); // salda lo que quedó a medias
const start = trophies('bea');
const many = [];
for (let i = 0; i < DAY_CAP + 4; i++) many.push((await startMatch(DB, 'bea', null, 0, later(10_000))).id);
later();
const answers = await Promise.all(many.map((id) => report(DB, 'bea', { id, resultado: 'victoria' }, now)));
check('tope diario aunque lleguen a la vez', trophies('bea') === start + 30 * DAY_CAP && answers.some((r) => r.estado === 'tope'), (trophies('bea') - start) / 30);
const capped = trophies('bea');
for (const resultado of ['derrota', 'empate']) {
  solo = await startMatch(DB, 'bea', null, 0, later());
  await report(DB, 'bea', { id: solo.id, resultado }, later());
}
check('tras el tope ni suma ni resta', trophies('bea') === capped);
const http = await call('POST', '/partida', bea, {});
check('alta de combate por HTTP', http.status === 200 && typeof http.body.id === 'string', JSON.stringify(http.body));
check('sala falsa rechazada', (await call('POST', '/partida', bea, { sala: 'ABCD', token: 'x', n: 1 }, { e: { ...env, ROOMS: { idFromName: (x) => x, get: () => ({ seatOf: async () => null }) } } })).status === 403);

// borrado del usuario de Firebase
const pem = `-----BEGIN PRIVATE KEY-----\n${Buffer.from(await crypto.subtle.exportKey('pkcs8', evil.privateKey)).toString('base64')}\n-----END PRIVATE KEY-----\n`;
const admin = { ...env, FIREBASE_SERVICE_ACCOUNT: JSON.stringify({ client_email: 'borra@prueba', private_key: pem }) };
const realFetch = globalThis.fetch;
const sent = [];
let googleStatus = 200;
globalThis.fetch = async (url, options) => {
  sent.push({ url: String(url), options });
  return Response.json({ access_token: 'permiso' }, { status: googleStatus });
};
const cleo = await token('cleo');
check('sin secreto no borra el usuario', (await call('DELETE', '/cuenta', cleo)).body.usuario === false && !sent.length);
const gone = await call('DELETE', '/cuenta', cleo, undefined, { e: admin });
const [jwt, signature] = [sent[0]?.options.body.get('assertion'), sent[0]?.options.body.get('assertion').split('.')[2]];
check('firma la petición de permiso', await crypto.subtle.verify('RSASSA-PKCS1-v1_5', evil.publicKey, Buffer.from(signature, 'base64url'), Buffer.from(jwt.slice(0, jwt.lastIndexOf('.')))));
check('borra solo al usuario del token', gone.body.usuario === true && sent[1].url.endsWith(`/projects/${PROJECT}/accounts:delete`) && sent[1].options.body === '{"localId":"cleo"}' && sent[1].options.headers.Authorization === 'Bearer permiso', JSON.stringify(gone.body));
googleStatus = 403;
const kept = await call('DELETE', '/cuenta', cleo, undefined, { e: admin });
check('si Google lo rechaza, los datos se borran igual', kept.status === 200 && kept.body.usuario === false);
globalThis.fetch = realFetch;

// denuncias: hacen falta REPORTS personas que hayan jugado con el denunciado
const ins = sqlite.prepare('INSERT INTO jugadores (uid, nombre, creado) VALUES (?, ?, 0)');
ins.run('malo', 'Feucho');
const nameOfBad = () => sqlite.prepare("SELECT nombre FROM jugadores WHERE uid = 'malo'").get().nombre;
check('no se denuncia una partida ajena', (await call('POST', '/denuncia', bea, { id: 'no:1:1' })).status === 404);
for (let i = 0; i < REPORTS; i++) {
  const uid = `juez${i}`;
  ins.run(uid, 'Juez');
  sqlite.prepare('INSERT INTO partidas (id, a, b, creada) VALUES (?, ?, ?, 0)').run(`d:${i}`, uid, 'malo');
  const tok = await token(uid);
  await call('POST', '/denuncia', tok, { id: `d:${i}` });
  await call('POST', '/denuncia', tok, { id: `d:${i}` }); // repetir no cuenta doble
  check(`con ${i + 1} denuncias ${i + 1 < REPORTS ? 'sigue' : 'cambia'} el nombre`, (nameOfBad() === 'Feucho') === (i + 1 < REPORTS), nameOfBad());
}
ins.run('malo2', 'Feote');
for (let i = 0; i < REPORTS; i++) {
  const uid = `nuevo${i}`;
  sqlite.prepare('INSERT INTO jugadores (uid, nombre, creado) VALUES (?, ?, ?)').run(uid, 'Nuevo', Date.now());
  sqlite.prepare('INSERT INTO partidas (id, a, b, creada) VALUES (?, ?, ?, 0)').run(`n:${i}`, uid, 'malo2');
  await call('POST', '/denuncia', await token(uid), { id: `n:${i}` });
}
check('las cuentas recién creadas no bastan', sqlite.prepare("SELECT nombre FROM jugadores WHERE uid = 'malo2'").get().nombre === 'Feote');
const punished = (await call('GET', '/yo', await token('malo'))).body;
check('el sancionado espera una semana', punished.nombreLibre > Date.now() + 6 * 86400_000 && punished.nombreLibre <= Date.now() + 7 * 86400_000);

// ligas
const wipe = () => ['ligas', 'liga_miembros', 'liga_vetos', 'liga_extra', 'semanas', 'palmares'].forEach((t) => sqlite.exec(`DELETE FROM ${t}`));
wipe();
const carla = await token('carla');
await call('POST', '/yo', carla);
const lg = (method, path, tok, body) => call(method, `/ligas${path}`, tok, body);
const made = await lg('POST', '', ana, { nombre: 'Los Cracks' });
check('crea una liga y entra', made.status === 200 && /^[A-Z2-9]{8}$/.test(made.body.codigo), JSON.stringify(made));
const code = made.body.codigo;
check('el nombre de la liga se revisa', (await lg('POST', '', ana, { nombre: 'ab' })).body.error === 'nombre-formato' && (await lg('POST', '', ana, { nombre: 'PutaLiga' })).body.error === 'prohibido');
check('aparece en mis ligas', (await lg('GET', '', ana)).body.ligas.some((l) => l.codigo === code && l.soyCreador && l.miembros === 1));
check('código mal escrito o inexistente', (await lg('POST', '/unirse', bea, { codigo: 'abc' })).status === 400 && (await lg('POST', '/unirse', bea, { codigo: 'ZZZZZZZZ' })).status === 404);
check('se une con el código', (await lg('POST', '/unirse', bea, { codigo: code })).body.nombre === 'Los Cracks');
await lg('POST', '/unirse', bea, { codigo: code });
const seenLeague = (await lg('GET', `/${code}`, bea)).body;
check('unirse dos veces no duplica', seenLeague.miembros === 2 && seenLeague.filas.length === 2 && !seenLeague.soyCreador, JSON.stringify(seenLeague));
check('no enseña uid ni códigos de otros', !JSON.stringify(seenLeague).match(/"uid"|"ana"|"bea"/) && seenLeague.filas.filter((f) => f.yo).length === 1);
check('quien no es miembro no la ve', (await lg('GET', `/${code}`, carla)).status === 404);
check('solo el creador renombra, cambia el código o expulsa', (await lg('PUT', `/${code}`, bea, { nombre: 'Otro nombre' })).status === 403 && (await lg('POST', `/${code}/codigo`, bea)).status === 403 && (await lg('DELETE', `/${code}/miembros/1`, bea)).status === 403);
check('el creador renombra', (await lg('PUT', `/${code}`, ana, { nombre: 'Campeones' })).body.nombre === 'Campeones');

// topes: 4 ligas por jugador y 50 miembros
for (let i = 0; i < MAX_LEAGUES - 1; i++) await lg('POST', '', ana, { nombre: `Liga ${i}` });
check('tope de ligas al crear', (await lg('POST', '', ana, { nombre: 'Una más' })).body.error === 'maximo' && sqlite.prepare("SELECT COUNT(*) AS n FROM liga_miembros WHERE uid = 'ana'").get().n === MAX_LEAGUES);
const other = (await lg('POST', '', bea, { nombre: 'Otra liga' })).body.codigo;
check('tope de ligas al unirse', (await lg('POST', '/unirse', ana, { codigo: other })).body.error === 'maximo');
wipe();
const full = (await lg('POST', '', bea, { nombre: 'Llena' })).body.codigo;
const fullId = sqlite.prepare('SELECT id FROM ligas WHERE codigo = ?').get(full).id;
const fill = (n, from = 0) => {
  for (let i = from; i < from + n; i++) {
    sqlite.prepare('INSERT OR IGNORE INTO jugadores (uid, nombre, creado) VALUES (?, ?, 0)').run(`rel${i}`, `Relleno${i}`);
    sqlite.prepare('INSERT INTO liga_miembros VALUES (?, ?, ?, 0)').run(fullId, `rel${i}`, i + 10);
  }
  sqlite.prepare('UPDATE ligas SET miembros = (SELECT COUNT(*) FROM liga_miembros WHERE liga = ligas.id)').run();
};
fill(MAX_MEMBERS - 2);
const race = await Promise.all([ana, carla].map((t) => lg('POST', '/unirse', t, { codigo: full })));
check('50 miembros aunque lleguen a la vez', race.filter((r) => r.status === 200).length === 1 && race.some((r) => r.body.error === 'llena') && sqlite.prepare('SELECT miembros FROM ligas WHERE id = ?').get(fullId).miembros === MAX_MEMBERS, JSON.stringify(race.map((r) => r.body)));
wipe();

// expulsar, vetar y salir
const c1 = (await lg('POST', '', ana, { nombre: 'Veto' })).body.codigo;
await lg('POST', '/unirse', bea, { codigo: c1 });
await lg('POST', '/unirse', carla, { codigo: c1 });
const aliasBea = (await lg('GET', `/${c1}`, ana)).body.filas.find((f) => f.nombre === 'Otra' || !f.yo).alias;
check('no se expulsa a uno mismo ni a quien no está', (await lg('DELETE', `/${c1}/miembros/1`, ana)).status === 400 && (await lg('DELETE', `/${c1}/miembros/99`, ana)).status === 404);
check('el creador expulsa', (await lg('DELETE', `/${c1}/miembros/${aliasBea}`, ana)).status === 200 && (await lg('GET', `/${c1}`, ana)).body.miembros === 2);
const vetoed = sqlite.prepare('SELECT uid FROM liga_vetos').all().map((r) => r.uid);
check('el expulsado queda vetado', vetoed.length === 1 && (await lg('POST', '/unirse', vetoed[0] === 'bea' ? bea : carla, { codigo: c1 })).body.error === 'vetado');
const fresh = (await lg('POST', `/${c1}/codigo`, ana)).body.codigo;
check('código nuevo: el viejo deja de valer y el veto sigue', fresh !== c1 && (await lg('GET', `/${c1}`, ana)).status === 404 && (await lg('POST', '/unirse', vetoed[0] === 'bea' ? bea : carla, { codigo: fresh })).body.error === 'vetado');
const stay = vetoed[0] === 'bea' ? carla : bea;
check('al salir el creador pasa el cargo al más antiguo', (await lg('DELETE', `/${fresh}/yo`, ana)).status === 200 && (await lg('GET', `/${fresh}`, stay)).body.soyCreador === true);
await lg('DELETE', `/${fresh}/yo`, stay);
check('la última en salir borra la liga y lo suyo', !sqlite.prepare('SELECT 1 FROM ligas UNION SELECT 1 FROM liga_miembros UNION SELECT 1 FROM liga_vetos').get());

// alias: no se reutilizan
const c2 = (await lg('POST', '', ana, { nombre: 'Alias' })).body.codigo;
await lg('POST', '/unirse', bea, { codigo: c2 });
await lg('DELETE', `/${c2}/yo`, bea);
await lg('POST', '/unirse', carla, { codigo: c2 });
check('un alias nuevo no repite el del que se fue', (await lg('GET', `/${c2}`, ana)).body.filas.map((f) => f.alias).sort().join() === '1,3');
wipe();

// temporada: puntos, jornadas, entrada tardía, liga a mitad de temporada y campeón
wipe();
const DAY = 86400_000;
const T = Date.UTC(2026, 0, 5) + 20 * 4 * 7 * DAY; // lunes: empieza la temporada 20 (semanas 80 a 83)
const asView = (liga, uid, at) => leagueRoute({ db: DB, env, request: { method: 'GET' }, uid, path: `/ligas/${liga}`, body: async () => ({}), now: at });
const asPost = (path, uid, body, at) => leagueRoute({ db: DB, env, request: { method: 'POST' }, uid, path, body: async () => body, now: at });
const week = sqlite.prepare('INSERT INTO semanas (uid, semana, puntos, ganadas) VALUES (?, ?, ?, ?)');
const bonus = sqlite.prepare('INSERT INTO liga_extra VALUES (?, ?, ?, ?)');
const L1 = (await asPost('/ligas', 'ana', { nombre: 'Liga uno' }, T)).codigo;
await asPost('/ligas/unirse', 'bea', { codigo: L1 }, T + DAY);
week.run('ana', 80, 9, 3); week.run('bea', 80, 3, 1); week.run('bea', 81, 6, 2); week.run('ana', 78, 30, 10);
const l1 = sqlite.prepare('SELECT id FROM ligas WHERE codigo = ?').get(L1).id;
bonus.run(l1, 'ana', 80, 4);
let v = await asView(L1, 'ana', T + 8 * DAY);
check('clasificación: puntos de la temporada más el extra, sin la temporada anterior', v.filas[0].nombre !== undefined && v.filas.map((f) => f.puntos).join() === '13,9' && v.filas[0].yo, JSON.stringify(v.filas));
const asList = (uid, at) => leagueRoute({ db: DB, env, request: { method: 'GET' }, uid, path: '/ligas', body: async () => ({}), now: at });
{
  const mineL1 = (u) => asList(u, T + 8 * DAY).then((r) => r.ligas.find((l) => l.codigo === L1));
  const [a, b] = [await mineL1('ana'), await mineL1('bea')];
  check('mis ligas trae mi puesto y mis puntos', a.puesto === 1 && a.puntos === 13 && b.puesto === 2 && b.puntos === 9 && b.lider === 13, JSON.stringify([a, b]));
}
check('puntos de la semana en curso y días', v.filas.find((f) => !f.yo).semana === 6 && v.temporada.semana === 1 && v.temporada.fin === T + 28 * DAY);
check('ganador de la jornada cerrada', v.jornadas.length === 1 && v.jornadas[0].semana === 0 && v.jornadas[0].alias.length === 1 && v.jornadas[0].alias[0] === v.filas[0].alias, JSON.stringify(v.jornadas));
await asPost('/ligas/unirse', 'carla', { codigo: L1 }, T + 9 * DAY);
week.run('carla', 80, 5, 1);
v = await asView(L1, 'carla', T + 9 * DAY);
check('quien entra tarde suma lo hecho desde que empezó la liga', v.filas.find((f) => f.yo).puntos === 5);
const L2 = (await asPost('/ligas', 'ana', { nombre: 'Liga dos' }, T + 14 * DAY)).codigo; // semana 82
await asPost('/ligas/unirse', 'bea', { codigo: L2 }, T + 14 * DAY);
week.run('ana', 82, 7, 2); week.run('bea', 82, 5, 1);
v = await asView(L2, 'ana', T + 15 * DAY);
check('una liga nueva cuenta desde la semana en que se crea', v.filas.map((f) => f.puntos).join() === '7,5' && v.temporada.desde === 2, JSON.stringify(v));
sqlite.prepare("INSERT INTO jugadores (uid, nombre, creado) VALUES ('dani', 'Dani', 0)").run();
await asPost('/ligas/unirse', 'dani', { codigo: L1 }, T + 28 * DAY + 1000); // entra al empezar la temporada 21, con puntos de la 20
week.run('dani', 80, 50, 5);
const L3 = (await asPost('/ligas', 'ana', { nombre: 'Liga tres' }, T + 21 * DAY)).codigo; // semana 83: solo una semana
await asPost('/ligas/unirse', 'bea', { codigo: L3 }, T + 21 * DAY);
week.run('ana', 83, 3, 1); week.run('bea', 83, 1, 0);
const T2 = T + 29 * DAY; // ya es la temporada 21
check('campeón de la temporada anterior', (await asView(L1, 'bea', T2)).campeonAnterior.join() === 'Otra', JSON.stringify((await asView(L1, 'bea', T2)).campeonAnterior));
check('quien entra después de cerrarse la temporada no se lleva el título', (await asView(L1, 'dani', T2)).campeonAnterior.join() === 'Otra');
check('queda guardado una sola vez', sqlite.prepare("SELECT COUNT(*) AS n FROM palmares WHERE liga = ? AND uid <> ''").get(l1).n === 1);
check('con menos de 2 semanas no hay campeón', (await asView(L3, 'ana', T2)).campeonAnterior.length === 0);
check('con 2 semanas y 2 miembros con puntos sí', (await asView(L2, 'ana', T2)).campeonAnterior.length === 1);
check('la clasificación de la temporada nueva empieza a cero', (await asView(L1, 'ana', T2)).filas.every((f) => f.puntos === 0));
wipe();

// borrado
const mia = (await lg('POST', '', ana, { nombre: 'Se queda' })).body.codigo;
await lg('POST', '/unirse', bea, { codigo: mia });
await call('DELETE', '/cuenta', ana);
check('al borrar la cuenta del creador, la liga pasa a otro', sqlite.prepare('SELECT creador, miembros FROM ligas WHERE codigo = ?').get(mia)?.creador === 'bea' && sqlite.prepare('SELECT miembros FROM ligas WHERE codigo = ?').get(mia).miembros === 1);
const left = ['jugadores', 'progreso', 'liga_miembros', 'semanas', 'liga_extra'].map((t) => sqlite.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE uid = 'ana'`).get().n);
check('borrar la cuenta no deja rastro', !left.some(Boolean), `${left}`);
check('ni partidas ni parejas', !sqlite.prepare("SELECT 1 FROM partidas WHERE a = 'ana' OR b = 'ana' UNION SELECT 1 FROM parejas WHERE a = 'ana' OR b = 'ana'").get());
check('la otra cuenta sigue', (await call('GET', '/yo', bea)).status === 200);

console.log(failures ? `\n${failures} fallos` : '\nTodo correcto');
process.exit(failures ? 1 : 0);
