// Pantalla LIGAS Y PERFIL (src/cuenta.js). Sin perfil, presenta las ligas y abre la ventana de acceso (`openLogin`, la misma que usa Ajustes); con perfil,
// tus trofeos y tus ligas privadas (lista, clasificación y gestión).
import * as cuenta from '../cuenta.js';
import { sfx } from '../engine/audio.js';
import { ask, close as closeModal, toast } from './modal.js';
import { revisar, nombreAlAzar, MIN, MAX, CAMBIOS_GRATIS, ESPERA_MS } from '../nombreUsuario.js';
import { tr, fecha, lista } from '../i18n/index.js';

export { fecha };

export const MARCA = { google: 'GOOGLE', apple: 'APPLE', correo: tr('perfil.marca.correo') };
// Botones de acceso según las guías de marca de Google (logo «G» a color sobre blanco) y de Apple (logo blanco sobre negro)
const LOGO_GOOGLE = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const LOGO_APPLE = '<svg viewBox="0 0 814 1000" aria-hidden="true"><path fill="currentColor" d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105.6-57-155.5-127C46.7 790.7 0 663 0 541.8c0-194.4 126.4-297.5 250.8-297.5 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z"/></svg>';
const LOGO_CORREO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M3 6h18v12H3z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="m3 6 9 7 9-7"/></svg>';
export const LOGO = { google: LOGO_GOOGLE, apple: LOGO_APPLE, correo: LOGO_CORREO };
const SSO = {
  google: `${LOGO_GOOGLE}<span>${tr('perfil.sso.con', { marca: 'Google' })}</span>`,
  apple: `${LOGO_APPLE}<span>${tr('perfil.sso.con', { marca: 'Apple' })}</span>`,
  correo: `${LOGO_CORREO}<span>${tr('perfil.sso.correo')}</span>`,
};
const EN_USO = tr('perfil.error.enUso');
const CORREO_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CLAVE_MIN = 8;
const MAL = tr('perfil.error.mal');

const MAX_LIGAS = 4; // igual que MAX_LEAGUES en worker/src/ligas.js

