// Tu luchador, grande en el centro del inicio: en reposo, con su atuendo, y de vez en cuando celebra.
// Se dibuja en su propio canvas pequeño (un luchador por fotograma, sin efectos caros).
import * as col from '../coleccion.js';
import * as progreso from '../progreso.js';
import { Fighter } from '../characters/fighter.js';
import { drawFighterPreview, POSE_BOX } from '../characters/fighterRenderer.js';
import { tr } from '../i18n/index.js';

const { w: W, h: H } = POSE_BOX; // tamaño lógico del canvas (se dibuja a 2x)
const ROOM = 236; // alto disponible para el luchador
const heightOf = ({ head, body }) => (88 + 40 * (head.size || 1) + ((body.legs || 1) - 1) * 21) * (body.scale || 1);

/**
 * Quién sale en el inicio. Criterio: el elegido a mano en Luchadores («PONER EN EL INICIO»,
 * `progreso.inicio`); si no hay, el que más combates lleva; sin combates, el marcado en tu lado de la
 * selección (`fallback`). Si no se puede usar (bloqueado), el primero disponible.
 * Para cambiar el criterio basta con tocar esta función.
 */
export function pickHero(roster, fallback) {
  const d = progreso.get();
  const chosen = roster.find((c) => c.id === d.inicio);
  if (chosen && col.canPlay(chosen.id)) return chosen;
  const top = Object.entries(d.personajes)
    .filter(([id, s]) => s.partidas && col.canPlay(id))
    .sort((a, b) => b[1].partidas - a[1].partidas || b[1].victorias - a[1].victorias)[0]?.[0];
  return roster.find((c) => c.id === top) || (fallback && col.canPlay(fallback.id) ? fallback : roster.find((c) => col.canPlay(c.id)));
}

export class Hero {
  /** @param el botón `.hub-hero` (con un canvas y `.hero-name` dentro) */
  constructor(el) {
    this.el = el;
    this.canvas = el.querySelector('canvas');
    this.canvas.width = W * 2;
    this.canvas.height = H * 2;
    this.ctx = this.canvas.getContext('2d');
    this.name = el.querySelector('.hero-name');
    this.look = null;
    this.fighter = null;
    this.cheer = 0; // segundos que le quedan celebrando
    this.wait = 4; // hasta la próxima celebración
  }

  /** Pone a este luchador (con lo que lleva equipado). Solo rehace si ha cambiado algo. */
  set(cfg) {
    const look = col.withOutfit(cfg); // con caché: el mismo objeto mientras no cambie lo equipado
    this.cfg = cfg;
    if (look === this.look && this.fighter) return;
    this.look = look;
    this.fighter = new Fighter(look, 0);
    this.fighter.state = 'idle';
    this.scale = Math.min(1.7, ROOM / heightOf(look));
    this.name.textContent = cfg.name;
    this.el.style.setProperty('--pc', cfg.color);
    this.el.setAttribute('aria-label', tr('progreso.heroe.aria', { nombre: cfg.name }));
  }

  /** Al tocarlo celebra un momento. */
  celebrate() {
    this.cheer = 1.4;
    this.wait = 7 + Math.random() * 4;
  }

  tick(dt) {
    const f = this.fighter;
    if (!f) return;
    // reposo y, cada pocos segundos, una celebración corta
    if (this.cheer > 0) this.cheer -= dt;
    else if ((this.wait -= dt) <= 0) this.celebrate();
    f.state = this.cheer > 0 ? 'win' : 'idle';
    f.animT += dt;
    f.animate(dt);
    const c = this.ctx;
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, W, H);
    drawFighterPreview(c, f, W / 2, H - 14, this.scale);
  }
}
