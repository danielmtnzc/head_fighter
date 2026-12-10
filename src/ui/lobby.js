// Pantalla online: menú (buscar, o jugar con un amigo), invitación por enlace y el duelo de espera
// (búsqueda de rival, sala creada y entrada en una sala). Solo DOM y los dibujos de los luchadores.
import * as cuenta from '../cuenta.js';
import { parseCode } from '../net/signaling.js';
import { drawHead } from '../characters/heads.js';
import { Fighter } from '../characters/fighter.js';
import { drawFighterPreview, POSE_BOX } from '../characters/fighterRenderer.js';
import { initAudio, sfx } from '../engine/audio.js';
import * as progreso from '../progreso.js';
import { STATS } from './select.js';
import { ask, close, toast } from './modal.js';
import { NATIVA, compartir } from '../app.js';
import { enlaceSala } from '../net/config.js';
import { tr, pj } from '../i18n/index.js';

const REEL_SPEED = 7; // cabezas por segundo de la ruleta del rival
const BRAKE_S = 0.8; // lo que tarda en frenar al encontrar rival

const { w: W, h: H } = POSE_BOX;
const heightOf = ({ head, body }) => (88 + 40 * (head.size || 1) + ((body.legs || 1) - 1) * 21) * (body.scale || 1);

/** Luchador de cuerpo entero en guardia. */
class Stand {
  constructor(canvas) {
    canvas.width = W * 2;
    canvas.height = H * 2;
    this.ctx = canvas.getContext('2d');
    this.fighter = null;
  }

  set(cfg, side) {
    // tu luchador es el mismo objeto con otro cuerpo al editarlo
    if (this.cfg === cfg && this.body === cfg.body && this.side === side) return;
    this.cfg = cfg;
    this.body = cfg.body;
    this.side = side;
    this.fighter = new Fighter(cfg, side);
    this.fighter.state = 'idle';
    this.scale = Math.min(1.7, 236 / heightOf(cfg));
  }

  tick(dt) {
    const f = this.fighter;
    if (!f) return;
    f.animT += dt;
    f.animate(dt);
    const c = this.ctx;
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, W, H);
    drawFighterPreview(c, f, W / 2, H - 14, this.scale);
  }
}

/** Código dentro de un texto pegado: el código solo, el enlace o el mensaje entero. */
function codeIn(text) {
  const found = /sala=([a-z]{4})\b/i.exec(text) || /código de sala:\s*([a-z]{4})\b/i.exec(text);
  return parseCode(found ? found[1] : text);
}

/** Una casilla por letra. */
function letters(el, code) {
  el.replaceChildren(...[...code].map((letter) => {
    const box = document.createElement('span');
    box.textContent = letter;
    return box;
  }));
  el.setAttribute('aria-label', tr('online.codigoAria', { codigo: [...code].join(' ') }));
}

