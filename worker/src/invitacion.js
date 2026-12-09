// Enlaces de invitación a una sala (…/s/ABCD). Con la app instalada, Android la abre directamente
// porque este dominio la reconoce (assetlinks.json); sin eso, se ve esta página.
const APP = 'com.aevloop.headfighter';
// Huellas SHA-256 de las firmas de la app. Esta es la de depuración del PC: al publicar en Google Play
// hay que añadir la de firma de Play (y quitar esta).
const FIRMAS = ['D5:73:CC:43:F7:3C:AB:E4:9F:20:31:D6:C7:C4:CA:D4:5F:B7:4F:BF:7B:79:78:A3:E5:42:32:05:E1:8C:D1:6B'];

const pagina = (code, host) => `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>¡Te han retado! · Head Fighter</title>
<meta property="og:type" content="website"><meta property="og:title" content="Head Fighter"><meta property="og:site_name" content="Head Fighter">
<meta property="og:description" content="Cabezones, tortas y colegas: pelea contra tus amigos desde el móvil.">
<meta property="og:image" content="https://${host}/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1rem;padding:1rem;background:#160a35;color:#fff;font-family:system-ui,sans-serif;text-align:center}
b{font-size:3.5rem;letter-spacing:.3em;color:#ffd23f}a{padding:1rem 2rem;border-radius:1rem;background:#ffd23f;color:#160a35;font-weight:800;text-decoration:none}</style>
<h1>¡Te han retado!</h1><b>${code}</b>
<a href="intent://${host}/s/${code}#Intent;scheme=https;package=${APP};end">ABRIR HEAD FIGHTER</a>
<p>Si no se abre, entra en el juego → Online → Meter código.</p></html>`;

/** → respuesta para las rutas de invitación, o null si no es una de ellas. */
export function invitacion(url) {
  const { pathname, host } = new URL(url);
  if (pathname === '/.well-known/assetlinks.json') {
    return Response.json([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: APP, sha256_cert_fingerprints: FIRMAS } }]);
  }
  const code = pathname.match(/^\/s\/([A-HJ-NP-Z]{4})$/)?.[1];
  return code ? new Response(pagina(code, host), { headers: { 'content-type': 'text/html; charset=utf-8' } }) : null;
}
