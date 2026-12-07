// Comprueba el token de sesión de Firebase (JWT RS256) con las claves públicas de Google, sin
// dependencias. https://firebase.google.com/docs/auth/admin/verify-id-tokens
const KEYS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const SKEW = 60; // segundos de margen entre relojes
const REFETCH_MS = 60_000; // un `kid` inventado no obliga a pedir las claves cada vez

const bytes = (b64url) => Uint8Array.from(atob(b64url.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const json = (b64url) => JSON.parse(new TextDecoder().decode(bytes(b64url)));

async function fetchKeys() {
  const res = await fetch(KEYS_URL, { signal: AbortSignal.timeout(4000) });
  if (!res.ok) throw new Error(`claves de Google: HTTP ${res.status}`);
  const maxAge = Number(res.headers.get('Cache-Control')?.match(/max-age=(\d+)/)?.[1]) || 3600;
  return { keys: (await res.json()).keys, maxAge };
}

/**
 * @param load para las pruebas; devuelve { keys: JWK[], maxAge (s) }
 * @returns verify(token, projectId) → uid, o null si el token no vale
 */
export function createVerifier(load = fetchKeys) {
  let cache = { keys: [], until: 0, at: -Infinity };
  let pending = null; // una sola petición de claves a la vez

  function refresh() {
    pending ??= (async () => {
      cache.at = Date.now(); // aunque falle, no se reintenta hasta pasado REFETCH_MS
      const { keys, maxAge } = await load();
      cache.keys = keys;
      cache.until = cache.at + maxAge * 1000;
    })().finally(() => (pending = null));
    return pending;
  }

  async function keyFor(kid) {
    const now = Date.now();
    const find = () => cache.keys.find((k) => k.kid === kid);
    if (now < cache.until && find()) return find();
    if (pending || now - cache.at >= REFETCH_MS) await refresh();
    else if (now >= cache.until) throw new Error('sin claves de Google');
    return find();
  }

  return async function verify(token, projectId) {
    if (!projectId || typeof token !== 'string' || token.length > 4096) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    let head, body, signature;
    try {
      head = json(parts[0]);
      body = json(parts[1]);
      signature = bytes(parts[2]);
    } catch {
      return null;
    }
    const now = Math.floor(Date.now() / 1000);
    const valid =
      head?.alg === 'RS256' &&
      typeof head.kid === 'string' &&
      body?.aud === projectId &&
      body.iss === `https://securetoken.google.com/${projectId}` &&
      typeof body.sub === 'string' && body.sub.length > 0 && body.sub.length <= 128 &&
      body.exp > now &&
      body.iat <= now + SKEW &&
      body.auth_time <= now + SKEW;
    if (!valid) return null;
    const jwk = await keyFor(head.kid); // si Google no responde, lanza: no es culpa del token
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    return (await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature, signed)) ? body.sub : null;
  };
}