export class Lobby {
  /**
   * @param onJoin  (código) → unirse a esa sala
   * @param roster  personajes
   * @param myPick  () → índice del luchador del jugador
   * @param setPick (índice) → cambia el luchador del jugador
   * @param canPlay (id) → si el jugador puede usarlo
   */
  constructor({ onJoin, roster, myPick, setPick, canPlay }) {
    this.onJoin = onJoin;
    this.roster = roster;
    this.myPick = myPick;
    this.setPick = setPick;
    this.canPlay = canPlay;
    const $ = (s) => this.root.querySelector(s);
    this.root = document.getElementById('screen-online');
    this.statsEl = $('.on-stats');
    this.titleEl = $('.on-title');
    this.smallEl = $('.on-small');
    this.timeEl = $('.on-time');
    this.codeEl = $('.on-room .on-code');
    this.stepEls = [...this.root.querySelectorAll('.on-steps li')];
    this.statusEl = $('.on-status');
    this.backEl = $('#btn-online-back');
    this.menuStand = new Stand($('#btn-me canvas'));
    this.menuName = $('#btn-me .on-name');
    this.findEl = $('.find');
    this.picker = $('.on-picker');
    this.grid = $('.on-grid');
    this.chosenStand = new Stand($('.on-chosen canvas'));
    this.chosenName = $('.on-chosen .on-name');
    this.panels = [...this.root.querySelectorAll('.on-fighter')].map((el) => ({
      el,
      stand: new Stand(el.querySelector('.stand')),
      reel: el.querySelector('.reel').getContext('2d'),
      label: el.querySelector('span'),
    }));
    this.mode = '';
    this.mine = 0; // panel en el que salgo
    this.code = '';
    this.reel = null; // { pos, brake } mientras gira la ruleta
    this.since = 0;

    const click = (el, fn) =>
      el.addEventListener('click', () => {
        initAudio();
        sfx.select();
        fn();
      });
    click($('#btn-share'), () => this.share());
    click($('#btn-copy'), () => this.copy(this.code, tr('perfil.liga.copiado')));
    click($('#btn-me'), () => this.pickFighter());
    click($('#btn-picked'), () => this.closePicker());
    // volver deshace: se queda el que había al abrir
    click($('#btn-picker-back'), () => {
      this.choose(this.before);
      this.closePicker();
    });
    this.specialEl = $('.on-special');
    this.powersEl = $('.on-powers');
    this.powersEl.innerHTML = STATS.map(([label]) => `<div><span>${label}</span><i><b></b></i></div>`).join('');
    click($('#btn-accept'), () => this.onJoin(this.code));
    click($('#btn-decline'), () => this.menu());
    click($('#btn-retry'), () => {
      this.menu();
      this.enterCode();
    });
    this.panels.forEach((p, i) =>
      p.el.addEventListener('click', () => {
        if (this.mode !== 'search' || i !== this.mine) return;
        initAudio();
        sfx.select();
        this.pickFighter();
      }),
    );
    click($('#btn-code'), () => this.enterCode());
  }

  /** Ventana para meter el código: como la del nombre, baja y arriba para que quepa sobre el teclado. */
  enterCode() {
    const join = () => {
      const code = parseCode(input.value);
      if (!code) return toast(tr('online.codigo4'), 'bad');
      input.blur();
      close();
      this.onJoin(code);
    };
    const buttons = [{ label: tr('online.unirse'), cls: 'btn-big', keep: true, fn: join }];
    // leer el portapapeles solo se puede en webs seguras (https o localhost)
    if (navigator.clipboard?.readText) buttons.push({ label: tr('online.pegar'), keep: true, fn: () => this.paste(input) });
    const modal = ask({
      title: tr('online.codigoSala'),
      cls: 'modal-name modal-code',
      html: `<input class="aj-input" maxlength="4" placeholder="ABCD" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" aria-label="${tr('online.codigoSalaAria')}"><p>${tr('online.codigoHint')}</p>`,
      buttons,
      close: tr('comun.cancelar'),
    });
    const input = modal.querySelector('input');
    input.addEventListener('keydown', (e) => e.key === 'Enter' && join());
    input.focus();
  }

  /** Deja la pantalla en un modo: menu | invite | search | found | host | join | met | failed. */
  show(mode) {
    this.closePicker();
    this.mode = mode;
    this.root.dataset.mode = mode;
    this.reel = null;
    this.backEl.textContent = ['search', 'found', 'host', 'join', 'met'].includes(mode) ? tr('comun.cancelar') : tr('comun.volver');
    this.status('');
  }

  /** Menú limpio: cada vez que se vuelve es para otra partida, así que no queda ningún código. */
  menu(message = '') {
    this.show('menu');
    this.code = '';
    const d = progreso.get();
    const { partidas, victorias } = d.online;
    const { actual, mejor } = d.racha.online;
    this.statsEl.innerHTML = partidas
      ? `<span>${tr('online.victorias')} <b>${victorias}</b></span><span>${tr('online.racha')} <b>${actual}</b></span><span>${tr('online.mejor')} <b>${mejor}</b></span>`
      : `<span>${tr('online.sinPeleas')}</span>`;
    this.paintMenu();
    this.status(message);
  }

  paintMenu() {
    const cfg = this.roster[this.myPick()];
    this.menuStand.set(cfg, 0);
    this.menuStand.tick(0);
    this.menuName.textContent = cfg.name;
    this.findEl.style.setProperty('--pc', cfg.color);
  }

  /** Llegada desde un enlace: se ve el código antes de entrar. */
  invite(code) {
    this.show('invite');
    this.code = code;
    letters(this.root.querySelector('.on-invite .on-code-small'), code);
  }

