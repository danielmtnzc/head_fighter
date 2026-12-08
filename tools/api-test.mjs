// Prueba la API de cuentas sin Cloudflare ni Firebase: D1 simulado con node:sqlite y tokens
// firmados con una clave propia.   node tools/api-test.mjs
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { handleApi, MAX_FRIENDS } from '../worker/src/api.js';
import { createVerifier } from '../worker/src/firebase.js';
import { REPORTS } from '../worker/src/denuncias.js';
import { revisar, mostrable } from '../src/nombreUsuario.js';
import { startMatch, report, league, PAIR_CAP, DAY_CAP, MIN_MS, ALONE_MS, LEFT_MS } from '../worker/src/liga.js';

let failures = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FALLO'} ${name}${ok ? '' : ` ${detail}`}`);
};

const sqlite = new DatabaseSync(':memory:');
for (const file of ['0001_cuentas.sql', '0002_liga.sql', '0003_nombre.sql', '0004_denuncias.sql']) sqlite.exec(readFileSync(new URL(`../worker/migrations/${file}`, import.meta.url), 'utf8'));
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
  batch: async (list) => {
    const out = [];
    for (const s of list) out.push(await s.run());
    return out;
  },
};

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
check('antes de crear, sin-cuenta', (await call('GET', '/amigos', ana)).status === 404);
const a1 = (await call('POST', '/yo', ana)).body;
const a2 = (await call('POST', '/yo', ana)).body;
const b1 = (await call('POST', '/yo', bea)).body;
check('crea la cuenta una sola vez', a1.codigo?.length === 8 && a1.codigo === a2.codigo && a1.codigo !== b1.codigo);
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
check('GET /yo devuelve la mía', (await call('GET', '/yo', ana)).body.codigo === a1.codigo);

// amigos
check('no te añades a ti', (await call('POST', '/amigos', ana, { codigo: a1.codigo })).status === 400);
check('código inexistente', (await call('POST', '/amigos', ana, { codigo: 'ZZZZZZZZ' })).status === 404);
check('añade amigo', (await call('POST', '/amigos', ana, { codigo: b1.codigo })).body.codigo === b1.codigo);
await call('POST', '/amigos', ana, { codigo: b1.codigo });
const seen = (await call('GET', '/amigos', bea)).body.amigos;
check('la amistad es mutua y única', seen.length === 1 && seen[0].codigo === a1.codigo && !('uid' in seen[0]));
await call('DELETE', `/amigos/${a1.codigo}`, bea);
check('quita por los dos lados', (await call('GET', '/amigos', ana)).body.amigos.length === 0);
for (let i = 0; i < MAX_FRIENDS; i++) sqlite.prepare('INSERT INTO amigos VALUES (?, ?)').run('ana', `relleno${i}`);
check('tope de amigos', (await call('POST', '/amigos', bea, { codigo: a1.codigo })).status === 409);
sqlite.exec("DELETE FROM amigos WHERE amigo LIKE 'relleno%'");

// código nuevo
const old = (await call('POST', '/yo', ana)).body.codigo;
const fresh = (await call('POST', '/codigo', ana)).body.codigo;
check('cambia el código y el viejo deja de valer', fresh !== old && (await call('POST', '/amigos', bea, { codigo: old })).status === 404);
a1.codigo = fresh;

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

// trofeos y liga
const trophies = (uid) => sqlite.prepare('SELECT trofeos FROM jugadores WHERE uid = ?').get(uid).trofeos;
let now = Date.UTC(2027, 0, 4, 10); // lunes
const later = (ms = 60_000) => (now += ms);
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
await report(DB, 'ana', { id: d.id, resultado: 'victoria' }, later());
check('informar otra vez no suma', trophies('ana') === 30);
d = await duel(2, 'victoria', 'victoria');
check('si discrepan no suma', d.second.estado === 'disputa' && trophies('ana') === 30);
await report(DB, 'bea', { id: d.id, resultado: 'derrota' }, later());
check('el que corrige su informe la resuelve', trophies('ana') === 60, trophies('ana'));
d = await duel(3, 'victoria', null);
await league(DB, 'ana', later(ALONE_MS));
check('un solo informe vale pasados 5 minutos', trophies('ana') === 90, trophies('ana'));
for (let n = 4; n < 4 + PAIR_CAP; n++) d = await duel(n, 'victoria', 'derrota');
check('tope por pareja y semana', d.second.estado === 'tope' && trophies('ana') === 30 * PAIR_CAP, `${d.second.estado} ${trophies('ana')}`);
await call('POST', '/amigos', bea, { codigo: a1.codigo });
const table = await league(DB, 'bea', now);
const rival = table.filas.find((f) => !f.yo);
check('liga ordenada por puntos', table.filas.length === 2 && table.filas[0] === rival && rival.puntos === 3 * PAIR_CAP, JSON.stringify(table));
check('cara a cara desde mi lado', rival.perdidas > PAIR_CAP && rival.ganadas === 0, JSON.stringify(rival));
check('la semana siguiente la liga vuelve a cero', (await league(DB, 'ana', now + 7 * 86400_000)).filas.every((f) => f.puntos === 0));
const ajeno = await startMatch(DB, 'ana', room('t', 0), 1, later());
check('nadie informa por otro', await fails(report(DB, 'bea', { id: ajeno.id, resultado: 'victoria' }, later()), 404));
check('un asiento no cambia de cuenta en la misma sala', await fails(startMatch(DB, 'carla', room('t', 0), 2, later()), 409));
check('la misma cuenta no ocupa los dos asientos', await fails(startMatch(DB, 'ana', room('t', 1), 1, later()), 409));
await startMatch(DB, 'ana', null, 0, later());
check('dos altas seguidas se frenan', await fails(startMatch(DB, 'ana', null, 0, now + 1000), 429));

