// Borra un usuario de Firebase Authentication como administrador. El juego no siempre puede: Firebase
// pide una sesión reciente y un anónimo no tiene cómo volver a identificarse.
// Necesita el secreto FIREBASE_SERVICE_ACCOUNT: el JSON de la clave de una cuenta de servicio con el
// rol «Administrador de Firebase Authentication».
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/identitytoolkit';

const b64url = (data) => btoa(String.fromCharCode(...new Uint8Array(data))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const part = (obj) => b64url(new TextEncoder().encode(JSON.stringify(obj)));

async function accessToken({ client_email, private_key }) {
  const der = Uint8Array.from(atob(private_key.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const now = Math.floor(Date.now() / 1000);
  const data = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iss: client_email, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 600 })}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(data));
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${data}.${b64url(signature)}` }),
    signal: AbortSignal.timeout(2500),
  });
  if (!res.ok) throw new Error(`token de servicio: HTTP ${res.status}`);
  return (await res.json()).access_token;
}

/** → true si el usuario queda borrado; false sin secreto o si algo falla (los datos ya se han borrado). */
export async function deleteAuthUser(env, uid) {
  if (!env.FIREBASE_SERVICE_ACCOUNT) return false;
  try {
    const token = await accessToken(JSON.parse(env.FIREBASE_SERVICE_ACCOUNT));
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/accounts:delete`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ localId: uid }),
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return true;
  } catch (e) {
    // el mensaje no lleva la clave: solo el paso que ha fallado
    console.error(`borrar usuario de Firebase: ${e.name === 'SyntaxError' ? 'secreto mal formado' : e.message}`);
    return false;
  }
}
