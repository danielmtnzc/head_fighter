// Cuenta (Firebase Authentication), ligas y copia del progreso (API del Worker, worker/src/api.js).
// No se crea ni se carga nada hasta que el jugador entra en CUENTA Y AMIGOS y crea su perfil.
// `ajustes.cuenta`: este dispositivo tiene perfil. `ajustes.copia`: puede subir su progreso; queda en
// false al entrar en una cuenta que ya tenía copia, para no pisarla sin preguntar.
// `ajustes.base` e `intento`: marca de la última copia confirmada y de la última enviada.
import { FIREBASE } from './firebaseConfig.js';
import { cargarFirebase } from './firebaseApp.js';
import { WORKER_URL } from './net/config.js';
import { NATIVA, tokenGoogle, cerrarGoogle } from './app.js';
import * as progreso from './progreso.js';
import { sincronizar } from './reloj.js';
import { mostrable } from './nombreUsuario.js';
import { idioma } from './i18n/index.js';

const API = `${WORKER_URL.replace(/^ws/, 'http')}/api`;

export const disponible = !!FIREBASE;
// los activados; en la app solo Google, que tiene acceso nativo (Apple llegará con el iPhone), y el correo
export const PROVEEDORES = (NATIVA ? ['google', 'correo'] : ['google', 'apple', 'correo']).filter((p) => FIREBASE?.[p]);
const ID_PROVEEDOR = { google: 'google.com', apple: 'apple.com', correo: 'password' };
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
      auth.languageCode = idioma(); // el correo para cambiar la contraseña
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

const marcar = (cambios) => progreso.mutate((d) => Object.assign(d.ajustes, cambios));

/** Guarda el nombre para tenerlo al jugar online sin volver a pedirlo. */
function recordarNombre(me) {
  marcar({ nombre: me.nombre });
  progreso.setTrofeos(me.trofeos, me.trofeosMax);
  return me;
}

