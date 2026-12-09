// Pantalla LIGAS Y PERFIL (src/cuenta.js). Sin perfil, explica qué se guarda y lo crea; con perfil,
// tus trofeos, copia del progreso y tus ligas privadas (lista, clasificación y gestión).
import * as cuenta from '../cuenta.js';
import { sfx } from '../engine/audio.js';
import { ask, close as closeModal, toast } from './modal.js';

export const MARCA = { google: 'GOOGLE', apple: 'APPLE' };
const EN_USO = 'Ese correo ya tiene cuenta. Entra como la creaste (Google o Apple).';

const ERRORS = {
  red: 'No hay conexión. Prueba más tarde.',
  servidor: 'El servidor de cuentas no está disponible.',
  'sin-configurar': 'El servidor de cuentas no está disponible.',
  'no-existe': 'No hay ninguna liga con ese código.',
  llena: 'Esa liga ya tiene 50 miembros.',
  maximo: 'Ya estás en 5 ligas: sal de alguna para entrar en otra.',
  vetado: 'No puedes entrar en esa liga.',
  'no-creador': 'Solo quien creó la liga puede hacer eso.',
  formato: 'Ese código no es válido.',
  abuso: 'Demasiados intentos seguidos. Espera un momento.',
  version: 'La copia es de una versión más nueva: actualiza el juego.',
  almacenamiento: 'Este navegador no deja guardar: no se puede recuperar aquí.',
  conflicto: 'La copia ha cambiado desde otro dispositivo. Elige cuál se queda.',
  parcial: 'Datos borrados, pero queda tu acceso con Google o Apple. Entra otra vez y bórralo de nuevo.',
  sesion: 'Tu sesión ha caducado. Vuelve a entrar.',
  'nombre-formato': 'De 3 a 14 letras o números.',
  prohibido: 'Ese nombre no está permitido.',
  espera: 'Todavía no puedes cambiar de nombre.',
  'auth/email-already-in-use': EN_USO,
  'auth/account-exists-with-different-credential': EN_USO,
};
const CLOSED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'];

/** Elemento con clase, texto y hijos. Todo lo que viene del servidor entra como texto. */
export function el(tag, cls, text, ...children) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  e.append(...children);
  return e;
}

export class ProfileScreen {
  constructor(body = document.querySelector('#screen-account .cu-body')) {
    this.body = body;
    this.turn = 0; // lo que llega tarde (tras salir o volver a entrar) se descarta
    this.busy = false;
  }

  async open() {
    this.me = null;
    this.ligas = null;
    this.detalle = null;
    await this.load();
  }