// alta adelantada de la partida del otro: no puede cerrarla él solo
later(7 * 86400_000); // otra semana: la pareja vuelve a puntuar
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
await league(DB, 'bea', later(ALONE_MS));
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
check('dejarlo a medias acaba contando como derrota', trophies('bea') === before - 10, trophies('bea') - before);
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
const ins = sqlite.prepare('INSERT INTO jugadores (uid, codigo, nombre, creado) VALUES (?, ?, ?, 0)');
ins.run('malo', 'MALOMALO', 'Feucho');
const nameOfBad = () => sqlite.prepare("SELECT nombre FROM jugadores WHERE uid = 'malo'").get().nombre;
check('no se denuncia una partida ajena', (await call('POST', '/denuncia', bea, { id: 'no:1:1' })).status === 404);
for (let i = 0; i < REPORTS; i++) {
  const uid = `juez${i}`;
  ins.run(uid, `JUEZJUE${i + 2}`, 'Juez');
  sqlite.prepare('INSERT INTO partidas (id, a, b, creada) VALUES (?, ?, ?, 0)').run(`d:${i}`, uid, 'malo');
  const tok = await token(uid);
  await call('POST', '/denuncia', tok, { id: `d:${i}` });
  await call('POST', '/denuncia', tok, { id: `d:${i}` }); // repetir no cuenta doble
  check(`con ${i + 1} denuncias ${i + 1 < REPORTS ? 'sigue' : 'cambia'} el nombre`, (nameOfBad() === 'Feucho') === (i + 1 < REPORTS), nameOfBad());
}
ins.run('malo2', 'MALOMAL2', 'Feote');
for (let i = 0; i < REPORTS; i++) {
  const uid = `nuevo${i}`;
  sqlite.prepare('INSERT INTO jugadores (uid, codigo, nombre, creado) VALUES (?, ?, ?, ?)').run(uid, `NUEVONU${i + 2}`, 'Nuevo', Date.now());
  sqlite.prepare('INSERT INTO partidas (id, a, b, creada) VALUES (?, ?, ?, 0)').run(`n:${i}`, uid, 'malo2');
  await call('POST', '/denuncia', await token(uid), { id: `n:${i}` });
}
check('las cuentas recién creadas no bastan', sqlite.prepare("SELECT nombre FROM jugadores WHERE uid = 'malo2'").get().nombre === 'Feote');
const punished = (await call('GET', '/yo', await token('malo'))).body;
check('el sancionado espera una semana', punished.nombreLibre > Date.now() + 6 * 86400_000 && punished.nombreLibre <= Date.now() + 7 * 86400_000);

// borrado
sqlite.prepare("INSERT OR IGNORE INTO amigos VALUES ('bea', 'ana')").run(); // fila suelta, sin pareja
await call('POST', '/amigos', ana, { codigo: b1.codigo });
await call('DELETE', '/cuenta', ana);
const left = ['jugadores', 'progreso'].map((t) => sqlite.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE uid = 'ana'`).get().n);
const links = sqlite.prepare("SELECT COUNT(*) AS n FROM amigos WHERE uid = 'ana' OR amigo = 'ana'").get().n;
check('borrar la cuenta no deja rastro', !left.some(Boolean) && links === 0, `${left} ${links}`);
check('ni partidas ni cara a cara', !sqlite.prepare("SELECT 1 FROM partidas WHERE a = 'ana' OR b = 'ana' UNION SELECT 1 FROM parejas WHERE a = 'ana' OR b = 'ana'").get());
check('la otra cuenta sigue', (await call('GET', '/amigos', bea)).status === 200);

console.log(failures ? `\n${failures} fallos` : '\nTodo correcto');
process.exit(failures ? 1 : 0);
