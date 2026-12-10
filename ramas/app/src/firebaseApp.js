// Carga el SDK de Firebase desde gstatic solo cuando hace falta (analítica o cuenta).
import { FIREBASE } from './firebaseConfig.js';

const sdk = (name) => import(`https://www.gstatic.com/firebasejs/${FIREBASE.sdk}/firebase-${name}.js`);

/** → { api: módulo pedido, app }. La app se crea una sola vez. */
export async function cargarFirebase(name) {
  const [base, api] = await Promise.all([sdk('app'), sdk(name)]);
  return { api, app: base.getApps()[0] || base.initializeApp(FIREBASE.options) };
}