/** Mi ficha {nombre, trofeos, trofeosMax, nombreGratis, nombreLibre}, o null si la sesión se ha perdido. */
export async function yo() {
  const { api, auth } = await listo();
  if (!tienePerfil() && proveedor()) {
    // sesión de Google o Apple sin perfil aquí (la app se cerró a mitad de un cambio de cuenta): se cierra,
    // si no, «INICIAR SESIÓN» intentaría vincularla y fallaría
    await api.signOut(auth);
    return null;
  }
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

/** Este dispositivo guarda la copia si la cuenta no tiene ninguna o es igual a la suya. */
export async function revisarCopia() {
  const { json, actualizado } = await pedir('GET', '/progreso');
  const mia = !json || json === JSON.stringify(paraCopiar());
  marcar({ copia: mia, base: actualizado || 0 });
  if (mia) await copiar();
}

// ------------------------------------------------------------ Google, Apple y correo
/** 'google', 'apple' o 'correo' si la cuenta ya está guardada con uno; undefined si es anónima. */
export function proveedor() {
  const datos = sesion?.auth.currentUser?.providerData ?? [];
  return Object.keys(ID_PROVEEDOR).find((p) => datos.some((d) => d.providerId === ID_PROVEEDOR[p]));
}

/** Correo y contraseña: `nueva` crea la cuenta, si no se entra en una que ya existe. */
const conCorreo = (api, auth, { email, clave, nueva }) =>
  (nueva ? api.createUserWithEmailAndPassword : api.signInWithEmailAndPassword)(auth, email, clave);

/**
 * Cuenta de correo recién creada: se manda el correo de verificación sin esperar. Sin verificar, entrar luego con
 * Google con el mismo correo le quitaría la contraseña, y cualquiera podría usar el correo de otro.
 */
function verificar(api, auth, res, { nueva }) {
  if (nueva && auth.currentUser) api.sendEmailVerification(auth.currentUser).catch(() => {});
  return res;
}

/** Manda el correo para elegir otra contraseña. */
export async function recordarClave(email) {
  const { api, auth } = await listo();
  await api.sendPasswordResetEmail(auth, email);
}

/** Correo de la cuenta, solo en el dispositivo (no se guarda en el servidor). '' si no hay o Apple lo oculta. */
export function correo() {
  const user = sesion?.auth.currentUser;
  const mail = user?.email || user?.providerData.find((d) => d.email)?.email || '';
  return /privaterelay\.appleid\.com$/i.test(mail) ? '' : mail;
}

/**
 * Cierra la sesión, solo con Google o Apple: una cuenta anónima se perdería. Antes sube el progreso y, si no
 * puede, no sale. El dispositivo se queda como invitado con progreso nuevo, para que el de esta cuenta no pase
 * a la siguiente (se duplicarían monedas). Después hay que recargar la página.
 */
export async function salir() {
  const { api, auth } = await listo();
  await guardarAntesDeSalir();
  marcar({ copia: false }); // que no se suba nada más
  await api.signOut(auth);
  // sin esperas entre el signOut y el progreso en blanco: si la app se cierra ahí, el progreso de esta
  // cuenta se quedaría en un invitado y pasaría a la siguiente
  olvidarCopia();
  progreso.empezarDeCero({ cuenta: false, nombre: '' });
  await cerrarGoogle();
}

let guardado = ''; // el progreso que el servidor ya tiene, comprobado al abrir la ventana de cuenta

/**
 * Sube el progreso aunque parezca igual: hay que saber que el servidor lo tiene. Solo con Google o Apple (una
 * cuenta anónima se perdería al salir) y con la copia activa. Llamarlo al abrir la ventana de cuenta deja listo
 * `cambiar`, que tiene que abrir el selector sin esperas.
 */
export async function guardarAntesDeSalir() {
  await listo();
  guardado = '';
  if (!proveedor()) throw new ErrorCuenta('anonima');
  if (!progreso.isPersistent()) throw new ErrorCuenta('almacenamiento');
  if (!copiaActiva()) throw new ErrorCuenta('sin-elegir');
  enviado = '';
  await copiar();
  // copiar no avisa si se calla (p. ej. una subida anterior dejó un conflicto): se comprueba que salió esta
  const texto = JSON.stringify(paraCopiar());
  if (!copiaActiva() || enviado !== texto) throw new ErrorCuenta('sin-guardar');
  guardado = texto;
}

/**
 * Entra en otra cuenta (Google, Apple o correo, con `datos` = { email, clave, nueva }) sin cerrar antes la sesión. Llamar desde el toque y tras
 * `guardarAntesDeSalir`: en la web el selector es una ventana y se bloquea si antes hay esperas. Si la cuenta
 * elegida no tiene perfil, se crea; si tiene copia, se recupera. → su ficha (como `yo`), o false si se eligió la misma.
 * Después hay que recargar la página.
 */
export async function cambiar(nombre, datos) {
  if (!sesion || !guardado || guardado !== JSON.stringify(paraCopiar())) throw new ErrorCuenta('sin-guardar');
  const { api, auth } = sesion;
  const anterior = auth.currentUser.uid;
  marcar({ copia: false }); // que no se suba nada mientras tanto
  try {
    if (nombre === 'correo') verificar(api, auth, await conCorreo(api, auth, datos), datos);
    else if (NATIVA) {
      await cerrarGoogle(); // si no, el plugin puede entrar solo con la cuenta de antes
      await api.signInWithCredential(auth, api.GoogleAuthProvider.credential(await tokenGoogle()));
    } else {
      const provider = nuevoProveedor(api, nombre);
      provider.setCustomParameters({ prompt: 'select_account' });
      await api.signInWithPopup(auth, provider);
    }
  } finally {
    if (auth.currentUser?.uid === anterior) marcar({ copia: true });
  }
  if (auth.currentUser.uid === anterior) return false;
  // sin esperas entre entrar y el progreso en blanco: el de la otra cuenta no puede quedarse en esta
  guardado = '';
  olvidarCopia();
  progreso.empezarDeCero({ cuenta: false, nombre: '' });
  try {
    const me = recordarNombre(await pedir('POST', '/yo'));
    marcar({ cuenta: true });
    const copia = await leerCopia();
    if (copia) recuperar(copia);
    else await revisarCopia(); // cuenta nueva o sin copia: empieza con el progreso en blanco
    return me;
  } catch (e) {
    // a medias (sin red): mejor invitado que una sesión sin perfil; se vuelve a entrar desde Ajustes
    marcar({ cuenta: false, copia: false });
    await api.signOut(auth).catch(() => {});
    e.trasEntrar = true; // la pantalla ya no es de la cuenta de antes
    throw e;
  }
}

/** El dispositivo no tiene nada propio (p. ej. tras cerrar sesión): la copia de la cuenta se recupera sin preguntar. */
export const progresoNuevo = () => progreso.esNuevo();

const claseDe = (api, nombre) => (nombre === 'apple' ? api.OAuthProvider : api.GoogleAuthProvider);
const nuevoProveedor = (api, nombre) => (nombre === 'apple' ? new api.OAuthProvider('apple.com') : new api.GoogleAuthProvider());

/**
 * Une la cuenta anónima con Google, Apple o correo (`datos` = { email, clave, nueva }) (mismo usuario: no se pierde nada), o entra si no hay
 * sesión. Llamar directamente desde el toque y con `preparar` terminado: si no, el navegador bloquea
 * la ventana. Si ese acceso ya tiene cuenta, lanza `ocupada` con la credencial para `cambiarCuenta`.
 */
export async function acceder(nombre, datos) {
  if (!sesion) await listo();
  const { api, auth } = sesion;
  if (nombre === 'correo') return trasEntrar(() => accederConCorreo(api, auth, datos));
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
 * Sin sesión, entra o crea la cuenta. Con un perfil anónimo, «crear» le vincula el correo (no se pierde nada) y
 * «entrar» es pasar a otra cuenta: `ocupada`, para preguntar antes (sus ligas y trofeos se perderían).
 */
async function accederConCorreo(api, auth, datos) {
  const u = auth.currentUser;
  // sesión de correo o Google sin perfil (p. ej. falló /yo tras crearla): no es anónima, no se vincula ni se borra
  if (u && !u.isAnonymous) {
    if (u.email?.toLowerCase() === datos.email.toLowerCase()) return; // ya dentro: trasEntrar rehace /yo
    await api.signOut(auth);
  }
  if (!auth.currentUser) return verificar(api, auth, await conCorreo(api, auth, datos), datos);
  const credencial = api.EmailAuthProvider.credential(datos.email, datos.clave);
  if (!datos.nueva) throw Object.assign(new ErrorCuenta('ocupada'), { credencial });
  try {
    return verificar(api, auth, await api.linkWithCredential(auth.currentUser, credencial), datos);
  } catch (e) {
    if (e.code !== 'auth/email-already-in-use') throw e;
    throw Object.assign(new ErrorCuenta('ocupada'), { credencial }); // ya tenía cuenta: se entra en ella
  }
}

/**
 * Pasa del perfil anónimo a uno que ya existía (sus ligas y trofeos se pierden). Primero se entra y después se
 * borra el anónimo (con su token, que sigue valiendo): si el acceso falla no se pierde nada.
 */
export async function cambiarCuenta(credencial) {
  const { api, auth } = await listo();
  const prev = auth.currentUser;
  const anterior = await prev.getIdToken();
  await trasEntrar(() => api.signInWithCredential(auth, credencial));
  // solo se borra un anónimo que se ha dejado atrás: nunca la cuenta en la que se acaba de entrar
  if (!prev.isAnonymous || auth.currentUser.uid === prev.uid) return;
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

let subida = Promise.resolve();

/** Sube el progreso si ha cambiado desde la última vez. De una en una: dos a la vez darían un conflicto falso. */
export function copiar(extra) {
  const p = subida.catch(() => {}).then(() => copiarYa(extra));
  subida = p;
  return p;
}

async function copiarYa(extra) {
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
 * Borra los datos del servidor y el usuario de Firebase (el progreso del dispositivo se queda). El usuario
 * lo borra el servidor como administrador (worker/src/usuario.js), así que con Google no hay que volver a
 * elegir la cuenta. Apple sí: exige revocar su permiso, y para eso hay que identificarse otra vez desde el toque.
 */
export async function borrar() {
  if (!sesion) await listo();
  const { api, auth } = sesion;
  const user = auth.currentUser;
  const con = proveedor();
  if (user && con === 'apple') {
    const res = await api.reauthenticateWithPopup(user, nuevoProveedor(api, con));
    const token = api.OAuthProvider.credentialFromResult(res)?.accessToken;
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
