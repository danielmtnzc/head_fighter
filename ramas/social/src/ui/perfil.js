// Pantalla CUENTA Y AMIGOS (src/cuenta.js). Sin perfil, explica qué se guarda y lo crea; con perfil,
// nombre, código, amigos, copia del progreso y borrado.
import * as cuenta from '../cuenta.js';
import { NOMBRES, APODOS } from '../characters/piezas.js'; // las mismas listas que worker/src/api.js
import { sfx } from '../engine/audio.js';
import { ask, toast } from './modal.js';

const MARCA = { google: 'GOOGLE', apple: 'APPLE' };
const EN_USO = 'Ese correo ya tiene cuenta. Entra como la creaste (Google o Apple).';

const ERRORS = {
  red: 'No hay conexión. Prueba más tarde.',
  servidor: 'El servidor de cuentas no está disponible.',
  'sin-configurar': 'El servidor de cuentas no está disponible.',
  'no-existe': 'No hay nadie con ese código.',
  'eres-tu': 'Ese es tu propio código.',
  lleno: 'Alguno de los dos ya tiene la lista de amigos llena.',
  formato: 'Ese código no es válido.',
  abuso: 'Demasiados intentos seguidos. Espera un momento.',
  version: 'La copia es de una versión más nueva: actualiza el juego.',
  almacenamiento: 'Este navegador no deja guardar: no se puede recuperar aquí.',
  conflicto: 'La copia ha cambiado desde otro dispositivo. Elige cuál se queda.',
  parcial: 'Datos borrados, pero queda tu acceso con Google o Apple. Entra otra vez y bórralo de nuevo.',
  sesion: 'Tu sesión ha caducado. Vuelve a entrar.',
  'auth/email-already-in-use': EN_USO,
  'auth/account-exists-with-different-credential': EN_USO,
};
const CLOSED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'];

/** Elemento con clase, texto y hijos. Todo lo que viene del servidor entra como texto. */
function el(tag, cls, text, ...children) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  e.append(...children);
  return e;
}

export class ProfileScreen {
  constructor() {
    this.body = document.querySelector('#screen-account .cu-body');
    this.turn = 0; // lo que llega tarde (tras salir o volver a entrar) se descarta
    this.busy = false;
  }

  async open() {
    this.me = null;
    this.league = { filas: [], dias: 0 };
    await this.load();
  }

  async load() {
    const turn = ++this.turn;
    this.message('Cargando…');
    try {
      await cuenta.preparar();
      const me = cuenta.tienePerfil() ? await cuenta.yo() : null;
      const league = me ? await cuenta.liga() : null;
      if (me && !cuenta.copiaActiva()) await cuenta.revisarCopia(); // por si quedó a medias
      if (turn !== this.turn) return;
      this.me = me;
      if (league) this.league = league;
      this.render();
    } catch (e) {
      if (turn === this.turn) this.message(this.text(e), this.button('REINTENTAR', () => this.load()));
    }
  }

  text(e) {
    return ERRORS[e.code] || (e.code?.startsWith('auth/') ? 'No se ha podido entrar. Prueba más tarde.' : ERRORS.red);
  }

  message(text, ...extra) {
    this.body.replaceChildren(el('div', 'cu-card cu-center', '', el('p', '', text), ...extra));
  }

  button(label, fn, cls = 'btn-small') {
    const b = el('button', cls, label);
    b.addEventListener('click', () => {
      sfx.select();
      fn();
    });
    return b;
  }

  /** Una acción cada vez; si falla se avisa y la pantalla se queda como estaba. */
  async run(task, done) {
    if (this.busy) return;
    this.busy = true;
    const turn = this.turn;
    try {
      const result = await task();
      if (turn === this.turn) await done?.(result);
    } catch (e) {
      if (e.code === 'ocupada') this.askSwitch(e.credencial);
      else if (!CLOSED.includes(e.code)) {
        toast(this.text(e));
        if (['conflicto', 'parcial', 'sin-cuenta'].includes(e.code)) setTimeout(() => this.load());
      }
    } finally {
      this.busy = false;
    }
  }

