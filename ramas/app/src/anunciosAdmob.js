// Proveedor de anuncios con recompensa de AdMob para `ads.js`, solo dentro de la app.
// Antes de pedir anuncios se recoge el consentimiento con el formulario de Google (UMP): solo sale
// en los países que lo exigen (Europa y estados de EE. UU.); en iPhone, el mensaje de Google sobre el IDFA
// precede al permiso de seguimiento de Apple (ATT). Mientras `PRUEBA`, se usan el bloque de prueba de Google y anuncios de prueba.
// Ids de la app y del bloque: docs/claude/plan-app.md → «AdMob».
import { NATIVA } from './app.js';
import { PRUEBA } from './build.js';

const AdMob = globalThis.Capacitor?.Plugins?.AdMob;
// bloque con recompensa de cada plataforma: [prueba de Google, real]
const BLOQUES = {
  android: ['ca-app-pub-3940256099942544/5224354917', 'ca-app-pub-7102180082835106/1256538939'],
  ios: ['ca-app-pub-3940256099942544/1712485313', 'ca-app-pub-7102180082835106/8967507999'],
};
const BLOQUE = BLOQUES[globalThis.Capacitor?.getPlatform?.()]?.[PRUEBA ? 0 : 1];
const REINTENTO_MS = 60_000;

let cargado = false;
let cargando = false;
let privacidad = false;

/** Carga el siguiente anuncio; si falla (sin red, sin inventario) se reintenta más tarde. */
async function cargar() {
  if (cargado || cargando) return;
  cargando = true;
  try {
    await AdMob.prepareRewardVideoAd({ adId: BLOQUE, isTesting: PRUEBA, immersiveMode: true });
    cargado = true;
  } catch {
    setTimeout(cargar, REINTENTO_MS);
  } finally {
    cargando = false;
  }
}

/**
 * `showRewardVideoAd` solo responde si se gana el premio; cerrar antes lo dejaría colgado.
 * Por eso se espera al cierre y se mira si llegó el premio.
 */
function mostrar() {
  return new Promise((resolve) => {
    let premio = false;
    let hecho = false;
    const oyentes = [];
    const fin = (ok) => {
      if (hecho) return;
      hecho = true;
      oyentes.forEach((h) => h.then((x) => x.remove()));
      cargado = false;
      cargar();
      resolve(ok);
    };
    oyentes.push(
      AdMob.addListener('onRewardedVideoAdReward', () => (premio = true)),
      AdMob.addListener('onRewardedVideoAdDismissed', () => fin(premio)),
      AdMob.addListener('onRewardedVideoAdFailedToShow', () => fin(false)),
    );
    AdMob.showRewardVideoAd().catch(() => fin(false));
  });
}

/**
 * Inicia AdMob y pide el consentimiento. @returns el proveedor, o null si no se pueden pedir
 * anuncios (fuera de la app, sin plugin, o el jugador no ha dado permiso).
 */
export async function iniciarAdmob() {
  if (!NATIVA || !AdMob || !BLOQUE) return null;
  try {
    let info = await AdMob.requestConsentInfo();
    if (info.isConsentFormAvailable && info.status === 'REQUIRED') info = await AdMob.showConsentForm();
    privacidad = info.privacyOptionsRequirementStatus === 'REQUIRED';
    if (!info.canRequestAds) return null;
    await AdMob.initialize({ maxAdContentRating: 'Teen', initializeForTesting: PRUEBA });
    cargar();
    return { ready: () => cargado, show: () => mostrar() };
  } catch (e) {
    console.error(`AdMob: ${e?.message}`);
    return null;
  }
}

/** Hay que ofrecer en Ajustes volver a elegir el consentimiento (lo decide Google según el país). */
export const pideOpcionesPrivacidad = () => privacidad;

/** Formulario de Google para cambiar el consentimiento de anuncios. */
export async function abrirOpcionesPrivacidad() {
  await AdMob.showPrivacyOptionsForm();
  const info = await AdMob.requestConsentInfo();
  privacidad = info.privacyOptionsRequirementStatus === 'REQUIRED';
  return info.canRequestAds;
}
