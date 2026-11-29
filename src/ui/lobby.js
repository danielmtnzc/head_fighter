// Pantalla online: menú (crear o unirse) y espera en la sala. Solo DOM.
import { parseCode } from '../net/signaling.js';

/** Código dentro de un texto pegado: el código solo, el enlace o el mensaje entero. */
function codeIn(text) {
  const found = /sala=([a-z]{4})\b/i.exec(text) || /código de sala:\s*([a-z]{4})\b/i.exec(text);
  return parseCode(found ? found[1] : text);
}

export class Lobby {
  /** @param onJoin (código) → unirse a esa sala */
  constructor(onJoin) {
    this.root = document.getElementById('screen-online');
    this.menuEl = this.root.querySelector('.on-menu');
    this.roomEl = this.root.querySelector('.on-room');
    this.codeEl = this.root.querySelector('.on-code');
    this.statusEl = this.root.querySelector('.on-status');
    this.input = this.root.querySelector('#room-input');
    this.code = '';
    this.root.querySelector('#btn-share').addEventListener('click', () => this.share());
    this.root.querySelector('#btn-copy').addEventListener('click', () => this.copy(this.code, 'Código copiado'));
    const paste = this.root.querySelector('#btn-paste');
    // leer el portapapeles solo se puede en webs seguras (https o localhost)
    paste.classList.toggle('hidden', !navigator.clipboard?.readText);
    paste.addEventListener('click', () => this.paste());
    this.root.querySelector('#form-join').addEventListener('submit', (e) => {
      e.preventDefault();
      const code = parseCode(this.input.value);
      this.input.blur();
      if (code) onJoin(code);
      else this.status('El código son 4 letras');
    });
  }

  /** Menú limpio: cada vez que se vuelve es para otra partida, así que no queda ningún código. */
  menu(message = '') {
    this.code = '';
    this.input.value = '';
    this.menuEl.classList.remove('hidden');
    this.roomEl.classList.add('hidden');
    this.status(message);
  }

  waiting() {
    this.menuEl.classList.add('hidden');
    this.roomEl.classList.add('hidden');
    this.input.value = '';
    this.status('');
  }

  room(code) {
    this.code = code;
    // una casilla por letra
    this.codeEl.replaceChildren(...[...code].map((letter) => {
      const box = document.createElement('span');
      box.textContent = letter;
      return box;
    }));
    this.codeEl.setAttribute('aria-label', `Código de sala ${[...code].join(' ')}`);
    this.roomEl.classList.remove('hidden');
  }

  /** Envía el código y el enlace por la app que se elija; si no se puede, los copia. */
  async share() {
    const url = `${location.origin}${location.pathname}?sala=${this.code}`;
    const text = `¡Pelea conmigo en Head Fighter! Código de sala: ${this.code}`;
    if (!navigator.share) return this.copy(`${text}\n${url}`, 'Mensaje copiado: pégalo en un chat');
    try {
      await navigator.share({ title: 'Head Fighter', text, url });
    } catch (e) {
      if (e.name !== 'AbortError') await this.copy(`${text}\n${url}`, 'Mensaje copiado: pégalo en un chat');
    }
  }

  async copy(text, done) {
    try {
      await navigator.clipboard.writeText(text);
      this.status(done);
    } catch {
      this.status(`No se puede copiar. Código: ${this.code}`);
    }
  }

  async paste() {
    let code = null;
    try {
      code = codeIn(await navigator.clipboard.readText());
    } catch {
      return this.status('No se puede pegar: escribe el código');
    }
    if (!code) return this.status('No hay ningún código copiado');
    this.input.value = code;
    this.status('Pulsa UNIRSE para entrar en la sala');
  }

  status(text) {
    this.statusEl.textContent = text;
  }

  prefill(code) {
    this.input.value = code;
    this.status('Pulsa UNIRSE para entrar en la sala');
  }
}
