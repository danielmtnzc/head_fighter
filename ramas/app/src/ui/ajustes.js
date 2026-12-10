// Tarjeta de jugador de AJUSTES: perfil, nombre de usuario, acceso con Google o Apple y borrado. Comparte con
// LIGAS Y PERFIL (perfil.js) los avisos de error y el cambio a una cuenta que ya existía.
import * as cuenta from '../cuenta.js';
import * as progreso from '../progreso.js';
import { drawHead } from '../characters/heads.js';
import { ProfileScreen, el, avatar, hue, MARCA, LOGO } from './perfil.js';
import { ask, close as closeModal, toast } from './modal.js';
import { CAMBIOS_GRATIS } from '../nombreUsuario.js';
import { tr } from '../i18n/index.js';

/** Tras cambiar de cuenta o cerrar sesión se recarga la página y se vuelve a Ajustes (main.js). */
function volverAjustes(como) {
  sessionStorage.setItem('hf-abrir', como);
  location.reload();
}

/** da•••@gmail.com: el principio del nombre y el dominio. Solo letras seguras para el HTML. */
function tapar(mail) {
  const [user, domain = ''] = mail.split('@');
  return `${user.slice(0, 2)}•••@${domain}`.replace(/[<>&"']/g, '');
}

export class SettingsCard extends ProfileScreen {
  /**
   * @param hero    () → personaje que sale en el retrato
   */
  constructor({ hero }) {
    super(document.querySelector('#screen-settings .aj-player'));
    this.hero = hero;
    this.me = null;
    this.offline = false;
  }

  async open() {
    this.me = null;
    await this.load();
  }

  /** Primero lo guardado en el dispositivo; con perfil, después lo del servidor. */
  async load() {
    const turn = ++this.turn;
    this.offline = false;
    this.render();
    if (!cuenta.disponible || !cuenta.tienePerfil()) return;
    try {
      await cuenta.preparar();
      const me = await cuenta.yo();
      if (turn !== this.turn) return;
      this.me = me;
      if (me && !cuenta.copiaActiva()) await cuenta.revisarCopia(); // por si quedó a medias
    } catch {
      if (turn !== this.turn) return;
      this.offline = true;
    }
    this.render();
    // la cuenta ya tenía otro progreso: se elige aquí, como en LIGAS Y PERFIL (en blanco se recupera sin preguntar)
    if (this.me && !cuenta.copiaActiva()) this.askProgress();
    else if (this.me && this.bienvenida) this.askName(); // recién entrado en una cuenta nueva (main.js)
    this.bienvenida = false;
  }

  portrait() {
    const canvas = el('canvas', 'aj-face');
    canvas.width = canvas.height = 200;
    const ctx = canvas.getContext('2d');
    ctx.translate(100, 112);
    drawHead(ctx, this.hero(), 66, 'idle', 0, 1);
    return canvas;
  }

  render() {
    const profile = cuenta.disponible && cuenta.tienePerfil();
    const name = profile ? this.me?.nombre || cuenta.miNombre() || '…' : tr('cuenta.invitado');
    const stage = el('div', 'aj-stage', '', this.portrait());
    stage.style.setProperty('--c', this.hero().color);
    if (this.me) stage.append(el('span', 'aj-cups', `🏆 ${this.me.trofeos}`));
    // la placa del nombre es el botón de cambiarlo
    const plate = this.me ? this.button('', () => this.editName(), 'aj-plate') : el('div', 'aj-plate');
    plate.append(el('span', 'aj-name', name));
    if (this.me) {
      plate.append(el('i', 'aj-pen', '✎'));
      plate.setAttribute('aria-label', tr('cuenta.cambiarNombre', { nombre: name }));
    }
    const parts = [stage, plate];
    if (!cuenta.disponible) {
      parts.push(el('p', '', tr('cuenta.sinPerfiles')));
    } else if (!profile) {
      parts.push(this.button(tr('perfil.intro.entrar'), () => this.openLogin(), 'btn-big'));
    } else if (this.offline) {
      parts.push(el('p', '', tr('cuenta.sinConexion')));
    } else if (this.me) {
      const row = el('div', 'aj-row');
      const linked = cuenta.proveedor();
      if (linked) {
        // cuenta actual: abre la ventana de cuenta (cambiar, cerrar sesión)
        const mail = cuenta.correo();
        const acc = this.button('', () => this.openAccount(), 'aj-acc');
        const logo = el('i', `aj-logo sso-${linked}`);
        logo.innerHTML = LOGO[linked];
        acc.append(logo,
          el('span', 'aj-acc-txt', '', el('small', '', tr('cuenta.actual')), el('b', '', mail ? tapar(mail) : MARCA[linked])),
          el('i', 'aj-chev', '›'));
        acc.setAttribute('aria-label', tr('cuenta.actualAria', { marca: MARCA[linked] }));
        row.append(acc);
      } else if (cuenta.PROVEEDORES.length) {
        const save = this.button('', () => this.openLogin(false), 'aj-save');
        save.append(el('small', '', tr('cuenta.asegurar')), el('b', '', tr('cuenta.miCuenta')));
        row.append(save);
      }
      parts.push(row);
    }
    this.body.replaceChildren(...parts);
    document.getElementById('btn-delete').classList.toggle('hidden', !profile);
  }

  /**
   * Ventana de cuenta: quién eres, con qué cuenta y el correo (tapado; al tocarlo se ve). Al abrirse sube el
   * progreso (`guardarAntesDeSalir`), así el toque en «Cambiar de cuenta» abre el selector sin esperas.
   */
  openAccount() {
    const linked = cuenta.proveedor();
    const mail = cuenta.correo();
    const me = this.me;
    // sin botones de `ask`: la ventana tiene su propio diseño (cerrar con ✕ o tocando fuera)
    const modal = ask({ title: tr('cuenta.tuCuenta'), cls: 'modal-account', close: null });
    const card = modal.querySelector('.modal-card');
    card.style.setProperty('--h', hue(me.nombre));
    const x = this.button('✕', () => closeModal(), 'ac-x');
    x.setAttribute('aria-label', tr('comun.cerrarAria'));
    card.prepend(x);

    // ficha: todo lo del servidor entra como texto
    const av = avatar(me.nombre, 'ac-av');
    const badge = el('span', `ac-badge sso-${linked}`);
    badge.innerHTML = LOGO[linked];
    av.append(badge);
    const mailBtn = el('button', 'ac-mail', '', el('span', '', mail ? tapar(mail) : tr('cuenta.conectada', { marca: MARCA[linked] })));
    if (mail) {
      const eye = el('i', '', '👁');
      mailBtn.append(eye);
      mailBtn.setAttribute('aria-label', tr('cuenta.verCorreo'));
      let shown = false;
      mailBtn.addEventListener('click', () => {
        shown = !shown;
        mailBtn.firstChild.textContent = shown ? mail : tapar(mail);
        mailBtn.classList.toggle('on', shown);
      });
    } else mailBtn.disabled = true;
    const stat = (icon, value, label) => el('div', 'ac-stat', '', el('i', '', icon), el('b', '', String(value)), el('small', '', label));
    const hero = el('div', 'ac-hero', '',
      el('div', 'ac-rays'),
      av,
      el('b', 'ac-name', me.nombre),
      mailBtn,
      el('div', 'ac-stats', '',
        stat('🏆', me.trofeos, tr('perfil.intro.chipTrofeos')),
        stat('⭐', me.trofeosMax ?? me.trofeos, tr('cuenta.record')),
        stat('🎖️', progreso.get().nivel, tr('cuenta.nivel'))));

    // acciones
    // la misma ventana de acceso que sin cuenta: Google, Apple o correo
    const switchBtn = this.button('', () => this.chooseLogin(true, { acceder: (p, datos) => this.switchAccount(p, datos) }), 'ac-switch');
    switchBtn.append(el('i', '', '⇄'), el('span', '', tr('perfil.login.cambio')));
    const out = this.button('', () => {
      closeModal();
      this.logout();
    }, 'ac-out');
    out.append(el('i', '', '🚪'), el('span', '', tr('cuenta.cerrarSesion')));
    const side = el('div', 'ac-side', '',
      el('p', 'ac-status', '', el('i'), el('span', '', tr('cuenta.guardando'))),
      el('div', 'ac-block', '',
        el('small', 'ac-label', tr('cuenta.otra')),
        switchBtn,
        el('p', 'ac-hint', tr('cuenta.otraTxt'))),
      el('div', 'ac-safe', '', el('i', '', '🔒'), el('p', '', tr('cuenta.seQueda'))),
      out);
    modal.querySelector('.modal-body').append(hero, side);
    this.saveBeforeSwitch(modal);
  }

  /** Sube el progreso y, cuando el servidor lo tiene, activa «Cambiar de cuenta». */
  saveBeforeSwitch(modal) {
    const switchBtn = modal.querySelector('.ac-switch');
    const status = modal.querySelector('.ac-status');
    const text = status.lastChild;
    switchBtn.disabled = true;
    status.className = 'ac-status';
    text.textContent = tr('cuenta.guardando');
    cuenta.guardarAntesDeSalir().then(() => {
      text.textContent = tr('cuenta.guardado');
      status.classList.add('ok');
      switchBtn.disabled = false;
    }, (e) => {
      text.textContent = this.text(e);
      status.classList.add('bad');
    });
  }

  /** Desde el toque: en la web el selector de cuentas es una ventana que se bloquea si antes hay esperas. */
  switchAccount(proveedor, datos) {
    this.run(async () => {
      try {
        return await cuenta.cambiar(proveedor, datos);
      } catch (e) {
        // el progreso cambió entretanto: se vuelve a guardar para poder reintentar
        if (e.code === 'sin-guardar') cuenta.guardarAntesDeSalir().catch(() => {});
        this.afterFailedSwitch(e);
        throw e;
      }
    }, (me) => {
      closeModal();
      if (!me) return toast(tr('cuenta.yaEstas'));
      volverAjustes(me.nombreGratis === CAMBIOS_GRATIS ? 'bienvenida' : 'ajustes');
    });
  }

  /** Falló tras salir de la cuenta: ya es invitado y la pantalla era de la cuenta de antes. */
  afterFailedSwitch(e) {
    if (!e.trasEntrar) return;
    closeModal();
    this.me = null;
    setTimeout(() => this.load());
  }

  /**
   * Cabecera de las ventanas de confirmar: avatar del jugador con un emblema (🚪, 🗑) y quién es.
   * Todo lo del servidor entra como texto.
   */
  confirmHead(icon) {
    const name = this.me?.nombre || cuenta.miNombre() || '?';
    const linked = cuenta.proveedor();
    const mail = cuenta.correo();
    const av = avatar(name, 'cf-av');
    av.append(el('span', 'cf-badge', icon));
    const who = el('div', 'cf-who', '', el('b', 'cf-name', name));
    if (linked) {
      const logo = el('i', `cf-logo sso-${linked}`);
      logo.innerHTML = LOGO[linked];
      who.append(el('span', 'cf-mail', '', logo, el('span', '', mail ? tapar(mail) : MARCA[linked])));
    } else who.append(el('span', 'cf-mail', '', el('span', '', tr('cuenta.sinCorreo'))));
    return el('div', 'cf-head', '', av, who);
  }

  logout() {
    const trofeos = this.me ? tr('cuenta.tusTrofeosN', { n: this.me.trofeos }) : tr('cuenta.tusTrofeos');
    const modal = ask({
      title: tr('cuenta.cerrarTitulo'),
      cls: 'modal-confirm cf-out',
      buttons: [
        { label: tr('cuenta.quedarme'), cls: 'btn-small cf-no' },
        { label: tr('cuenta.salirBtn'), cls: 'btn-big cf-yes', fn: () => this.run(() => cuenta.salir(), () => volverAjustes('ajustes')) },
      ],
      close: null,
    });
    const item = (icon, text) => el('li', '', '', el('i', '', icon), el('span', '', text));
    modal.querySelector('.modal-body').append(
      this.confirmHead('🚪'),
      el('small', 'cf-label', tr('cuenta.seQuedaLabel')),
      el('ul', 'cf-list', '',
        item('✓', tr('cuenta.progresoMonedas')),
        item('✓', trofeos),
        item('✓', tr('cuenta.tusLigas')),
        item('✓', tr('cuenta.tuNombre'))),
      el('p', 'cf-note', '', el('i', '', '📱'), el('span', '', tr('cuenta.comoInvitado'))),
    );
  }

  remove() {
    const trofeos = this.me ? tr('cuenta.tusTrofeosN', { n: this.me.trofeos }) : tr('cuenta.tusTrofeos');
    const modal = ask({
      title: tr('cuenta.borrarTitulo'),
      cls: 'modal-confirm cf-danger',
      buttons: [
        { label: tr('comun.cancelar'), cls: 'btn-small cf-no' },
        { label: tr('cuenta.borrarBtn'), cls: 'btn-big cf-yes', fn: () => this.run(() => cuenta.borrar(), () => {
          toast(tr('cuenta.borrada'));
          return this.open();
        }) },
      ],
      close: null,
    });
    const item = (text) => el('li', '', '', el('i', '', '✕'), el('span', '', text));
    // el botón se activa al marcar que se entiende: así no se borra con un toque sin querer
    const check = el('input');
    check.type = 'checkbox';
    const yes = modal.querySelector('.cf-yes');
    yes.disabled = true;
    check.addEventListener('change', () => {
      yes.disabled = !check.checked;
    });
    modal.querySelector('.modal-body').append(
      this.confirmHead('🗑'),
      el('small', 'cf-label', tr('cuenta.seBorra')),
      el('ul', 'cf-list', '',
        item(tr('cuenta.perfilNombre')),
        item(trofeos),
        item(tr('cuenta.tusLigas')),
        item(tr('cuenta.progresoNube'))),
      el('p', 'cf-note', '', el('i', '', '📱'), el('span', '', tr('cuenta.progresoMovil'))),
      el('label', 'cf-check', '', check, el('i', 'cf-box'), el('span', '', tr('cuenta.entiendo'))),
    );
  }

  editName() {
    const me = this.me;
    if (!me) return;
    this.askName(true); // la misma ventana que al crear la cuenta; si no se puede, lo dice ahí
  }
}