  /** Prepara el duelo: yo en el panel `mine`, el otro es «?». */
  duel(mode, title, mine, rivalLabel = tr('partida.rival')) {
    this.show(mode);
    this.mine = mine;
    this.titleEl.textContent = title;
    this.smallEl.textContent = '';
    this.panels.forEach((p, i) => {
      const me = i === mine;
      p.el.dataset.show = me ? 'me' : 'shadow';
      p.el.classList.remove('in');
      p.label.textContent = me ? cuenta.miNombre() || tr('partida.tu') : rivalLabel;
      if (me) p.stand.set(this.roster[this.myPick()], i);
    });
  }

  /** Buscando rival: el tiempo que lleva y la ruleta de cabezas. */
  searching() {
    this.duel('search', tr('online.buscando'), 0);
    this.since = Date.now();
    this.timeEl.textContent = '0:00';
    this.panels[0].label.textContent = tr('online.tuCambiar');
    this.panels[1].el.dataset.show = 'reel';
    this.reel = { pos: Math.floor(Math.random() * this.roster.length), brake: null };
    this.tick(0);
  }

  /** La ruleta frena y queda la silueta: ya hay rival, aunque no se sabe a quién elegirá. */
  found() {
    const spinning = this.reel;
    this.duel('found', tr('online.encontrado'), 0);
    this.panels[1].el.dataset.show = 'reel';
    this.reel = { pos: spinning?.pos ?? 0, brake: BRAKE_S };
    this.tick(0);
  }

  /** Sala propia: espero a la izquierda, que es donde juega el anfitrión. */
  hosting() {
    this.duel('host', tr('online.tuSala'), 0, tr('online.esperandoAmigo'));
    this.code = '';
    this.codeEl.replaceChildren();
    this.root.querySelector('.on-room').classList.add('hidden');
    this.tick(0);
  }

  /** El código de la sala creada. */
  room(code) {
    this.code = code;
    letters(this.codeEl, code);
    this.root.querySelector('.on-room').classList.remove('hidden');
  }

  /** Entrando en la sala de otro: juego a la derecha. */
  joining(code) {
    this.duel('join', tr('online.entrando'), 1, tr('online.anfitrion'));
    this.code = code;
    this.smallEl.textContent = tr('online.codigoN', { codigo: code });
    this.step(0);
    this.tick(0);
  }

  /** La sala existe y me ha sentado. */
  joined() {
    if (this.mode === 'join') this.step(1);
  }

  step(n) {
    this.stepEls.forEach((li, i) => {
      li.classList.toggle('done', i < n);
      li.classList.toggle('now', i === n);
    });
  }

  /** true mientras se espera al otro en una sala con código. */
  get meeting() {
    return this.mode === 'host' || this.mode === 'join';
  }

  /** Ya estamos los dos: se llena el hueco del rival. */
  connected(rivalName) {
    const rival = this.panels[1 - this.mine];
    const joining = this.mode === 'join';
    this.show('met');
    this.root.classList.toggle('met-join', joining);
    this.titleEl.textContent = tr('online.aPelear');
    rival.el.classList.add('in');
    rival.label.textContent = rivalName || tr('partida.rival');
    this.step(this.stepEls.length);
    sfx.go();
  }

  /** No se ha podido entrar: el motivo, aquí mismo. */
  failed(message) {
    this.show('failed');
    this.titleEl.textContent = tr('online.noEntrar');
    this.status(message);
  }

  /** Cada fotograma mientras la pantalla está a la vista. */
  tick(dt) {
    if (!this.picker.classList.contains('hidden')) {
      const f = this.chosenStand.fighter;
      // celebra un momento al elegirlo
      if (f && this.cheer > 0 && (this.cheer -= dt) <= 0) f.state = 'idle';
      this.chosenStand.tick(dt);
    }
    if (this.mode === 'menu') return this.menuStand.tick(dt);
    if (this.mode === 'invite' || this.mode === 'failed') return;
    const me = this.panels[this.mine];
    me.stand.set(this.roster[this.myPick()], this.mine);
    me.stand.tick(dt);
    if (this.mode === 'search') {
      const s = Math.floor((Date.now() - this.since) / 1000);
      const text = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      if (this.timeEl.textContent !== text) this.timeEl.textContent = text;
    }
    if (this.reel) this.spin(dt);
  }