  askSwitch(credential) {
    ask({
      title: '¿CAMBIAR DE PERFIL?',
      html: '<p>Esa cuenta ya tiene un perfil. Entrarás en él: tus amigos pasan contigo y podrás elegir qué progreso se queda. El código y los trofeos del perfil actual se borran.</p>',
      buttons: [{ label: 'CAMBIAR', cls: 'btn-big', fn: () => this.run(() => cuenta.cambiarCuenta(credential), () => this.load()) }],
      close: 'NO',
    });
  }

  render() {
    if (!this.me) return this.renderStart();
    this.body.replaceChildren(el('div', 'cu-col', '', this.cardMe(), this.cardSave()), this.cardLeague());
  }

  renderStart() {
    const actions = el('div', 'cu-actions', '', this.button('CREAR PERFIL', () => this.run(() => cuenta.crear(), () => this.load()), 'btn-big'));
    for (const p of cuenta.PROVEEDORES) actions.append(this.button(`ENTRAR CON ${MARCA[p]}`, () => this.run(() => cuenta.acceder(p), () => this.load())));
    this.body.replaceChildren(
      el('div', 'cu-card cu-center', '',
        el('h3', '', 'TU PERFIL'),
        el('p', '', 'Con un perfil puedes añadir amigos y guardar una copia de tu progreso. Para crearlo no pedimos nombre ni correo: se crea una cuenta anónima en Google (Firebase) y se guardan en nuestro servidor un nombre al azar, tu código, tus amigos y tu progreso. Puedes borrar la cuenta cuando quieras.'),
        actions),
    );
  }

