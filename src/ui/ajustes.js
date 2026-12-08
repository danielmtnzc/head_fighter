// Tarjeta de jugador de AJUSTES: perfil, nombre de usuario y acceso con Google o Apple. Comparte con
// CUENTA Y AMIGOS (perfil.js) los avisos de error y el cambio a una cuenta que ya existía.
import * as cuenta from '../cuenta.js';
import * as progreso from '../progreso.js';
import { drawHead } from '../characters/heads.js';
import { revisar, MAX } from '../nombreUsuario.js';
import { ProfileScreen, el, MARCA } from './perfil.js';
import { ask, close, toast } from './modal.js';

const fecha = (ms) => new Date(ms).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });

export class SettingsCard extends ProfileScreen {
  /**
   * @param hero    () → personaje que sale en el retrato
   * @param signIn  abre CUENTA Y AMIGOS, donde se entra en una cuenta que ya existe
   */
  constructor({ hero, signIn }) {
    super(document.querySelector('#screen-settings .aj-player'));
    this.hero = hero;
    this.signIn = signIn;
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
    } catch {
      if (turn !== this.turn) return;
      this.offline = true;
    }
    this.render();
  }

  portrait() {
    const canvas = el('canvas', 'aj-face');
    canvas.width = canvas.height = 200;
    const ctx = canvas.getContext('2d');
    ctx.translate(100, 112);
    drawHead(ctx, this.hero(), 66, 'idle', 0, 1);
    return canvas;
  }

  async copyCode() {
    try {
      await navigator.clipboard.writeText(this.me.codigo);
      toast('Código copiado');
    } catch {
      toast('Cópialo a mano');
    }
  }

  render() {
    const profile = cuenta.disponible && cuenta.tienePerfil();
    const name = profile ? this.me?.nombre || cuenta.miNombre() || '…' : 'INVITADO';
    const stage = el('div', 'aj-stage', '', this.portrait());
    stage.style.setProperty('--c', this.hero().color);
    if (this.me) stage.append(el('span', 'aj-cups', `🏆 ${this.me.trofeos}`));
    // la placa del nombre es el botón de cambiarlo
    const plate = this.me ? this.button('', () => this.editName(), 'aj-plate') : el('div', 'aj-plate');
    plate.append(el('span', 'aj-name', name));
    if (this.me) {
      plate.append(el('i', 'aj-pen', '✎'));
      plate.setAttribute('aria-label', `${name}. Cambiar nombre`);
    }
    const parts = [stage, plate];
    if (!cuenta.disponible) {
      parts.push(el('p', '', 'Los perfiles no están disponibles en esta versión.'));
    } else if (!profile) {
      parts.push(el('p', '', 'Elige tu nombre y haz amigos. Es una cuenta anónima en Google (Firebase), sin correo; puedes borrarla.'));
      parts.push(this.button('CREAR PERFIL', () => this.run(() => cuenta.crear(), async () => {
        await this.load();
        this.editName();
      }), 'btn-big'));
      if (cuenta.PROVEEDORES.length) parts.push(this.button('YA TENGO CUENTA', () => this.signIn(), 'aj-text'));
    } else if (this.offline) {
      parts.push(el('p', '', 'Sin conexión: no se puede cambiar nada ahora.'));
    } else if (this.me) {
      const code = this.button('', () => this.copyCode(), 'aj-code');
      code.append(el('small', '', 'TU CÓDIGO'), el('b', '', this.me.codigo));
      const row = el('div', 'aj-row', '', code);
      const linked = cuenta.proveedor();
      if (linked) row.append(el('div', 'aj-linked', '', el('small', '', 'GUARDADA CON'), el('b', '', `✓ ${MARCA[linked]}`)));
      else {
        for (const p of cuenta.PROVEEDORES) {
          const save = this.button('', () => this.run(() => cuenta.acceder(p), () => this.load()), 'aj-save');
          save.append(el('small', '', 'GUARDAR CON'), el('b', '', MARCA[p]));
          row.append(save);
        }
      }
      parts.push(row);
    }
    this.body.replaceChildren(...parts);
  }

  editName() {
    const me = this.me;
    if (!me) return;
    if (me.nombreLibre > Date.now()) return toast(`Podrás cambiarlo el ${fecha(me.nombreLibre)}`);
    const rule = me.nombreGratis > 1
      ? 'Podrás corregirlo una vez más; después, un cambio cada 30 días.'
      : me.nombreGratis === 1
        ? 'Es tu última corrección libre: después, un cambio cada 30 días.'
        : 'Si lo cambias, no podrás volver a hacerlo en 30 días.';
    const modal = ask({
      title: 'TU NOMBRE',
      cls: 'modal-name',
      html: `<input class="aj-input" maxlength="${MAX}" autocomplete="off" spellcheck="false" enterkeyhint="done" aria-label="Nombre de usuario"><p>Letras y números. ${rule}</p>`,
      buttons: [{ label: 'GUARDAR', cls: 'btn-big', keep: true, fn: () => save() }],
      close: 'CANCELAR',
    });
    const input = modal.querySelector('input');
    input.value = me.nombre.length <= MAX ? me.nombre : '';
    const save = () => {
      const { nombre, error } = revisar(input.value);
      if (error) return toast(this.text({ code: error === 'formato' ? 'nombre-formato' : error }), 'bad');
      this.run(() => cuenta.cambiarNombre(nombre), (updated) => {
        this.me = updated;
        close();
        this.render();
        toast('Nombre guardado', 'gold');
      });
    };
    input.addEventListener('keydown', (e) => e.key === 'Enter' && save());
    input.focus();
  }
}