const ERRORS = {
  red: tr('perfil.error.red'),
  servidor: tr('perfil.error.servidor'),
  'sin-configurar': tr('perfil.error.servidor'),
  'no-existe': tr('perfil.error.noExiste'),
  llena: tr('perfil.error.llena'),
  maximo: tr('perfil.error.maximo'),
  vetado: tr('perfil.error.vetado'),
  'no-creador': tr('perfil.error.noCreador'),
  formato: tr('perfil.error.formato'),
  abuso: tr('perfil.error.abuso'),
  version: tr('perfil.error.version'),
  almacenamiento: tr('perfil.error.almacenamiento'),
  conflicto: tr('perfil.error.conflicto'),
  parcial: tr('perfil.error.parcial'),
  sesion: tr('perfil.error.sesion'),
  'sin-guardar': tr('perfil.error.sinGuardar'),
  'sin-elegir': tr('perfil.error.sinElegir'),
  anonima: tr('perfil.error.anonima'),
  'nombre-formato': tr('perfil.error.nombreFormato'),
  prohibido: tr('perfil.error.prohibido'),
  espera: tr('perfil.error.espera'),
  'auth/email-already-in-use': EN_USO,
  'auth/invalid-credential': MAL,
  'auth/wrong-password': MAL,
  'auth/user-not-found': MAL,
  'auth/invalid-email': tr('perfil.error.correoMal'),
  'auth/weak-password': tr('perfil.error.claveCorta', { n: CLAVE_MIN }),
  'auth/too-many-requests': tr('perfil.error.muchos'),
  'auth/operation-not-allowed': tr('perfil.error.correoNo'),
  'auth/network-request-failed': tr('perfil.error.red'),
  'auth/missing-password': tr('perfil.error.escribeClave'),
  'auth/provider-already-linked': tr('perfil.error.yaDentro'),
  'auth/requires-recent-login': tr('perfil.error.reciente'),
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

/** Matiz estable (0-359) a partir de un texto: da a cada liga y a cada jugador su color. */
export function hue(text) {
  let h = 7;
  for (const c of String(text)) h = (h * 31 + c.codePointAt(0)) % 360;
  return h;
}

/** Círculo con la inicial y el color del nombre. */
export function avatar(name, cls = '') {
  const a = el('i', `lg-av ${cls}`, [...String(name)][0]?.toUpperCase() ?? '?');
  a.style.setProperty('--h', hue(name));
  return a;
}

const MEDAL = ['🥇', '🥈', '🥉'];

export class ProfileScreen {
  constructor(body = document.querySelector('#screen-account .cu-body')) {
    this.body = body;
    this.turn = 0; // lo que llega tarde (tras salir o volver a entrar) se descarta
    this.busy = false;
    this.api = cuenta; // sustituible: tools/ligas-demo.html usa uno de mentira
  }

  async open() {
    this.closeRanking();
    this.me = null;
    this.ligas = null;
    this.detalle = null;
    await this.load();
  }

  async load() {
    const turn = ++this.turn;
    this.message('Cargando…');
    try {
      await this.api.preparar();
      const me = this.api.tienePerfil() ? await this.api.yo() : null;
      const ligas = me ? await this.api.ligas() : null;
      if (me && !this.api.copiaActiva()) await this.api.revisarCopia(); // por si quedó a medias
      if (turn !== this.turn) return;
      this.me = me;
      this.ligas = ligas;
      this.detalle = null;
      this.render();
      if (me && !this.api.copiaActiva()) this.askProgress();
    } catch (e) {
      if (turn === this.turn) this.message(this.text(e), this.button(tr('comun.reintentar'), () => this.load()));
    }
  }

  text(e) {
    return ERRORS[e.code] || (e.code?.startsWith('auth/') ? tr('perfil.error.noEntrar') : ERRORS.red);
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
      title: tr('perfil.cambiar.titulo'),
      // con correo aún no se ha comprobado la contraseña: no se puede afirmar que la cuenta exista
      html: credential?.providerId === 'password'
        ? `<p>${tr('perfil.cambiar.correo')}</p>`
        : `<p>${tr('perfil.cambiar.otro')}</p>`,
      buttons: [{ label: tr('perfil.cambiar'), cls: 'btn-big', fn: () => this.run(() => this.api.cambiarCuenta(credential), () => this.load()) }],
      close: tr('comun.no'),
    });
  }

  render() {
    if (!this.me) return this.renderStart();
    // la clasificación abierta se rehace con los datos nuevos (p. ej. tras expulsar a alguien)
    const reopen = this.drawer && this.detalle;
    this.closeRanking();
    this.body.replaceChildren(this.detalle ? this.sideDetail() : el('div', 'cu-col', '', this.cardMe()), this.detalle ? this.cardDetail() : this.cardLeagues());
    if (reopen) this.openRanking();
  }

  /** Sin perfil: presentación y un único acceso (el mismo que en Ajustes), fijo abajo en la línea de VOLVER. */
  renderStart() {
    const perk = (icon, color, title, text, i) => {
      const card = el('div', 'lg-perk', '', el('b', '', icon), el('div', '', '', el('span', '', title), el('small', '', text)));
      card.style.setProperty('--c', color);
      card.style.setProperty('--i', i);
      return card;
    };
    const chip = (icon, text) => el('span', 'lg-chip', '', el('i', '', icon), text);
    const login = el('button', 'lg-cta lg-cta-login', '', el('i', '', '👤'), el('span', '', tr('perfil.intro.entrar')));
    login.addEventListener('click', () => { sfx.select(); this.openLogin(); });
    this.body.replaceChildren(
      el('div', 'lg-hero', '',
        el('div', 'lg-art', '',
          el('div', 'lg-emblem', '', el('span', '', '🏆'), el('i', 'lg-spark', '✦'), el('i', 'lg-spark', '✦')),
          el('h3', '', tr('perfil.intro.titulo')),
          el('p', 'lg-sub', tr('perfil.intro.sub')),
          el('div', 'lg-chips', '', chip('👥', tr('perfil.intro.chipAmigos')), chip('⏱', tr('perfil.intro.chipSemanas')), chip('🏅', tr('perfil.intro.chipTrofeos')))),
        el('div', 'lg-side', '',
          perk('👥', '#3ee0ff', tr('perfil.intro.ligas'), tr('perfil.intro.ligasTxt'), 0),
          perk('📈', '#ffd23f', tr('perfil.trofeosTemporada'), tr('perfil.trofeosTemporadaTxt'), 1),
          perk('☁️', '#7dff8a', tr('perfil.intro.salvo'), tr('perfil.intro.salvoTxt'), 2))),
      el('div', 'lg-btns', '', login),
    );
  }

  /** Ventana de acceso compartida con Ajustes. `crear`: ofrece también un perfil sin correo. */
  async openLogin(crear = true) {
    if (this.busy) return;
    // Firebase se carga antes de mostrar la ventana: así el toque en Google abre su ventana sin bloqueos
    await this.run(() => this.api.preparar(), () => this.chooseLogin(crear));
  }

  /** Botón ✕ de las ventanas con diseño propio (también se cierran tocando fuera). */
  closeX(modal) {
    const x = this.button('✕', () => closeModal(), 'ac-x');
    x.setAttribute('aria-label', tr('comun.cerrarAria'));
    modal.querySelector('.modal-card').prepend(x);
  }

  /**
   * Ventana de acceso: a la izquierda qué se gana, a la derecha Google, Apple o correo. `crear` false: asegurar
   * un perfil anónimo de antes (ya no se crean). `cambio`: con una cuenta ya abierta (TU CUENTA en Ajustes),
   * `cambio.acceder(p, datos)` sustituye a entrar. Google y Apple llaman directamente desde el toque: en la web
   * su ventana lo necesita.
   */
  chooseLogin(crear, cambio = null) {
    const modo = cambio ? 'cambio' : crear ? 'entrar' : 'asegurar';
    const txt = {
      entrar: { title: tr('perfil.login.entrar'), sub: tr('perfil.login.entrarSub'), icon: '🥊' },
      cambio: { title: tr('perfil.login.cambio'), sub: tr('perfil.login.cambioSub'), icon: '⇄' },
      asegurar: { title: tr('perfil.login.asegurar'), sub: tr('perfil.login.asegurarSub'), icon: '🔒' },
    }[modo];
    const modal = ask({ title: txt.title, cls: `modal-login lo-${modo}`, close: null });
    this.closeX(modal);
    const perk = (icon, title, text) => el('li', '', '', el('i', '', icon), el('div', '', '', el('b', '', title), el('small', '', text)));
    const side = el('div', 'lo-side', '',
      el('div', 'lo-rays'),
      el('div', 'lo-emblem', txt.icon),
      el('ul', 'lo-perks', '',
        perk('📱', tr('perfil.login.movil'), tr('perfil.login.movilTxt')),
        perk('👥', tr('perfil.login.ligas'), tr('perfil.login.ligasTxt')),
        perk('🏆', tr('perfil.trofeosTemporada'), tr('perfil.trofeosTemporadaTxt'))));
    const main = el('div', 'lo-main', '', el('p', 'lo-sub', txt.sub));
    // con el aspecto que exigen Google y Apple: mismo tamaño, su logo y su texto
    for (const p of this.api.PROVEEDORES) {
      const go = p === 'correo' ? () => this.askEmail(crear, cambio)
        : cambio ? () => {
          closeModal();
          cambio.acceder(p);
        } : () => {
          closeModal();
          this.run(() => this.api.acceder(p), () => this.entered(false));
        };
      const b = this.button('', go, `btn-sso sso-${p}`);
      b.innerHTML = SSO[p];
      main.append(b);
    }
    main.append(el('p', 'lo-legal', tr('perfil.login.legal')));
    modal.querySelector('.modal-body').append(side, main);
  }

  /**
   * Correo y contraseña: pestañas ENTRAR / CREAR CUENTA, los dos campos en fila y «¿Olvidaste la contraseña?».
   * Baja y arriba, para que el teclado del móvil no la tape (soluciones.md).
   */
  askEmail(crear, cambio) {
    let tab = crear || cambio ? 'entrar' : 'crear'; // al asegurar un perfil anónimo, lo normal es crear
    const modal = ask({
      title: tr('perfil.correo.titulo'),
      cls: 'modal-email',
      html: `<div class="em-top"><button type="button" class="em-back" aria-label="${tr('perfil.volver')}">‹</button>`
        + `<div class="em-tabs" role="tablist"><button type="button" role="tab" data-tab="entrar">${tr('perfil.entrar')}</button><button type="button" role="tab" data-tab="crear">${tr('perfil.correo.crear')}</button></div></div>`
        + '<div class="em-fields">'
        + `<div class="em-field"><i aria-hidden="true">✉</i><input class="em-mail" type="email" name="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" placeholder="${tr('perfil.correo.ph')}" aria-label="${tr('perfil.correo.correo')}"></div>`
        + `<div class="em-field"><i aria-hidden="true">🔑</i><input class="em-clave" type="password" name="password" placeholder="${tr('perfil.correo.clave')}" aria-label="${tr('perfil.correo.clave')}"><button type="button" class="em-eye" aria-label="${tr('perfil.correo.mostrar')}">👁</button></div>`
        + '</div>'
        + `<div class="em-foot"><div class="em-extra"><p class="em-hint"></p><button type="button" class="em-forgot">${tr('perfil.correo.olvido')}</button></div><button type="button" class="btn-big em-go">${tr('perfil.entrar')}</button></div>`,
      close: null,
    });
    this.closeX(modal);
    const $ = (sel) => modal.querySelector(sel);
    const mail = $('.em-mail');
    const pass = $('.em-clave');
    const show = () => {
      for (const b of modal.querySelectorAll('.em-tabs button')) {
        b.classList.toggle('on', b.dataset.tab === tab);
        b.setAttribute('aria-selected', b.dataset.tab === tab);
      }
      pass.autocomplete = tab === 'crear' ? 'new-password' : 'current-password';
      $('.em-hint').textContent = tab === 'crear' ? tr('perfil.correo.minimo', { n: CLAVE_MIN }) : '';
      $('.em-forgot').classList.toggle('hidden', tab === 'crear');
      $('.em-go').textContent = tab === 'crear' ? tr('perfil.correo.crear') : tr('perfil.entrar');
    };
    const on = (sel, fn) => $(sel).addEventListener('click', () => {
      sfx.select();
      fn();
    });
    for (const b of modal.querySelectorAll('.em-tabs button')) {
      b.addEventListener('click', () => {
        sfx.select();
        tab = b.dataset.tab;
        show();
      });
    }
    on('.em-back', () => this.chooseLogin(crear, cambio));
    on('.em-eye', () => {
      pass.type = pass.type === 'password' ? 'text' : 'password';
      $('.em-eye').classList.toggle('on', pass.type === 'text');
    });
    const email = () => {
      const value = mail.value.trim();
      if (CORREO_OK.test(value)) return value;
      toast(tr('perfil.correo.valido'), 'bad');
      mail.focus();
      return '';
    };
    const send = () => {
      const datos = { email: email(), clave: pass.value, nueva: tab === 'crear' };
      if (!datos.email) return;
      if (!datos.clave) return toast(tr('perfil.error.escribeClave'), 'bad');
      if (datos.nueva && datos.clave.length < CLAVE_MIN) return toast(tr('perfil.error.claveCorta', { n: CLAVE_MIN }), 'bad');
      if (cambio) return cambio.acceder('correo', datos);
      this.run(() => this.api.acceder('correo', datos), () => {
        closeModal();
        return this.entered(false);
      });
    };
    on('.em-go', send);
    on('.em-forgot', () => {
      const value = email();
      if (!value) return;
      this.run(() => this.api.recordarClave(value), () => toast(tr('perfil.correo.recordar'), 'gold'));
    });
    for (const input of [mail, pass]) input.addEventListener('keydown', (e) => e.key === 'Enter' && send());
    show();
    mail.focus();
  }

  /** Tras entrar o crear la cuenta: si aún lleva el nombre al azar del servidor, se le pide uno. */
  async entered() {
    await this.load();
    if (this.me?.nombreGratis === CAMBIOS_GRATIS) this.askName();
  }

  /**
   * Elegir nombre, con dado para sacar uno gracioso. La misma ventana sirve al crear la cuenta y al
   * editarlo en Ajustes (`editar`). Sin botón de cerrar: tocar fuera deja el nombre que ya tenía
   * (al crear la cuenta, el que puso el servidor al azar).
   */
  askName(editar = false) {
    const me = this.me;
    // bloqueado: se ve el nombre y hasta cuándo, sin poder escribir
    const locked = me.nombreLibre > Date.now();
    const modal = ask({
      title: editar ? tr('perfil.nombre.titulo') : tr('perfil.nombre.nuevo'),
      cls: 'modal-name modal-welcome',
      html: `<input class="aj-input" maxlength="${MAX}" autocomplete="off" spellcheck="false" enterkeyhint="done" placeholder="${tr('perfil.nombre.titulo')}" aria-label="${tr('perfil.nombre.aria')}">`
        + `<button type="button" class="lg-dice" aria-label="${tr('perfil.nombre.azar')}">🎲</button>`
        + `<p>${tr('perfil.nombre.hint', { min: MIN, max: MAX })}</p>`,
      buttons: [locked
        ? { label: tr('perfil.vale'), cls: 'btn-big' }
        : { label: tr('perfil.guardar'), cls: 'btn-big', keep: true, fn: () => save() }],
      close: null,
    });
    const input = modal.querySelector('input');
    const dice = modal.querySelector('.lg-dice');
    const hint = modal.querySelector('.modal-body p');
    input.value = me.nombre.length <= MAX ? me.nombre : '';
    const bloquear = (hasta) => {
      input.disabled = true;
      dice.disabled = true;
      hint.classList.add('nm-locked');
      hint.textContent = tr('perfil.nombre.bloqueado', { fecha: fecha(hasta) });
    };
    if (locked) return bloquear(me.nombreLibre);
    dice.addEventListener('click', () => {
      sfx.select();
      let name;
      do name = nombreAlAzar(); while (!revisar(name).nombre);
      input.value = name;
      dice.classList.remove('roll');
      void dice.offsetWidth;
      dice.classList.add('roll');
    });
    const save = () => {
      if (input.disabled) return closeModal(); // el servidor dijo que no: el botón ya es «VALE»
      const { nombre, error } = revisar(input.value);
      if (error) return toast(this.text({ code: error === 'formato' ? 'nombre-formato' : error }), 'bad');
      if (nombre === me.nombre) return closeModal(); // se queda con el que tenía: no gasta el cambio
      if (this.busy) return;
      this.busy = true;
      this.api.cambiarNombre(nombre).then((updated) => {
        this.me = updated;
        closeModal();
        this.render();
        const next = updated.nombreLibre > Date.now() ? tr('perfil.nombre.proximo', { fecha: fecha(updated.nombreLibre) }) : '';
        toast(editar ? tr('perfil.nombre.guardado') + next : tr('perfil.nombre.bienvenida', { nombre: updated.nombre }), 'gold');
      }, async (e) => {
        if (e.code !== 'espera') return toast(this.text(e), 'bad');
        // el servidor no lo ha cambiado: se dice en la ventana y se vuelve al nombre de verdad
        const fresh = await this.api.yo().catch(() => null);
        if (fresh) {
          this.me = fresh;
          this.render();
        }
        input.value = this.me.nombre;
        bloquear(this.me.nombreLibre > Date.now() ? this.me.nombreLibre : Date.now() + ESPERA_MS);
        modal.querySelector('.modal-actions button').textContent = tr('perfil.vale');
      }).finally(() => {
        this.busy = false;
      });
    };
    input.addEventListener('keydown', (e) => e.key === 'Enter' && save());
    input.focus();
    input.select();
  }

  cardMe() {
    const { temporada, cupo } = this.ligas;
    const left = Math.max(0, Math.ceil((temporada.fin - (this.ligas.ahora ?? Date.now())) / 86400_000));
    const week = Math.min(3, Math.max(0, temporada.semana ?? 3 - Math.floor((left - 1) / 7)));
    const weeks = el('div', 'lg-weeks');
    for (let i = 0; i < 4; i++) weeks.append(el('i', i < week ? 'done' : i === week ? 'now' : ''));
    const pips = el('div', 'lg-pips');
    for (let i = 0; i < cupo.cupo; i++) pips.append(el('i', i < cupo.hoy ? 'on' : ''));
    return el('div', 'lg-me', '',
      el('div', 'lg-me-top', '',
        avatar(this.me.nombre, 'big'),
        el('div', '', '', el('h3', '', this.me.nombre), el('small', '', tr('perfil.yo.nombreAjustes')))),
      el('div', 'lg-trophies', '',
        el('b', '', '🏆', el('span', '', `${this.me.trofeos}`)),
        el('small', '', tr('perfil.yo.record', { n: this.me.trofeosMax }))),
      el('div', 'lg-season', '',
        el('div', 'lg-line', '', el('b', '', tr('perfil.temporada.n', { n: temporada.n + 1 })), el('em', left <= 3 ? 'warn' : '', left === 1 ? tr('perfil.temporada.acabaHoy') : tr('perfil.temporada.dias', { n: left }))),
        weeks),
      el('div', 'lg-season', '',
        el('div', 'lg-line', '', el('b', '', tr('perfil.yo.partidasHoy')), el('em', '', `${cupo.hoy}/${cupo.cupo}`)),
        pips));
  }

  /** La cuenta ya tenía progreso (de otro móvil): hay que elegir cuál se queda. */
  askProgress() {
    this.run(() => this.api.leerCopia(), (copy) => {
      if (!copy) return;
      // en blanco (p. ej. tras cerrar sesión) no hay nada que elegir: ofrecer «EL DE ESTE MÓVIL» vaciaría la cuenta
      if (this.api.progresoNuevo?.()) {
        this.api.recuperar(copy); // si falla, `run` lo avisa
        return location.reload();
      }
      const d = copy.datos;
      ask({
        title: tr('perfil.progreso.titulo'),
        html: `<p>${tr('perfil.progreso.texto', { nivel: `<b>${Number(d.nivel) || 1}</b>`, monedas: `<b>${tr('comun.monedas', { n: Number(d.monedas) || 0 })}</b>` })}</p>`,
        buttons: [
          { label: tr('perfil.progreso.cuenta'), cls: 'btn-big', fn: () => this.run(async () => this.api.recuperar(copy), () => location.reload()) },
          { label: tr('perfil.progreso.movil'), fn: () => this.overwrite() },
        ],
        close: tr('perfil.progreso.luego'),
      });
    });
  }

  overwrite() {
    ask({
      title: tr('perfil.progreso.usarMovil'),
      html: `<p>${tr('perfil.progreso.sustituirTxt')}</p>`,
      buttons: [{ label: tr('perfil.progreso.sustituir'), cls: 'btn-big', fn: () => this.run(() => this.api.sustituirCopia(), () => this.render()) }],
      close: tr('comun.no'),
    });
  }

  /** Ventana con un campo de texto y un botón. `onSend(texto)` recibe lo escrito. */
  prompt({ title, hint, placeholder, label, button, max = 14, upper = false, cls = '', onSend }) {
    const modal = ask({
      title,
      cls: `modal-name ${cls}`,
      html: `<input class="aj-input" maxlength="${max}" autocomplete="off" spellcheck="false" enterkeyhint="done" placeholder="${placeholder}" aria-label="${label}"><p>${hint}</p>`,
      buttons: [{ label: button, cls: 'btn-big', keep: true, fn: () => send() }],
      close: tr('comun.cancelar'),
    });
    const input = modal.querySelector('input');
    if (upper) input.style.textTransform = 'uppercase';
    const send = () => onSend(upper ? input.value.trim().toUpperCase() : input.value.trim());
    input.addEventListener('keydown', (e) => e.key === 'Enter' && send());
    input.focus();
  }

  /** Mis ligas: tarjetas con escudo, crear una y entrar con un código. */
  cardLeagues() {
    const { ligas } = this.ligas;
    const reload = async () => {
      this.ligas = await this.api.ligas();
      this.render();
    };
    const create = () => this.prompt({
      title: tr('perfil.liga.crear'), cls: 'modal-welcome modal-liga', placeholder: tr('perfil.liga.nombrePh'), label: tr('perfil.liga.nombre'), button: tr('perfil.liga.crearBtn'), hint: tr('perfil.liga.crearHint'),
      onSend: (nombre) => this.run(() => this.api.crearLiga(nombre), async (l) => {
        closeModal();
        await reload();
        toast(tr('perfil.liga.creada', { nombre: l.nombre, codigo: l.codigo }), 'gold');
      }),
    });
    const join = () => this.prompt({
      title: tr('perfil.liga.unirse'), placeholder: tr('perfil.liga.codigoPh'), label: tr('perfil.liga.codigo'), button: tr('perfil.entrar'), max: 8, upper: true, hint: tr('perfil.error.codigo8'),
      onSend: (code) => {
        if (code.length !== 8) return toast(tr('perfil.liga.codigo8'));
        this.run(() => this.api.unirseLiga(code), async (l) => {
          closeModal();
          await reload();
          toast(tr('perfil.liga.yaEstas', { nombre: l.nombre }));
        });
      },
    });
    const grid = el('div', 'lg-grid');
    for (const l of ligas.slice(0, MAX_LIGAS)) {
      const card = el('button', 'lg-card', '',
        el('i', 'lg-crest', [...l.nombre][0].toUpperCase()),
        el('span', '', '', el('b', '', l.nombre), el('small', '', `${l.soyCreador ? '👑 ' : ''}👥 ${tr('perfil.liga.miembros', { n: l.miembros })}`)),
        // tu puesto como medalla (oro, plata, bronce); sin «º», que con esta letra parece un 0
        l.puesto ? el('div', `lg-pos p${Math.min(l.puesto, 4)}`, '', el('b', '', String(l.puesto)), el('small', '', tr('perfil.liga.puesto'))) : el('em', '', '›'));
      if (l.puesto) {
        // tus puntos frente a los del líder
        const fill = el('s');
        fill.style.width = `${l.lider > 0 ? Math.max(6, Math.round((l.puntos / l.lider) * 100)) : 0}%`;
        const gap = (l.lider ?? 0) - l.puntos;
        const state = l.puntos <= 0 && gap <= 0 ? tr('perfil.liga.estrenarse') : gap <= 0 ? (l.puesto === 1 ? tr('perfil.liga.lider') : tr('perfil.liga.empateArriba')) : tr('perfil.liga.aDelLider', { n: gap });
        card.append(el('div', 'lg-prog', '', fill, el('b', '', '', el('strong', '', String(l.puntos)), tr('perfil.liga.pts')), el('small', '', state)));
      }
      card.style.setProperty('--h', hue(l.codigo));
      card.addEventListener('click', () => {
        sfx.select();
        this.run(() => this.api.verLiga(l.codigo), (d) => {
          this.detalle = d;
          this.render();
        });
      });
      grid.append(card);
    }
    // huecos libres, como los de los cofres
    for (let i = ligas.length; i < MAX_LIGAS; i++) {
      grid.append(el('div', 'lg-free', '', el('i', 'lg-crest'), el('span', '', tr('perfil.liga.hueco'))));
    }
    const step = (n, text) => el('div', 'lg-how', '', el('b', '', n), el('span', '', text));
    const foot = ligas.length >= MAX_LIGAS
      ? el('small', 'lg-full', tr('perfil.liga.llenas'))
      : !ligas.length
        ? el('div', 'lg-hows', '', step('1', tr('perfil.liga.paso1')), step('2', tr('perfil.liga.paso2')), step('3', tr('perfil.liga.paso3')))
        : null;
    // crear / unirse: fijos abajo a la derecha, en la línea de VOLVER
    const cta = (cls, icon, text, fn) => {
      const b = el('button', `lg-cta ${cls}`, '', el('i', '', icon), el('span', '', text));
      b.addEventListener('click', () => { sfx.select(); fn(); });
      return b;
    };
    const btns = ligas.length < MAX_LIGAS
      ? el('div', 'lg-btns', '', cta('lg-cta-new', '＋', tr('perfil.liga.crear'), create), cta('lg-cta-key', '🔑', tr('perfil.liga.tengoCodigo'), join))
      : null;
    return el('div', 'lg-main', '',
      el('div', 'lg-title', '', el('h3', '', tr('perfil.liga.mias')), el('em', '', `${ligas.length}/${MAX_LIGAS}`)),
      grid,
      ...[foot, btns].filter(Boolean));
  }

  /** Lado izquierdo de una liga: escudo con código, tus números y la temporada con sus ganadores. */
  sideDetail() {
    const d = this.detalle;
    const name = (alias) => d.filas.find((f) => f.alias === alias)?.nombre ?? '?';
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(d.codigo);
        toast(tr('perfil.liga.copiado'));
      } catch {
        toast(tr('perfil.liga.copiaMano'));
      }
    };
    // cabecera: escudo, nombre, miembros, campeón anterior y el código para copiar
    const crest = el('i', 'lg-crest big', [...d.nombre][0].toUpperCase());
    const code = el('button', 'lg-code', '', el('small', '', '🔑'), el('b', '', d.codigo), el('i', '', '📋'));
    code.setAttribute('aria-label', tr('perfil.liga.copiar', { codigo: d.codigo }));
    code.addEventListener('click', () => { sfx.select(); copy(); });
    const champ = d.campeonAnterior.length ? ` · 🏆 ${d.campeonAnterior.join(', ')}` : '';
    const info = el('small', '', `👥 ${d.miembros}${d.soyCreador ? tr('perfil.liga.tuya') : ''}${champ}`);
    if (champ) info.title = tr('perfil.liga.campeonAnterior', { nombres: lista(d.campeonAnterior) });
    const banner = el('div', 'lg-banner', '', crest, el('div', 'lg-banner-txt', '', el('h3', '', d.nombre), info, code));
    // tus números en esta liga
    const pos = d.filas.findIndex((f) => f.yo);
    const me = d.filas[pos];
    const stat = (cls, value, label) => el('div', `lg-stat ${cls}`, '', el('b', '', value), el('small', '', label));
    const stats = el('div', 'lg-stats', '',
      stat(`st-pos p${Math.min(pos + 1, 4)}`, me ? String(pos + 1) : '–', tr('perfil.liga.tuPuesto')),
      stat('st-pts', String(me?.puntos ?? 0), tr('perfil.liga.puntos')),
      stat('st-wk', `+${me?.semana ?? 0}`, tr('perfil.liga.estaSemana')));
    // temporada: 4 semanas, cada una con su ganador
    const left = Math.max(0, Math.ceil((d.temporada.fin - Date.now()) / 86400_000));
    const weeks = el('div', 'lg-weeks');
    for (let i = 0; i < 4; i++) {
      const j = d.jornadas.find((x) => x.semana === i);
      const state = i < (d.temporada.desde ?? 0) ? 'off' : i < d.temporada.semana ? 'done' : i === d.temporada.semana ? 'now' : '';
      const week = el('div', `lg-week ${state}`, '', el('small', '', i === d.temporada.semana ? tr('perfil.liga.ahora') : tr('perfil.liga.semana', { n: i + 1 })));
      if (j) {
        const who = j.alias.map(name);
        const av = avatar(who[0], 'xs');
        av.title = lista(who);
        week.append(av);
        if (who.length > 1) week.append(el('em', '', `+${who.length - 1}`));
      } else week.append(el('i', 'lg-week-dot', i === d.temporada.semana ? '⚔️' : i > d.temporada.semana ? '🔒' : '–'));
      weeks.append(week);
    }
    const season = el('div', 'lg-season', '',
      el('div', 'lg-line', '', el('b', '', tr('perfil.temporada.n', { n: d.temporada.n + 1 })), el('em', left <= 3 ? 'warn' : '', `⏳ ${tr('perfil.temporada.dias', { n: left })}`)),
      weeks);
    const side = el('div', 'lg-side lg-detail', '', banner, stats, season);
    side.style.setProperty('--h', hue(d.codigo));
    // acciones: fijas abajo a la derecha, en la línea de VOLVER (que vuelve a la lista de ligas)
    const refresh = (liga) => {
      this.detalle = liga;
      this.render();
    };
    const cta = (cls, icon, text, fn) => {
      const b = el('button', `lg-cta ${cls}`, '', el('i', '', icon), el('span', '', text));
      b.addEventListener('click', () => { sfx.select(); fn(); });
      return b;
    };
    const btns = el('div', 'lg-btns', '');
    if (d.soyCreador) {
      btns.append(cta('lg-cta-ren', '✏️', tr('perfil.liga.renombrar'), () => this.rename(d, refresh)), cta('lg-cta-key', '🔄', tr('perfil.liga.codigoNuevo'), () => this.newCode(d, refresh)));
    }
    btns.append(cta('lg-cta-out', '🚪', tr('comun.salir'), () => this.leave(d)));
    side.append(btns);
    return side;
  }

  /** VOLVER: primero cierra la clasificación completa, luego sale de la liga a la lista. Devuelve true si ha hecho algo. */
  back() {
    if (this.drawer) {
      sfx.select();
      this.closeRanking();
      return true;
    }
    if (!this.detalle) return false;
    this.run(() => this.api.ligas(), (ligas) => {
      this.ligas = ligas;
      this.detalle = null;
      this.render();
    });
    return true;
  }

  /** Una liga: podio y botón para abrir la clasificación completa. */
  cardDetail() {
    const d = this.detalle;
    const pod = el('div', 'lg-podium');
    // orden visual 2.º · 1.º · 3.º
    for (const i of [1, 0, 2]) {
      const f = d.filas[i];
      if (!f) {
        pod.append(el('div', `lg-step s${i + 1} empty`, '', el('div', 'lg-block', '', el('u', '', String(i + 1)))));
        continue;
      }
      const av = avatar(f.nombre, i === 0 ? 'big gold' : 'med');
      const who = el('div', 'lg-who', '', i === 0 ? el('span', 'lg-crown', '👑') : '', el('div', 'lg-av-wrap', '', av, f.yo ? el('small', 'lg-you', tr('partida.tu')) : ''), el('b', '', f.nombre));
      pod.append(el('div', `lg-step s${i + 1}${f.yo ? ' me' : ''}`, '', who,
        el('div', 'lg-block', '', el('span', 'lg-medal', MEDAL[i]), el('em', '', '', el('strong', '', String(f.puntos)), tr('perfil.liga.ptsMin')))));
    }
    const all = el('button', 'lg-all', '', el('i', '', '📊'), el('span', '', tr('perfil.liga.clasifCompleta')), el('em', '', String(d.filas.length)));
    all.addEventListener('click', () => { sfx.select(); this.openRanking(); });
    const parts = [el('div', 'lg-title', '', el('h3', '', tr('perfil.liga.podio')), el('em', '', tr('perfil.liga.semanaDe', { n: d.temporada.semana + 1, total: 4 }))), pod];
    parts.push(all); // siempre: es la lista de participantes, aunque aún sean pocos
    return el('div', 'lg-main lg-board', '', ...parts);
  }

  /** Clasificación entera en un panel que entra por la derecha. */
  openRanking() {
    this.closeRanking();
    const d = this.detalle;
    if (!d) return;
    this.drawer = true;
    const top = d.filas[0]?.puntos || 1;
    const list = el('ol', 'lg-rank');
    d.filas.forEach((f, i) => {
      const bar = el('s', '');
      bar.style.width = `${Math.max(4, Math.round((f.puntos / top) * 100))}%`;
      const row = el('li', `${f.yo ? 'me ' : ''}r${Math.min(i + 1, 4)}`, '',
        el('i', 'lg-rk', i < 3 ? MEDAL[i] : String(i + 1)),
        avatar(f.nombre, 'sm'),
        el('span', '', '',
          el('b', '', '', f.nombre, f.yo ? el('small', 'lg-you', tr('partida.tu')) : ''),
          el('small', '', tr('perfil.liga.filaTrofeos', { trofeos: f.trofeos, semana: f.semana })),
          el('div', 'lg-bar', '', bar)),
        el('em', '', '', el('strong', '', String(f.puntos)), tr('perfil.liga.ptsMin')));
      if (d.soyCreador && !f.yo) {
        const x = this.button('✕', () => this.kick(f), 'cu-x');
        x.setAttribute('aria-label', `Expulsar a ${f.nombre}`);
        row.append(x);
      }
      list.append(row);
    });
    const close = el('button', 'lg-drawer-x', '✕');
    close.setAttribute('aria-label', tr('comun.cerrarAria'));
    close.addEventListener('click', () => { sfx.select(); this.closeRanking(); });
    const panel = el('div', 'lg-drawer-panel', '',
      el('div', 'lg-drawer-head', '', el('h3', '', tr('perfil.liga.clasif')), el('em', '', tr('perfil.liga.jugadores', { n: d.filas.length })), close),
      list);
    panel.style.setProperty('--h', hue(d.codigo));
    const drawer = el('div', 'lg-drawer', '', panel);
    drawer.addEventListener('click', (e) => e.target === drawer && this.closeRanking());
    this.body.parentElement.append(drawer);
    // si estás fuera de la vista, baja hasta tu fila
    requestAnimationFrame(() => list.querySelector('.me')?.scrollIntoView({ block: 'nearest' }));
  }

  closeRanking() {
    this.drawer = false;
    this.body.parentElement?.querySelectorAll('.lg-drawer').forEach((x) => x.remove());
  }

  leave(d) {
    ask({
      title: tr('perfil.liga.salirTitulo'),
      html: `<p>${tr(d.miembros === 1 ? 'perfil.liga.salirUltimo' : 'perfil.liga.salirTxt', { nombre: d.nombre })}</p>`,
      buttons: [{ label: tr('comun.salir'), cls: 'btn-big', fn: () => this.run(async () => {
        await this.api.salirLiga(d.codigo);
        return this.api.ligas();
      }, (ligas) => {
        this.ligas = ligas;
        this.detalle = null;
        this.render();
      }) }],
      close: tr('comun.no'),
    });
  }

  kick(f) {
    const d = this.detalle;
    ask({
      title: tr('perfil.liga.expulsarTitulo'),
      html: `<p>${tr('perfil.liga.expulsarTxt', { nombre: f.nombre })}</p>`,
      buttons: [{ label: tr('perfil.liga.expulsar'), cls: 'btn-big', fn: () => this.run(async () => {
        await this.api.expulsar(d.codigo, f.alias);
        return this.api.verLiga(d.codigo);
      }, (liga) => {
        this.detalle = liga;
        this.render();
      }) }],
      close: tr('comun.no'),
    });
  }

  rename(d, refresh) {
    const modal = ask({
      title: tr('perfil.liga.nombrePh'),
      cls: 'modal-name',
      html: `<input class="aj-input" maxlength="14" autocomplete="off" spellcheck="false" enterkeyhint="done" aria-label="${tr('perfil.liga.nombre')}"><p>${tr('perfil.error.nombreFormato')}</p>`,
      buttons: [{ label: tr('perfil.guardar'), cls: 'btn-big', keep: true, fn: () => save() }],
      close: tr('comun.cancelar'),
    });
    const input = modal.querySelector('input');
    input.value = d.nombre;
    const save = () =>
      this.run(async () => {
        await this.api.renombrarLiga(d.codigo, input.value.trim());
        return this.api.verLiga(d.codigo);
      }, (liga) => {
        closeModal();
        refresh(liga);
      });
    input.addEventListener('keydown', (e) => e.key === 'Enter' && save());
    input.focus();
  }

  newCode(d, refresh) {
    ask({
      title: tr('perfil.liga.codigoNuevoTitulo'),
      html: `<p>${tr('perfil.liga.codigoNuevoTxt')}</p>`,
      buttons: [{ label: tr('perfil.cambiar'), cls: 'btn-big', fn: () => this.run(async () => {
        const { codigo } = await this.api.nuevoCodigoLiga(d.codigo);
        return this.api.verLiga(codigo);
      }, refresh) }],
      close: tr('comun.no'),
    });
  }
}
