// Pantalla de selección: modo de juego, dificultad y luchador de cada lado.
// Se construye a partir de la plantilla (roster), así los personajes nuevos aparecen solos.
import { Fighter } from '../characters/fighter.js';
import { drawFighterPreview } from '../characters/fighterRenderer.js';
import { drawHead } from '../characters/heads.js';
import { GROUPS, groupsOf, groupBadges } from '../characters/groups.js';
import { buildCustom } from '../characters/custom.js';
import { sfx } from '../engine/audio.js';
import { tr, pj } from '../i18n/index.js';

export const STATS = [[tr('luchadores.stat.vida'), 'health', 180], [tr('luchadores.stat.velocidad'), 'speed', 1.35], [tr('luchadores.stat.fuerza'), 'power', 1.3], [tr('luchadores.stat.salto'), 'jump', 1.2]];

// Alto que cabe en la vista previa, en píxeles del lienzo, sin contar el pelo
const ROOM = 226;

const heightOf = ({ head, body }) => (88 + 40 * (head.size || 1) + ((body.legs || 1) - 1) * 21) * (body.scale || 1);

/** Vista previa de un luchador; a los que no caben se les encoge lo justo (solo aquí). */
function drawPreview(c, f) {
  drawFighterPreview(c, f, 126, 270, Math.min(1.6, ROOM / heightOf(f.cfg)));
}

/** Interrogación flotante en la vista previa de un lado aleatorio. */
function drawMystery(c, t) {
  c.font = '200px Bangers, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineWidth = 18;
  c.strokeStyle = '#1a1026';
  c.fillStyle = '#fff';
  const y = 150 + Math.sin(t * 3) * 8;
  c.strokeText('?', 126, y);
  c.fillText('?', 126, y);
}

export class SelectScreen {
  constructor(roster) {
    this.roster = roster;
    this.root = document.getElementById('screen-select');
    this.mode = 'cpu';
    this.level = 1;
    this.picks = [0, Math.min(1, roster.length - 1)];
    this.random = [true, true]; // solo en local: ese lado se sortea al empezar
    this.online = null; // { side, onPick, locked } mientras se elige para una partida online
    this.sides = [...this.root.querySelectorAll('.sel-side')].map((el, side) => this.buildSide(el, side));

    this.root.querySelectorAll('[data-mode]').forEach((b) =>
      b.addEventListener('click', () => {
        this.mode = b.dataset.mode;
        this.root.querySelectorAll('[data-mode]').forEach((o) => o.classList.toggle('on', o === b));
        this.root.querySelector('.diff').style.visibility = this.mode === 'cpu' ? 'visible' : 'hidden';
        sfx.select();
        this.refresh(1);
      }),
    );
    this.root.querySelectorAll('[data-level]').forEach((b) =>
      b.addEventListener('click', () => {
        this.level = Number(b.dataset.level);
        this.root.querySelectorAll('[data-level]').forEach((o) => o.classList.toggle('on', o === b));
        sfx.select();
      }),
    );
    this.refresh(0);
    this.refresh(1);
    this.picks.forEach((i, side) => this.showGroup(side, groupsOf(roster[i])[0]?.id ?? GROUPS[0].id));
  }