  spin(dt) {
    const r = this.reel;
    const panel = this.panels[1];
    let speed = REEL_SPEED;
    if (r.brake !== null) {
      r.brake -= dt;
      if (r.brake <= 0) {
        this.reel = null;
        panel.el.dataset.show = 'shadow';
        panel.el.classList.add('in');
        sfx.reveal();
        return;
      }
      speed *= r.brake / BRAKE_S;
    }
    const before = Math.floor(r.pos);
    r.pos += speed * dt;
    if (Math.floor(r.pos) !== before) sfx.tick();
    const c = panel.reel;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, 300, 300);
    const i = Math.floor(r.pos);
    const f = r.pos - i;
    for (const k of [0, 1]) {
      c.save();
      c.translate(150, 165 + (f - k) * 300);
      c.scale(-1, 1);
      drawHead(c, this.roster[(i + k) % this.roster.length], 100, 'idle', 0, 1);
      c.restore();
    }
  }

  /** Elegir mi luchador sin salir de la pantalla. */
  pickFighter() {
    this.grid.replaceChildren(...this.roster.flatMap((cfg, i) => {
      if (!this.canPlay(cfg.id)) return [];
      const b = document.createElement('button');
      b.dataset.i = i;
      b.style.setProperty('--pc', cfg.color);
      b.innerHTML = '<canvas width="192" height="192"></canvas><span></span>';
      b.querySelector('span').textContent = cfg.name;
      const c = b.querySelector('canvas').getContext('2d');
      c.translate(92, 108);
      drawHead(c, cfg, 60, 'idle', 0, 1);
      b.addEventListener('click', () => {
        sfx.select();
        this.choose(i);
        this.showChosen();
      });
      return [b];
    }));
    this.before = this.myPick();
    this.picker.classList.remove('hidden');
    this.showChosen();
    this.grid.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  }

  choose(i) {
    this.setPick(i);
    if (this.mode === 'menu') this.paintMenu();
  }

  /** El elegido, de cuerpo entero y marcado en la rejilla. */
  showChosen() {
    const mine = this.myPick();
    const cfg = this.roster[mine];
    this.chosenStand.set(cfg, 0);
    this.chosenStand.fighter.state = 'win';
    this.cheer = 1.2;
    this.chosenStand.tick(0);
    this.chosenName.textContent = cfg.name;
    this.specialEl.textContent = `★ ${pj(cfg, 'special.name')}`;
    this.powersEl.querySelectorAll('b').forEach((bar, i) => {
      const [, key, max] = STATS[i];
      bar.style.width = `${Math.min(100, (cfg.stats[key] / max) * 100)}%`;
    });
    this.picker.style.setProperty('--pc', cfg.color);
    for (const b of this.grid.children) b.classList.toggle('on', Number(b.dataset.i) === mine);
  }

  closePicker() {
    this.picker.classList.add('hidden');
  }

  /** Envía el código por la app que se elija; si no se puede, lo copia. */
  async share() {
    const text = tr('online.compartir', { codigo: this.code });
    // dentro de la app la dirección de la página es localhost: se manda el enlace del servidor
    if (NATIVA) {
      const message = `${text}
${enlaceSala(this.code)}`;
      return compartir(message).catch(() => this.copy(message, tr('online.copiado')));
    }
    const url = `${location.origin}${location.pathname}?sala=${this.code}`;
    if (!navigator.share) return this.copy(`${text}\n${url}`, tr('online.copiado'));
    try {
      await navigator.share({ title: 'Head Fighter', text, url });
    } catch (e) {
      if (e.name !== 'AbortError') await this.copy(`${text}\n${url}`, tr('online.copiado'));
    }
  }

  async copy(text, done) {
    try {
      await navigator.clipboard.writeText(text);
      this.status(done);
    } catch {
      this.status(tr('online.noCopiar', { codigo: this.code }));
    }
  }

  async paste(input) {
    let code = null;
    try {
      code = codeIn(await navigator.clipboard.readText());
    } catch {
      return toast(tr('online.noPegar'), 'bad');
    }
    if (!code) return toast(tr('online.sinCopiado'), 'bad');
    input.value = code;
  }

  status(text) {
    this.statusEl.textContent = text;
  }
}
