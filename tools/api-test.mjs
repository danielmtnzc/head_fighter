// Prueba la API de cuentas sin Cloudflare ni Firebase: D1 simulado con node:sqlite y tokens
// firmados con una clave propia.   node tools/api-test.mjs
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { handleApi, MAX_FRIENDS } from '../worker/src/api.js';
import { createVerifier } from '../worker/src/firebase.js';

let failures = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FALLO'} ${name}${ok ? '' : ` ${detail}`}`);
};

const sqlite = new DatabaseSync(':memory:');
sqlite.exec(readFileSync(new URL('../worker/migrations/0001_cuentas.sql', import.meta.url), 'utf8'));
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
    for (const s of list) await s.run();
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
check('cambia el nombre', (await call('PUT', '/nombre', ana, { a: 0, b: 0 })).body.nombre === 'Botijo Veloz');
check('nombre fuera de lista', (await call('PUT', '/nombre', ana, { a: 999, b: 0 })).status === 400);
check('nombre con texto libre', (await call('PUT', '/nombre', ana, { a: 'push', b: 0 })).status === 400);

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

// borrado
sqlite.prepare("INSERT INTO amigos VALUES ('bea', 'ana')").run(); // fila suelta, sin pareja
await call('POST', '/amigos', ana, { codigo: b1.codigo });
await call('DELETE', '/cuenta', ana);
const left = ['jugadores', 'progreso'].map((t) => sqlite.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE uid = 'ana'`).get().n);
const links = sqlite.prepare("SELECT COUNT(*) AS n FROM amigos WHERE uid = 'ana' OR amigo = 'ana'").get().n;
check('borrar la cuenta no deja rastro', !left.some(Boolean) && links === 0, `${left} ${links}`);
check('la otra cuenta sigue', (await call('GET', '/amigos', bea)).status === 200);

console.log(failures ? `\n${failures} fallos` : '\nTodo correcto');
process.exit(failures ? 1 : 0);
