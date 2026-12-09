// Lo que cambia cuando el juego va dentro de la app (Capacitor). En el navegador no hace nada.
// Sin empaquetador: los plugins se usan desde el puente que Capacitor inyecta en la página.
const capacitor = globalThis.Capacitor;

export const NATIVA = !!capacitor?.isNativePlatform?.();

/** Botón atrás de Android: la app decide qué cerrar. */
export function alPulsarAtras(fn) {
  if (NATIVA) capacitor.Plugins.App.addListener('backButton', fn);
}

/**
 * Selector de cuentas de Google del propio Android (las ventanas de la web no funcionan dentro).
 * → token de identidad para entrar con el SDK web. Cerrarlo lanza `auth/user-cancelled`.
 */
export async function tokenGoogle() {
  try {
    const { credential } = await capacitor.Plugins.FirebaseAuthentication.signInWithGoogle();
    return credential.idToken;
  } catch (e) {
    if (/cancel/i.test(`${e?.code} ${e?.message}`)) throw Object.assign(new Error('cancelado'), { code: 'auth/user-cancelled' });
    console.error(`Google: ${e?.message}`);
    throw Object.assign(new Error('google'), { code: 'auth/google' });
  }
}

/** Enlace que ha abierto la app (también el que la arranca: Capacitor lo guarda hasta aquí). */
export function alAbrirEnlace(fn) {
  if (NATIVA) capacitor.Plugins.App.addListener('appUrlOpen', ({ url }) => fn(url));
}

/** Menú de compartir de Android (el WebView no tiene `navigator.share`). Cerrarlo no es un error. */
export async function compartir(text) {
  try {
    await capacitor.Plugins.Share.share({ text, dialogTitle: 'Enviar código' });
  } catch (e) {
    if (!/cancel/i.test(e?.message)) throw e;
  }
}

/** Deja la app en segundo plano sin cerrarla. */
export function minimizar() {
  capacitor?.Plugins.App.minimizeApp();
}
