// Ruleta diaria: una tirada gratis al día y otra con anuncio. La rueda gira y se para en la casilla
// que ya ha decidido tienda.spin().
import * as tienda from '../tienda.js';
import { canShowAd, showAd } from '../ads.js';
import { getCharacter } from '../characters/roster.js';
import { sfx } from '../engine/audio.js';
import { openChest } from './chests.js';
import { toast, adLabel } from './modal.js';

const N = tienda.RULETA.length;
const SLICE = 360 / N;

/** Se puede tirar ahora (gratis o con anuncio). */
export const canSpin = () => tienda.freeSpin() || canShowAd('ruleta');

export function openWheel(done) {
  const el = document.createElement('section');
  el.className = 'wheel-open';
  const grad = tienda.RULETA.map((r, i) => `${r.color} ${i * SLICE}deg ${(i + 1) * SLICE}deg`).join(', ');
  const labels = tienda.RULETA.map(
    (r, i) => `<span style="rotate:${i * SLICE + SLICE / 2}deg"><b>${r.tipo === 'monedas' ? `<i class="coin"></i>${r.texto}` : r.texto}</b></span>`,
  ).join('');
  el.innerHTML = `<h3>RULETA DEL DÍA</h3>
    <div class="wh-box"><div class="wh-pointer"></div><div class="wh-wheel" style="background:conic-gradient(${grad})">${labels}<i class="wh-hub"></i></div></div>
    <div class="wh-actions"></div>`;
  document.body.appendChild(el);
  const wheel = el.querySelector('.wh-wheel');
  const actions = el.querySelector('.wh-actions');
  let angle = 0;
  let busy = false;

  const buttons = () => {
    actions.innerHTML = '';
    const add = (html, cls, fn) => {
      const b = document.createElement('button');
      b.className = cls;
      b.innerHTML = html;
      b.addEventListener('click', fn);
      actions.appendChild(b);
    };
    if (tienda.freeSpin()) add('¡GIRAR!', 'btn-big', () => go(false));
    else if (canShowAd('ruleta')) add(adLabel('OTRA TIRADA'), 'btn-ad', () => go(true));
    else actions.insertAdjacentHTML('beforeend', '<p class="wh-done">Vuelve mañana para otra tirada</p>');
    add('CERRAR', 'btn-small', () => {
      if (busy) return;
      el.remove();
      done?.();
    });
  };

  const go = async (ad) => {
    if (busy) return;
    if (ad && !(await showAd('ruleta'))) return;
    busy = true;
    sfx.select();
    const r = tienda.spin();
    // la casilla i queda bajo el puntero (arriba): varias vueltas y un poco de azar dentro de la casilla
    const inside = (Math.random() - 0.5) * SLICE * 0.6;
    const target = 360 * 5 + (360 - (r.i * SLICE + SLICE / 2)) + inside;
    angle = angle - (angle % 360) + target;
    wheel.style.transition = 'transform 3.6s cubic-bezier(.12,.75,.15,1)';
    wheel.style.transform = `rotate(${angle}deg)`;
    setTimeout(() => {
      busy = false;
      const c = r.casilla;
      if (r.cofre) openChest(r.cofre);
      else if (r.fichas) toast(`¡${c.n} fichas de ${getCharacter(r.fichas).name}!`, 'gold');
      else toast(`¡+${c.n} monedas!`, 'gold');
      buttons();
    }, 3800);
  };
  buttons();
}