  buildSide(el, side) {
    el.innerHTML = `
      <div class="sel-head"><h3></h3><div class="groups"></div></div>
      <div class="sel-main">
        <div class="pv"><canvas class="preview" width="504" height="576"></canvas><div class="badges"></div></div>
        <div class="info">
          <div class="nm"></div><div class="tag"></div>
          <div class="stats">${STATS.map(([l]) => `<div class="stat"><span>${l}</span><i><b></b></i></div>`).join('')}</div>
          <div class="sp"></div><div class="spd"></div>
        </div>
      </div>
      <div class="picks-wrap"><div class="picks"></div></div>`;
    const picks = el.querySelector('.picks');
    const buttons = this.roster.map((cfg, i) => {
      const b = document.createElement('button');
      b.className = 'pick';
      b.style.setProperty('--pc', cfg.color);
      b.innerHTML = `<canvas width="192" height="192"></canvas><span class="pick-get">${tr('luchadores.conseguir')}</span>`;
      b.querySelector('.pick-get').addEventListener('click', (e) => {
        e.stopPropagation();
        this.locks?.onGet?.(i);
      });
      b.addEventListener('click', () => {
        const o = this.online;
        if (o && (side !== o.side || o.locked)) return; // el rival elige en su móvil
        // un bloqueado en tu lado: se ofrece probarlo (en la beta no hay bloqueados)
        if (this.isMine(side) && this.locks && !this.locks.canPlay(cfg.id)) return this.locks.onLocked(i, side);
        this.picks[side] = i;
        if (!o) this.random[side] = false;
        sfx.select();
        this.refresh(side);
        o?.onPick(i);
      });
      picks.appendChild(b);
      return b;
    });
    // «?» al principio de la fila: sale en todos los grupos
    const random = document.createElement('button');
    random.className = 'pick random';
    random.textContent = '?';
    random.setAttribute('aria-label', tr('luchadores.aleatorioAria'));
    random.addEventListener('click', () => {
      if (this.online) return;
      this.random[side] = true;
      sfx.select();
      this.refresh(side);
    });
    picks.prepend(random);
    // tu luchador va el primero, junto al «?»
    const mine = buttons.findIndex((b, i) => this.roster[i].propio);
    if (mine >= 0) random.after(buttons[mine]);
    // avisa de que hay más retratos a los lados
    const hints = () => {
      const max = picks.scrollWidth - picks.clientWidth;
      picks.parentElement.classList.toggle('more-l', picks.scrollLeft > 4);
      picks.parentElement.classList.toggle('more-r', picks.scrollLeft < max - 4);
    };
    picks.addEventListener('scroll', hints, { passive: true });
    // en el ordenador, la rueda del ratón también desliza la fila
    picks.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      picks.scrollLeft += e.deltaY;
      e.preventDefault();
    });
    new ResizeObserver(hints).observe(picks);
    // pestañas de grupo: filtran los luchadores que se ven, sin cambiar el elegido
    const tabs = GROUPS.map((g) => {
      const b = document.createElement('button');
      b.textContent = g.name;
      b.style.setProperty('--gc', g.color);
      b.addEventListener('click', () => {
        sfx.select();
        this.showGroup(side, g.id);
      });
      el.querySelector('.groups').appendChild(b);
      return b;
    });
    return { el, buttons, random, tabs, picks, hints, ctx: el.querySelector('.preview').getContext('2d'), fighter: null };
  }

  showGroup(side, id) {
    const s = this.sides[side];
    s.tabs.forEach((b, i) => b.classList.toggle('on', GROUPS[i].id === id));
    s.buttons.forEach((b, i) => b.classList.toggle('hidden', !this.roster[i].propio && !groupsOf(this.roster[i]).some((g) => g.id === id)));
    s.picks.scrollLeft = 0;
    s.hints();
  }

  /** Lado que maneja este jugador (el izquierdo en local). */
  isMine(side) {
    return side === (this.online?.side ?? 0);
  }

  /**
   * Candados de la colección: { canPlay(id), isFree(id), onLocked(i, side), onGet(i) } (onGet: «Conseguir» en los invitados). Solo afectan a tu lado:
   * el rival (CPU o persona) puede llevar a cualquiera.
   */
  setLocks(locks) {
    this.locks = locks;
    this.applyLocks();
  }

  applyLocks() {
    if (!this.locks) return;
    this.sides.forEach((s, side) =>
      s.buttons.forEach((b, i) => {
        const id = this.roster[i].id;
        const mine = this.isMine(side);
        b.classList.toggle('locked', mine && !this.locks.canPlay(id));
        b.classList.toggle('free', mine && this.locks.isFree(id));
      }),
    );
  }

  /** Personaje de la posición `i` visto desde ese lado: el propio del rival online es el suyo. */
  cfgAt(side, i) {
    const rival = this.online && side !== this.online.side ? this.online.rivalCfg : null;
    return this.roster[i].propio && rival ? rival : this.roster[i];
  }

  /** true si ese lado está en «aleatorio»; online no existe. */
  isRandom(side) {
    return this.random[side] && !this.online;
  }

  /** Marca el aleatorio en los dos lados: así se empieza al entrar en el modo local. */
  resetRandom() {
    this.random = [true, true];
    this.sides.forEach((s, side) => {
      this.refresh(side);
      s.picks.scrollLeft = 0;
    });
  }

  refresh(side) {
    const s = this.sides[side];
    const random = this.isRandom(side);
    const cfg = random
      ? { name: tr('luchadores.aleatorio'), tagline: tr('luchadores.aleatorioTag'), color: 'var(--cyan)', special: { name: '???' } }
      : this.cfgAt(side, this.picks[side]);
    s.el.style.setProperty('--c', cfg.color);
    s.el.classList.toggle('mystery', random);
    const mine = side === (this.online?.side ?? 0);
    const [myName, rivalName] = this.online?.names ?? [];
    s.el.querySelector('h3').textContent = mine ? (myName ? `${tr('partida.tu')} · ${myName}` : tr('partida.tu')) : rivalName || (this.online || this.mode === 'cpu' ? tr('partida.rival') : tr('luchadores.jugador2'));
    s.el.querySelector('.nm').textContent = cfg.name;
    s.el.querySelector('.badges').innerHTML = random ? '' : groupBadges(cfg);
    s.el.querySelector('.tag').textContent = (cfg.id ? pj(cfg, 'tagline') : cfg.tagline) || '';
    s.el.querySelectorAll('.stat b').forEach((b, i) => {
      const [, key, max] = STATS[i];
      b.style.width = random ? '0' : `${Math.min(100, (cfg.stats[key] / max) * 100)}%`;
    });
    s.el.querySelector('.sp').textContent = `★ ${cfg.id ? pj(cfg, 'special.name') : cfg.special.name}`;
    s.el.querySelector('.spd').textContent = (cfg.id ? pj(cfg, 'special.description') : cfg.special.description) || '';
    s.buttons.forEach((b, i) => {
      b.classList.toggle('on', !random && i === this.picks[side]);
      if (this.roster[i].propio) b.style.setProperty('--pc', this.cfgAt(side, i).color); // cambia al editarlo
    });
    s.random.classList.toggle('on', random);
    s.fighter = random ? null : new Fighter(this.look && this.isMine(side) && !this.online ? this.look(cfg) : cfg, side);
    this.applyLocks();
  }

  /** Entra en la selección online manejando el lado `side`; con null vuelve a la local. */
  setOnline(side, pick, onPick, names) {
    if (side === null) {
      if (!this.online) return;
      this.online = null;
      this.picks = this.localPicks;
    } else {
      if (!this.online) this.localPicks = [...this.picks];
      this.online = { side, onPick, names, locked: false };
      this.picks[side] = pick;
    }
    const on = !!this.online;
    this.root.classList.toggle('online', on);
    this.root.querySelector('#btn-back').textContent = on ? '◀ SALIR' : '◀ VOLVER';
    this.root.querySelector('#btn-fight').textContent = on ? tr('luchadores.listo') : tr('online.aPelear');
    this.sides.forEach((s, i) => {
      s.el.classList.toggle('rival', on && i !== side);
      s.el.classList.remove('ready');
      s.random.classList.toggle('hidden', on);
      this.refresh(i);
      this.showPick(i);
    });
  }

  /** Estado que llega de la partida online. */
  sync({ picks, ready, fichas = [] }) {
    const o = this.online;
    if (!o) return;
    const ficha = fichas[1 - o.side];
    const key = ficha ? JSON.stringify(ficha) : '';
    const edited = key !== (o.rivalKey || '');
    if (edited) {
      o.rivalKey = key;
      o.rivalCfg = ficha ? buildCustom(ficha) : null;
    }
    this.sides.forEach((s, i) => {
      if (picks[i] !== undefined && (picks[i] !== this.picks[i] || (edited && i !== o.side))) {
        this.picks[i] = picks[i];
        this.refresh(i);
        this.showPick(i);
      }
      s.el.classList.toggle('ready', !!ready[i]);
    });
    o.locked = !!ready[o.side];
    this.root.querySelector('#btn-fight').textContent = o.locked ? tr('comun.cancelar') : tr('luchadores.listo');
  }

  /** Muestra el grupo en el que está el personaje elegido. */
  showPick(side) {
    this.showGroup(side, groupsOf(this.roster[this.picks[side]])[0]?.id ?? GROUPS[0].id);
  }

  /** Lo elegido para un combate local. Cada lectura vuelve a sortear los lados aleatorios. */
  get choice() {
    const cfgs = this.picks.map((i) => this.roster[i]);
    [0, 1].forEach((side) => {
      if (!this.isRandom(side)) return;
      // cualquiera menos el del otro lado (si ese también se sortea, aún no cuenta el primero)
      const taken = side === 0 && this.isRandom(1) ? null : cfgs[1 - side];
      // tu lado solo sortea entre los que puedes usar
      // el rival al azar nunca es tu propio luchador
      const others = this.roster.filter((c) => c !== taken && (side !== 0 ? !c.propio : !this.locks || this.locks.canPlay(c.id)));
      cfgs[side] = others[Math.floor(Math.random() * others.length)] ?? cfgs[side];
    });
    return { mode: this.mode, level: this.level, cfgs };
  }

  /** Anima las vistas previas. */
  tick(dt) {
    this.t = (this.t ?? 0) + dt;
    this.sides.forEach((s, side) => {
      const f = s.fighter;
      const c = s.ctx;
      c.setTransform(2, 0, 0, 2, 0, 0); // el lienzo tiene el doble de resolución
      c.clearRect(0, 0, 252, 288);
      if (f) {
        f.animT += dt;
        f.animate(dt);
        drawPreview(c, f);
      } else drawMystery(c, this.t);
      s.buttons.forEach((b, i) => {
        const pc = b.firstChild.getContext('2d');
        pc.setTransform(2, 0, 0, 2, 0, 0);
        pc.clearRect(0, 0, 96, 96);
        pc.translate(46, 54);
        drawHead(pc, this.cfgAt(side, i), 30, !this.isRandom(side) && i === this.picks[side] ? 'win' : 'idle', this.t, 1);
      });
    });
  }
}
