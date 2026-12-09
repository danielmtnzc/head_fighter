// Cuenta (Firebase Authentication), ligas y copia del progreso (API del Worker, worker/src/api.js).
// No se crea ni se carga nada hasta que el jugador entra en CUENTA Y AMIGOS y crea su perfil.
// `ajustes.cuenta`: este dispositivo tiene perfil. `ajustes.copia`: puede subir su progreso; queda en
// false al entrar en una cuenta que ya tenía copia, para no pisarla sin preguntar.
// `ajustes.base` e `intento`: marca de la última copia confirmada y de la última enviada.
import { FIREBASE } from './firebaseConfig.js';
import { cargarFirebase } from './firebaseApp.js';
import { WORKER_URL } from './net/config.js';
import { NATIVA, tokenGoogle } from './app.js';
import * as progreso from './progreso.js';
import { sincronizar } from './reloj.js';
import { mostrable } from './nombreUsuario.js';

const API = `${WORKER_URL.replace(/^ws/, 'http')}/api`;

export const disponible = !!FIREBASE;
// los activados; en la app solo Google, que tiene acceso nativo (Apple llegará con el iPhone)
export const PROVEEDORES = (NATIVA ? ['google'] : ['google', 'apple']).filter((p) => FIREBASE?.[p]);
export const tienePerfil = () => progreso.get().ajustes.cuenta;
export const copiaActiva = () => progreso.get().ajustes.copia;
/** El nombre que verán los rivales ('' sin perfil). */
export const miNombre = () => (disponible && tienePerfil() ? mostrable(progreso.get().ajustes.nombre) : '');

let carga = null; // promesa de { api, auth }

/** SDK de acceso, con la sesión guardada ya recuperada. */
export function preparar() {
  carga ??= cargarFirebase('auth')
    .then(async ({ api, app }) => {
      // en la app, getAuth intenta preparar las ventanas de acceso y puede quedarse colgado
      const auth = NATIVA ? api.initializeAuth(app, { persistence: api.indexedDBLocalPersistence }) : api.getAuth(app);
      await auth.authStateReady();
      return { api, auth };
    })
    .catch((e) => {
      carga = null;
      throw e;
    });
  return carga;
}

let sesion = null; // lo de `preparar` ya resuelto: las ventanas de acceso se abren sin esperas
const listo = async () => (sesion = await preparar());

export class ErrorCuenta extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