  async load() {
    const turn = ++this.turn;
    this.message('Cargando…');
    try {
      await cuenta.preparar();
      const me = cuenta.tienePerfil() ? await cuenta.yo() : null;
      const ligas = me ? await cuenta.ligas() : null;
      if (me && !cuenta.copiaActiva()) await cuenta.revisarCopia(); // por si quedó a medias
      if (turn !== this.turn) return;
      this.me = me;
      this.ligas = ligas;
      this.detalle = null;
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
      html: '<p>Esa cuenta ya tiene un perfil. Entrarás en él y podrás elegir qué progreso se queda. Las ligas y los trofeos del perfil actual se borran.</p>',
      buttons: [{ label: 'CAMBIAR', cls: 'btn-big', fn: () => this.run(() => cuenta.cambiarCuenta(credential), () => this.load()) }],
      close: 'NO',
    });
  }

  render() {
    if (!this.me) return this.renderStart();
    this.body.replaceChildren(el('div', 'cu-col', '', this.cardMe(), this.cardSave()), this.detalle ? this.cardDetail() : this.cardLeagues());
  }

  renderStart() {
    const actions = el('div', 'cu-actions', '', this.button('CREAR PERFIL', () => this.run(() => cuenta.crear(), () => this.load()), 'btn-big'));
    for (const p of cuenta.PROVEEDORES) actions.append(this.button(`ENTRAR CON ${MARCA[p]}`, () => this.run(() => cuenta.acceder(p), () => this.load())));
    this.body.replaceChildren(
      el('div', 'cu-card cu-center', '',
        el('h3', '', 'TU PERFIL'),
        el('p', '', 'Con un perfil juegas en ligas privadas con tus amigos, ganas trofeos online y guardas una copia de tu progreso. Para crearlo no pedimos nombre ni correo: se crea una cuenta anónima en Google (Firebase) y se guardan en nuestro servidor un nombre (al azar hasta que elijas otro en Ajustes), tus trofeos, tus ligas y tu progreso. Puedes borrar la cuenta cuando quieras.'),
        actions),
    );
  }

  cardMe() {
    return el('div', 'cu-card', '',
      el('h3', '', this.me.nombre),
      el('p', '', `🏆 ${this.me.trofeos} trofeos (récord ${this.me.trofeosMax}). El nombre se cambia en Ajustes.`));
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
    card.append(row);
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

  /** Un campo con su botón; `onSend(texto)` recibe lo escrito. */
  form(placeholder, label, button, onSend, { max = 8, upper = false } = {}) {
    const input = el('input', 'cu-input');
    Object.assign(input, { maxLength: max, placeholder, autocomplete: 'off', spellcheck: false });
    input.setAttribute('aria-label', label);
    if (!upper) input.style.textTransform = 'none';
    const form = el('form', 'cu-row', '', input, el('button', 'btn-small', button));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      sfx.select();
      onSend(upper ? input.value.trim().toUpperCase() : input.value.trim());
    });
    return form;
  }

  /** Mis ligas: lista, crear una y entrar con un código. */
  cardLeagues() {
    const { ligas, cupo, temporada } = this.ligas;
    const list = el('ol', 'cu-friends');
    for (const l of ligas) {
      const row = el('li', 'cu-open', '', el('span', '', '', el('b', '', l.nombre), el('small', '', `${l.miembros} ${l.miembros === 1 ? 'miembro' : 'miembros'}${l.soyCreador ? ' · la creaste tú' : ''}`)), el('em', '', '›'));
      row.tabIndex = 0;
      row.setAttribute('role', 'button');
      const open = () => {
        sfx.select();
        this.run(() => cuenta.verLiga(l.codigo), (d) => {
          this.detalle = d;
          this.render();
        });
      };
      row.addEventListener('click', open);
      row.addEventListener('keydown', (e) => e.key === 'Enter' && open());
      list.append(row);
    }
    if (!ligas.length) list.append(el('li', 'cu-empty', 'Crea una liga y pásales el código a tus amigos, o escribe el que te hayan dado.'));
    const reload = async () => {
      this.ligas = await cuenta.ligas();
      this.render();
    };
    const create = this.form('NOMBRE DE LA LIGA', 'Nombre de la liga', 'CREAR', (nombre) =>
      this.run(() => cuenta.crearLiga(nombre), async (l) => {
        await reload();
        toast(`Liga «${l.nombre}» creada. Su código: ${l.codigo}`, 'gold');
      }), { max: 14 });
    const join = this.form('CÓDIGO DE LIGA', 'Código de liga', 'ENTRAR', (code) => {
      if (code.length !== 8) return toast('El código tiene 8 letras o números');
      this.run(() => cuenta.unirseLiga(code), async (l) => {
        await reload();
        toast(`Ya estás en «${l.nombre}»`);
      });
    }, { upper: true });
    const left = Math.max(0, Math.ceil((temporada.fin - (this.ligas.ahora ?? Date.now())) / 86400_000));
    return el('div', 'cu-card cu-list', '',
      el('h3', '', `MIS LIGAS · ${ligas.length}/5`),
      el('p', '', `Temporada ${temporada.n + 1}: ${left === 1 ? 'acaba hoy' : `quedan ${left} días`}. Hoy puntúan tus ${cupo.cupo} primeras partidas online (${cupo.hoy}/${cupo.cupo}).`),
      list, create, join);
  }

  /** Una liga: clasificación de la temporada, ganadores de jornada y gestión. */
  cardDetail() {
    const d = this.detalle;
    const name = (alias) => d.filas.find((f) => f.alias === alias)?.nombre ?? '?';
    const list = el('ol', 'cu-friends');
    d.filas.forEach((f, i) => {
      const row = el('li', f.yo ? 'cu-me' : '', '',
        el('i', '', `${i + 1}`),
        el('span', '', '', el('b', '', f.yo ? `${f.nombre} (tú)` : f.nombre), el('small', '', `${f.trofeos} trofeos · esta semana ${f.semana}`)),
        el('em', '', `${f.puntos} pts`));
      if (d.soyCreador && !f.yo) {
        const x = this.button('✕', () => this.kick(f), 'cu-x');
        x.setAttribute('aria-label', `Expulsar a ${f.nombre}`);
        row.append(x);
      }
      list.append(row);
    });
    const notes = [];
    if (d.campeonAnterior.length) notes.push(el('p', '', `Campeón de la temporada pasada: ${d.campeonAnterior.join(', ')}`));
    if (d.jornadas.length) notes.push(el('p', '', `Jornadas: ${d.jornadas.map((j) => `${j.semana + 1}ª ${j.alias.map(name).join(' y ')}`).join(' · ')}`));
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(d.codigo);
        toast('Código copiado');
      } catch {
        toast('Cópialo a mano');
      }
    };
    const refresh = (liga) => {
      this.detalle = liga;
      this.render();
    };
    const row = el('div', 'cu-row', '',
      this.button('◀ LIGAS', async () => {
        this.run(() => cuenta.ligas(), (ligas) => {
          this.ligas = ligas;
          this.detalle = null;
          this.render();
        });
      }),
      el('b', 'cu-code', d.codigo),
      this.button('COPIAR', copy));
    const actions = el('div', 'cu-row', '', this.button('SALIR', () => this.leave(d), 'btn-small'));
    if (d.soyCreador) {
      actions.append(
        this.button('RENOMBRAR', () => this.rename(d, refresh)),
        this.button('CÓDIGO NUEVO', () => this.newCode(d, refresh)));
    }
    return el('div', 'cu-card cu-list', '',
      el('h3', '', `${d.nombre} · ${d.miembros} miembros`),
      el('p', '', `Temporada ${d.temporada.n + 1}, semana ${d.temporada.semana + 1} de 4${d.temporada.desde ? ' (la liga empezó en la semana ' + (d.temporada.desde + 1) + ')' : ''}.`),
      row, list, ...notes, actions);
  }

  leave(d) {
    ask({
      title: '¿SALIR DE LA LIGA?',
      html: `<p>Dejarás «${d.nombre}»${d.miembros === 1 ? ' y, como eres el último, se borrará' : ''}. Podrás volver con el código.</p>`,
      buttons: [{ label: 'SALIR', cls: 'btn-big', fn: () => this.run(async () => {
        await cuenta.salirLiga(d.codigo);
        return cuenta.ligas();
      }, (ligas) => {
        this.ligas = ligas;
        this.detalle = null;
        this.render();
      }) }],
      close: 'NO',
    });
  }

  kick(f) {
    const d = this.detalle;
    ask({
      title: '¿EXPULSAR?',
      html: `<p>${f.nombre} saldrá de la liga y no podrá volver a entrar, ni con un código nuevo.</p>`,
      buttons: [{ label: 'EXPULSAR', cls: 'btn-big', fn: () => this.run(async () => {
        await cuenta.expulsar(d.codigo, f.alias);
        return cuenta.verLiga(d.codigo);
      }, (liga) => {
        this.detalle = liga;
        this.render();
      }) }],
      close: 'NO',
    });
  }

  rename(d, refresh) {
    const modal = ask({
      title: 'NOMBRE DE LA LIGA',
      cls: 'modal-name',
      html: '<input class="aj-input" maxlength="14" autocomplete="off" spellcheck="false" enterkeyhint="done" aria-label="Nombre de la liga"><p>De 3 a 14 letras o números.</p>',
      buttons: [{ label: 'GUARDAR', cls: 'btn-big', keep: true, fn: () => save() }],
      close: 'CANCELAR',
    });
    const input = modal.querySelector('input');
    input.value = d.nombre;
    const save = () =>
      this.run(async () => {
        await cuenta.renombrarLiga(d.codigo, input.value.trim());
        return cuenta.verLiga(d.codigo);
      }, (liga) => {
        closeModal();
        refresh(liga);
      });
    input.addEventListener('keydown', (e) => e.key === 'Enter' && save());
    input.focus();
  }

  newCode(d, refresh) {
    ask({
      title: '¿CÓDIGO NUEVO?',
      html: '<p>El código actual dejará de servir. Quienes ya están dentro siguen.</p>',
      buttons: [{ label: 'CAMBIAR', cls: 'btn-big', fn: () => this.run(async () => {
        const { codigo } = await cuenta.nuevoCodigoLiga(d.codigo);
        return cuenta.verLiga(codigo);
      }, refresh) }],
      close: 'NO',
    });
  }
}