  cardMe() {
    const [first, second] = this.me.nombre.split(' ');
    const select = (list, value) => {
      const s = el('select', 'cu-select', '', ...list.map((n, i) => new Option(n, i)));
      s.value = Math.max(0, list.indexOf(value));
      return s;
    };
    const a = select(NOMBRES, first);
    const b = select(APODOS, second);
    for (const s of [a, b]) {
      s.addEventListener('change', () => this.run(() => cuenta.cambiarNombre(+a.value, +b.value), (me) => {
        this.me = me;
        toast('Nombre cambiado');
      }));
    }
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(this.me.codigo);
        toast('Código copiado');
      } catch {
        toast('Cópialo a mano');
      }
    };
    const renew = () => ask({
      title: '¿CÓDIGO NUEVO?',
      html: '<p>El código actual dejará de servir. Tus amigos siguen en tu lista.</p>',
      buttons: [{ label: 'CAMBIAR', cls: 'btn-big', fn: () => this.run(() => cuenta.cambiarCodigo(), (me) => {
        this.me = me;
        this.render();
      }) }],
      close: 'NO',
    });
    return el('div', 'cu-card', '',
      el('h3', '', 'TU NOMBRE'),
      el('div', 'cu-row', '', a, b),
      el('h3', '', 'TU CÓDIGO'),
      el('div', 'cu-row', '', el('b', 'cu-code', this.me.codigo), this.button('COPIAR', copy), this.button('CAMBIAR', renew)));
  }

  cardSave() {
    const card = el('div', 'cu-card', '',
      el('h3', '', 'COPIA DEL PROGRESO'),
      el('p', '', cuenta.copiaActiva()
        ? 'Se guarda sola al salir del juego.'
        : 'Esta cuenta ya tiene una copia de otro dispositivo. Elige cuál se queda.'));
    const row = el('div', 'cu-row');
    if (cuenta.copiaActiva()) {
      row.append(this.button('GUARDAR AHORA', () => this.run(() => cuenta.copiar(), () => toast('Progreso guardado'))));
    } else {
      row.append(
        this.button('RECUPERAR LA COPIA', () => this.restore()),
        this.button('USAR ESTE PROGRESO', () => this.overwrite()));
    }
    if (!cuenta.proveedor()) {
      for (const p of cuenta.PROVEEDORES) row.append(this.button(`GUARDAR CON ${MARCA[p]}`, () => this.run(() => cuenta.acceder(p), () => this.load())));
    }
    card.append(row, this.button('BORRAR MI CUENTA', () => this.remove(), 'cu-link'));
    return card;
  }

  restore() {
    this.run(() => cuenta.leerCopia(), (copy) => {
      if (!copy) return toast('No hay ninguna copia');
      const d = copy.datos;
      const date = new Date(copy.actualizado).toLocaleDateString('es-ES');
      ask({
        title: '¿RECUPERAR?',
        html: `<p>Copia del <b>${date}</b>: nivel <b>${Number(d.nivel) || 1}</b>, <b>${Number(d.monedas) || 0}</b> monedas. Sustituye todo el progreso de este dispositivo.</p>`,
        buttons: [{ label: 'RECUPERAR', cls: 'btn-big', fn: () => this.run(async () => cuenta.recuperar(copy), () => location.reload()) }],
        close: 'NO',
      });
    });
  }

  overwrite() {
    ask({
      title: '¿USAR ESTE PROGRESO?',
      html: '<p>La copia guardada en la cuenta se sustituirá por el progreso de este dispositivo. No se puede deshacer.</p>',
      buttons: [{ label: 'SUSTITUIR', cls: 'btn-big', fn: () => this.run(() => cuenta.sustituirCopia(), () => this.render()) }],
      close: 'NO',
    });
  }

  remove() {
    ask({
      title: '¿BORRAR TU CUENTA?',
      html: '<p>Se borran tu código, tus amigos y la copia del progreso. No se puede deshacer. El progreso de este dispositivo se queda.</p>',
      buttons: [{ label: 'BORRAR', cls: 'btn-big', fn: () => this.run(() => cuenta.borrar(), () => {
        toast('Cuenta borrada');
        return this.load();
      }) }],
      close: 'NO',
    });
  }

  /** Tabla semanal: tú y tus amigos, y debajo cómo añadir más. */
  cardLeague() {
    const input = el('input', 'cu-input');
    Object.assign(input, { maxLength: 8, placeholder: 'CÓDIGO DE AMIGO', autocomplete: 'off', spellcheck: false });
    input.setAttribute('aria-label', 'Código de amigo');
    const form = el('form', 'cu-row', '', input, el('button', 'btn-small', 'AÑADIR'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const code = input.value.trim().toUpperCase();
      if (code.length !== 8) return toast('El código tiene 8 letras o números');
      sfx.select();
      this.run(async () => {
        const friend = await cuenta.anadirAmigo(code);
        return [friend, await cuenta.liga()];
      }, ([friend, league]) => {
        this.league = league;
        this.render();
        toast(`${friend.nombre} ya está en tu liga`);
      });
    });
    const list = el('ol', 'cu-friends');
    const { filas, dias } = this.league;
    filas.forEach((f, i) => {
      const record = f.yo ? '' : ` · cara a cara ${f.ganadas}-${f.perdidas}`;
      const row = el('li', f.yo ? 'cu-me' : '', '',
        el('i', '', `${i + 1}`),
        el('span', '', '', el('b', '', f.yo ? `${f.nombre} (tú)` : f.nombre), el('small', '', `${f.trofeos} trofeos${record}`)),
        el('em', '', `${f.puntos} pts`));
      if (!f.yo) {
        const x = this.button('✕', () => this.drop(f), 'cu-x');
        x.setAttribute('aria-label', `Quitar a ${f.nombre}`);
        row.append(x);
      }
      list.append(row);
    });
    if (filas.length < 2) list.append(el('li', 'cu-empty', 'Pásale tu código a un amigo o escribe el suyo.'));
    return el('div', 'cu-card cu-list', '',
      el('h3', '', `LIGA DE LA SEMANA · ${dias === 1 ? 'acaba hoy' : `quedan ${dias} días`}`),
      el('p', '', 'Online: ganar 3 puntos, empatar 1.'),
      list, form);
  }

  drop(f) {
    ask({
      title: '¿QUITAR AMIGO?',
      html: '<p>Dejaréis de aparecer en la liga del otro.</p>',
      buttons: [{ label: 'QUITAR', cls: 'btn-big', fn: () => this.run(() => cuenta.quitarAmigo(f.codigo), () => {
        this.league.filas = this.league.filas.filter((x) => x !== f);
        this.render();
      }) }],
      close: 'NO',
    });
  }
}