export async function pedir(method, path, body, extra = {}) {
  const { auth } = await listo();
  if (!auth.currentUser) throw new ErrorCuenta('sesion');
  const token = await auth.currentUser.getIdToken();
  let res;
  const enviado = Date.now();
  try {
    res = await fetch(API + path, {
      method,
      headers: { Authorization: `Bearer ${token}` },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
      ...extra,
    });
  } catch {
    throw new ErrorCuenta('red');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ErrorCuenta(data.error || 'servidor');
  sincronizar(data.ahora, enviado, Date.now());
  return data;
}

/** Antes de crear una identidad se comprueba que el servidor está montado (sin token responde 401). */
async function comprobarServidor() {
  let res;
  try {
    res = await fetch(`${API}/yo`, { method: 'POST', signal: AbortSignal.timeout(8000) });
  } catch {
    throw new ErrorCuenta('red');
  }
  if (res.status !== 401) throw new ErrorCuenta('servidor');
}

const marcar = (cambios) => progreso.mutate((d) => Object.assign(d.ajustes, cambios));

/** Guarda el nombre para tenerlo al jugar online sin volver a pedirlo. */
function recordarNombre(me) {
  marcar({ nombre: me.nombre });
  progreso.setTrofeos(me.trofeos, me.trofeosMax);
  return me;
}

/** Mi ficha {nombre, trofeos, trofeosMax, nombreGratis, nombreLibre}, o null si la sesión se ha perdido. */
export async function yo() {
  const { auth } = await listo();
  if (!auth.currentUser) {
    marcar({ cuenta: false, copia: false });
    return null;
  }
  try {
    return recordarNombre(await pedir('GET', '/yo'));
  } catch (e) {
    if (e.code !== 'sin-cuenta') throw e;
    marcar({ cuenta: false, copia: false }); // borrada desde otro dispositivo: no se vuelve a crear sola
    return null;
  }
}

export async function crear() {
  const { api, auth } = await listo();
  await comprobarServidor();
  if (!auth.currentUser) await api.signInAnonymously(auth);
  const me = recordarNombre(await pedir('POST', '/yo'));
  olvidarCopia();
  marcar({ cuenta: true });
  await revisarCopia();
  return me;
}

/** Este dispositivo guarda la copia si la cuenta no tiene ninguna o es igual a la suya. */
export async function revisarCopia() {
  const { json, actualizado } = await pedir('GET', '/progreso');
  const mia = !json || json === JSON.stringify(paraCopiar());
  marcar({ copia: mia, base: actualizado || 0 });
  if (mia) await copiar();
}

// ------------------------------------------------------------ Google y Apple
/** 'google' o 'apple' si la cuenta ya está guardada con uno; undefined si es anónima. */
export function proveedor() {
  const datos = sesion?.auth.currentUser?.providerData ?? [];
  return ['google', 'apple'].find((p) => datos.some((d) => d.providerId === `${p}.com`));
}

const claseDe = (api, nombre) => (nombre === 'apple' ? api.OAuthProvider : api.GoogleAuthProvider);
const nuevoProveedor = (api, nombre) => (nombre === 'apple' ? new api.OAuthProvider('apple.com') : new api.GoogleAuthProvider());

/**
 * Une la cuenta anónima con Google o Apple (mismo usuario: no se pierde nada), o entra si no hay
 * sesión. Llamar directamente desde el toque y con `preparar` terminado: si no, el navegador bloquea
 * la ventana. Si ese acceso ya tiene cuenta, lanza `ocupada` con la credencial para `cambiarCuenta`.
 */
export async function acceder(nombre) {
  if (!sesion) await listo();
  const { api, auth } = sesion;
  const provider = nuevoProveedor(api, nombre);
  await trasEntrar(async () => {
    const nativa = NATIVA && api.GoogleAuthProvider.credential(await tokenGoogle());
    if (!auth.currentUser) return nativa ? api.signInWithCredential(auth, nativa) : api.signInWithPopup(auth, provider);
    try {
      return await (nativa ? api.linkWithCredential(auth.currentUser, nativa) : api.linkWithPopup(auth.currentUser, provider));
    } catch (e) {
      const credencial = e.code === 'auth/credential-already-in-use' && (nativa || claseDe(api, nombre).credentialFromError(e));
      if (!credencial) throw e;
      throw Object.assign(new ErrorCuenta('ocupada'), { credencial });
    }
  });
}

/**
 * Pasa del perfil anónimo a uno que ya existía (sus ligas y trofeos se pierden). Primero se entra y después se
 * borra el anónimo (con su token, que sigue valiendo): si el acceso falla no se pierde nada.
 */
export async function cambiarCuenta(credencial) {
  const { api, auth } = await listo();
  const anterior = await auth.currentUser.getIdToken();
  await trasEntrar(() => api.signInWithCredential(auth, credencial));
  await pedir('DELETE', '/cuenta', undefined, { headers: { Authorization: `Bearer ${anterior}` } }).catch(() => {});
}

/** Mientras cambia la sesión no se sube nada: podría pisar la copia de la otra cuenta. */
async function trasEntrar(entrar) {
  const { auth } = sesion;
  const anterior = auth.currentUser?.uid;
  const copia = copiaActiva();
  marcar({ copia: false });
  try {
    await entrar();
  } finally {
    if (auth.currentUser?.uid === anterior) marcar({ copia });
  }
  if (auth.currentUser.uid !== anterior) olvidarCopia();
  recordarNombre(await pedir('POST', '/yo'));
  marcar({ cuenta: true });
  if (!copiaActiva()) await revisarCopia();
}

// ------------------------------------------------------------ nombre y ligas
export const cambiarNombre = async (nombre) => recordarNombre(await pedir('PUT', '/nombre', { nombre }));
/** Mis ligas, la temporada y mi cupo de hoy (worker/src/ligas.js). */
export const ligas = () => pedir('GET', '/ligas');
export const crearLiga = (nombre) => pedir('POST', '/ligas', { nombre });
export const unirseLiga = (codigo) => pedir('POST', '/ligas/unirse', { codigo });
export const verLiga = (codigo) => pedir('GET', `/ligas/${encodeURIComponent(codigo)}`);
export const renombrarLiga = (codigo, nombre) => pedir('PUT', `/ligas/${encodeURIComponent(codigo)}`, { nombre });
export const nuevoCodigoLiga = (codigo) => pedir('POST', `/ligas/${encodeURIComponent(codigo)}/codigo`);
export const salirLiga = (codigo) => pedir('DELETE', `/ligas/${encodeURIComponent(codigo)}/yo`);
export const expulsar = (codigo, alias) => pedir('DELETE', `/ligas/${encodeURIComponent(codigo)}/miembros/${Number(alias)}`);

// ------------------------------------------------------------ copia del progreso
let enviado = '';

function olvidarCopia() {
  enviado = '';
  marcar({ copia: false, base: 0, intento: 0 });
}

function paraCopiar() {
  const { ajustes, ...resto } = progreso.get();
  return resto;
}

/** Sube el progreso si ha cambiado desde la última vez. */
export async function copiar(extra) {
  if (!tienePerfil() || !copiaActiva() || !progreso.isPersistent()) return;
  const data = paraCopiar();
  const texto = JSON.stringify(data);
  if (texto === enviado) return;
  const { base, intento } = progreso.get().ajustes;
  const marca = Date.now();
  marcar({ intento: marca }); // si la respuesta se pierde al cerrar, la próxima vez vale este intento
  try {
    const { actualizado } = await pedir('PUT', `/progreso?marca=${marca}&base=${base}&previo=${intento}`, data, extra);
    marcar({ base: actualizado });
  } catch (e) {
    if (e.code === 'conflicto') marcar({ copia: false });
    throw e;
  }
  enviado = texto;
}

/** Con perfil, la sesión se prepara al arrancar y al volver: al salir ya no da tiempo. */
export function calentar() {
  if (!disponible || !tienePerfil()) return;
  listo()
    .then(async ({ auth }) => {
      await auth.currentUser?.getIdToken();
      if (!progreso.get().ajustes.nombre) await yo(); // perfiles de antes de guardar el nombre aquí
    })
    .catch(() => {});
}

/** Al salir de la app. Un fallo no molesta: se reintenta la próxima vez. */
export function copiarAlSalir() {
  if (disponible && tienePerfil() && copiaActiva()) copiar({ keepalive: true }).catch(() => {});
}

/** → { datos, actualizado } de la copia guardada, o null si no hay. */
export async function leerCopia() {
  const { json, actualizado } = await pedir('GET', '/progreso');
  return json ? { datos: JSON.parse(json), actualizado } : null;
}

/** Sustituye el progreso de este dispositivo por la copia. Después hay que recargar la página. */
export function recuperar({ datos, actualizado }) {
  if (datos.v > progreso.VERSION) throw new ErrorCuenta('version');
  if (!progreso.isPersistent()) throw new ErrorCuenta('almacenamiento'); // se perdería al recargar
  progreso.restore(JSON.stringify({ ...datos, ajustes: { ...progreso.get().ajustes, copia: true, base: actualizado } }));
}

/** El jugador decide que manda lo de este dispositivo. */
export async function sustituirCopia() {
  const { actualizado } = await pedir('GET', '/progreso');
  marcar({ copia: true, base: actualizado || 0 });
  enviado = '';
  await copiar();
}

// ------------------------------------------------------------ borrado
/**
 * Borra los datos del servidor y el usuario de Firebase (el progreso del dispositivo se queda).
 * Con Google o Apple, Firebase pide volver a identificarse: llamar directamente desde el toque.
 */
export async function borrar() {
  if (!sesion) await listo();
  const { api, auth } = sesion;
  const user = auth.currentUser;
  const con = proveedor();
  if (user && con) {
    const res = NATIVA
      ? await api.reauthenticateWithCredential(user, api.GoogleAuthProvider.credential(await tokenGoogle()))
      : await api.reauthenticateWithPopup(user, nuevoProveedor(api, con));
    // Apple exige revocar su permiso al borrar la cuenta
    const token = con === 'apple' && api.OAuthProvider.credentialFromResult(res)?.accessToken;
    if (token) await api.revokeAccessToken(auth, token).catch(() => {});
  }
  const copia = copiaActiva();
  marcar({ copia: false }); // que no se suba nada mientras tanto
  let usuarioBorrado; // el servidor puede borrar el usuario de Firebase
  try {
    ({ usuario: usuarioBorrado } = await pedir('DELETE', '/cuenta'));
  } catch (e) {
    marcar({ copia });
    throw e;
  }
  let quedaUsuario = false;
  try {
    if (usuarioBorrado) await api.signOut(auth);
    else await api.deleteUser(user);
  } catch {
    await api.signOut(auth); // sesión anónima antigua: queda un usuario sin ningún dato
    quedaUsuario = !!con;
  }
  olvidarCopia();
  marcar({ cuenta: false });
  if (quedaUsuario) throw new ErrorCuenta('parcial'); // con Google o Apple conserva el correo: hay que avisar
}
