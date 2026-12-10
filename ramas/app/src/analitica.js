// Analítica con Firebase, solo si el proyecto está configurado y el jugador lo acepta.
// Sin consentimiento no se descarga el SDK. Un fallo aquí nunca debe afectar al juego.
import { FIREBASE } from './firebaseConfig.js';
import { cargarFirebase } from './firebaseApp.js';
import * as progreso from './progreso.js';

export const disponible = !!FIREBASE;
/** '' = aún no se ha preguntado · 'si' · 'no' */
export const consentimiento = () => progreso.get().ajustes.analitica;
const aceptada = () => disponible && consentimiento() === 'si';

let carga = null; // promesa de { api, analytics } o null

function cargar() {
  carga ??= cargarFirebase('analytics')
    .then(({ api, app }) => ({ api, analytics: api.getAnalytics(app) }))
    .catch(() => {
      carga = null; // sin red o bloqueado: se reintenta en el siguiente evento
      return null;
    });
  return carga;
}

export function aceptar(si) {
  progreso.mutate((d) => (d.ajustes.analitica = si ? 'si' : 'no'));
  if (!disponible) return;
  // si se retira el permiso con el SDK ya cargado, se apaga la recogida
  if (si) cargar().then((f) => f?.api.setAnalyticsCollectionEnabled(f.analytics, true));
  else carga?.then((f) => f?.api.setAnalyticsCollectionEnabled(f.analytics, false));
}

/** Al abrir el juego: Firebase cuenta solo las visitas y la retención en cuanto se carga. */
export function iniciar() {
  if (aceptada()) cargar();
}

export function evento(nombre, datos) {
  if (aceptada()) cargar().then((f) => aceptada() && f?.api.logEvent(f.analytics, nombre, datos));
}
