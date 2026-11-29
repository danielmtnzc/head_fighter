// Pantalla online: menú (buscar, crear o unirse), búsqueda de rival y espera en la sala. Solo DOM.
import { parseCode } from '../net/signaling.js';
import { drawHead } from '../characters/heads.js';

const SPIN_MS = 130; // lo que dura cada cabeza en la ruleta del rival

function paint(canvas, cfg, expr, facing) {
  const c = canvas.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, 300, 300);
  c.translate(150, 165);
  c.scale(facing, 1);
  drawHead(c, cfg, 100, expr, 0, 1);
}

/** Código dentro de un texto pegado: el código solo, el enlace o el mensaje entero. */
function codeIn(text) {
  const found = /sala=([a-z]{4})\b/i.exec(text) || /código de sala:\s*([a-z]{4})\b/i.exec(text);
  return parseCode(found ? found[1] : text);
}

export class Lobby {
  /**
   * @param onJoin (código) → unirse a esa sala
   * @param roster personajes que pasan por la ruleta del rival
   * @param myPick () → índice del luchador que tiene marcado el jugador
   */
  constructor(onJoin, roster, myPick) {
    this.roster = roster;
    this.myPick = myPick;
    this.root = document.getElementById('screen-online');
    this.menuEl = this.root.querySelector('.on-menu');
    this.roomEl = this.root.querySelector('.on-room');
    this.codeEl = this.root.querySelector('.on-code');
    this.statusEl = this.root.querySelector('.on-status');
    this.input = this.root.querySelector('#room-input');
    this.searchEl = this.root.querySelector('.on-search');
    this.backEl = this.root.querySelector('#btn-online-back');
    this.clock = null;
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
    this.waiting();
    this.code = '';
    this.menuEl.classList.remove('hidden');
    this.status(message);
  }

  /** Nada que elegir mientras se conecta. */
  waiting() {
    clearInterval(this.clock);
    this.root.classList.remove('searching');
    this.menuEl.classList.add('hidden');
    this.roomEl.classList.add('hidden');
    this.searchEl.classList.add('hidden');
    this.backEl.textContent = '◀ VOLVER';
    this.input.value = '';
    this.status('');
  }

  /** Buscando rival: el tiempo que lleva y la ruleta de cabezas. */
  searching() {
    this.duel('BUSCANDO RIVAL');
    const start = Date.now();
    const time = this.searchEl.querySelector('.on-time');
    const rival = this.searchEl.querySelector('.rival canvas');
    let i = Math.floor(Math.random() * this.roster.length);
    const tick = () => {
      const s = Math.floor((Date.now() - start) / 1000);
      time.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      i = (i + 1) % this.roster.length;
      paint(rival, this.roster[i], 'idle', -1);
      this.paintMe(); // por si su foto aún no había cargado
    };
    tick();
    this.clock = setInterval(tick, SPIN_MS);
  }

  /** La ruleta se para: ya hay rival, aunque aún no se sabe a quién elegirá. */
  found() {
    this.duel('¡RIVAL ENCONTRADO!');
    this.searchEl.classList.add('found');
    this.paintMe();
    this.clock = setInterval(() => this.paintMe(), SPIN_MS);
  }

  duel(title) {
    this.waiting();
    this.searchEl.querySelector('h3').textContent = title;
    this.searchEl.classList.remove('hidden', 'found');
    this.root.classList.add('searching');
    this.backEl.textContent = 'CANCELAR';
  }

  paintMe() {
    paint(this.searchEl.querySelector('.me canvas'), this.roster[this.myPick()], 'attack', 1);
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
