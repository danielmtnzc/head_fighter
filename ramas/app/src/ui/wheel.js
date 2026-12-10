// Ruleta diaria: una tirada gratis al día y más con anuncio. La rueda gira y se para en la casilla
// que ya ha decidido tienda.spin().
import * as tienda from '../tienda.js';
import { canShowAd, showAd } from '../ads.js';
import { getCharacter } from '../characters/roster.js';
import { sfx } from '../engine/audio.js';
import { openChest, chestHTML } from './chests.js';
import { adLabel } from './modal.js';
import { tr } from '../i18n/index.js';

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
  // la lista de premios enseña lo que puede tocar; la casilla ganadora se enciende al parar
  const prizes = tienda.RULETA.map((r) => {
    const art = r.tipo === 'monedas' ? '<i class="coin"></i>' : r.tipo === 'cofre' ? chestHTML(r.cofre, 2.6) : '<span>🎴</span>';
    const name = r.tipo === 'monedas' ? r.texto : r.tipo === 'cofre' ? r.texto : tr('progreso.ruleta.fichasLista', { n: r.n });
    return `<li style="--pc:${r.color}">${art}<b>${name}</b></li>`;
  }).join('');
  const bulbs = Array.from({ length: 16 }, (_, i) => `<i style="rotate:${(i * 360) / 16}deg"></i>`).join('');
  el.innerHTML = `<div class="wh-card" role="dialog" aria-modal="true" aria-label="${tr('progreso.ruleta.aria')}">
    <button class="wh-close" aria-label="${tr('progreso.ruleta.cerrarAria')}">✕</button>
    <div class="wh-stage"><i class="wh-rays" aria-hidden="true"></i>
      <div class="wh-box"><div class="wh-wheel" style="background:conic-gradient(${grad})">${labels}</div>
        <div class="wh-bulbs" aria-hidden="true">${bulbs}</div><i class="wh-hub">★</i><div class="wh-pointer"></div></div></div>
    <div class="wh-side"><h3>${tr('progreso.ruleta.titulo')}</h3><p class="wh-msg" aria-live="polite">${tr('progreso.ruleta.pruebaSuerte')}</p>
      <ul class="wh-prizes">${prizes}</ul><div class="wh-actions"></div></div>
  </div>`;
  document.body.appendChild(el);
  const wheel = el.querySelector('.wh-wheel');
  const actions = el.querySelector('.wh-actions');
  const msg = el.querySelector('.wh-msg');
  const close = el.querySelector('.wh-close');
  const items = el.querySelectorAll('.wh-prizes li');
  let angle = 0;
  let busy = false;

  close.addEventListener('click', () => {
    if (busy) return;
    el.remove();
    done?.();
  });

  const buttons = () => {
    actions.innerHTML = '';
    const add = (html, cls, fn) => {
      const b = document.createElement('button');
      b.className = cls;
      b.innerHTML = html;
      b.addEventListener('click', fn);
      actions.appendChild(b);
    };
    if (tienda.freeSpin()) add(tr('progreso.ruleta.girarGratis'), 'btn-big', () => go(false));
    else if (canShowAd('ruleta')) add(adLabel(tr('progreso.ruleta.otraTirada')), 'btn-ad', () => go(true));
    else actions.insertAdjacentHTML('beforeend', `<p class="wh-done">${tr('progreso.ruleta.vuelveManana')}</p>`);
  };

  const go = async (ad) => {
    if (busy) return;
    if (ad && !(await showAd('ruleta'))) return;
    busy = true;
    sfx.select();
    const r = tienda.spin();
    el.classList.remove('won');
    el.classList.add('spinning');
    close.disabled = true;
    msg.textContent = tr('progreso.ruleta.girando');
    items.forEach((li) => li.classList.remove('on'));
    actions.querySelectorAll('button').forEach((b) => (b.disabled = true));
    // la casilla i queda bajo el puntero (arriba): varias vueltas y un poco de azar dentro de la casilla
    const inside = (Math.random() - 0.5) * SLICE * 0.6;
    const target = 360 * 5 + (360 - (r.i * SLICE + SLICE / 2)) + inside;
    angle = angle - (angle % 360) + target;
    wheel.style.transition = 'transform 3.6s cubic-bezier(.12,.75,.15,1)';
    wheel.style.transform = `rotate(${angle}deg)`;
    setTimeout(() => {
      busy = false;
      close.disabled = false;
      el.classList.remove('spinning');
      el.classList.add('won');
      items[r.i].classList.add('on');
      const c = r.casilla;
      if (r.cofre) {
        msg.textContent = tr('progreso.ruleta.cofreDe', { tipo: c.texto.toLowerCase() });
        openChest(r.cofre);
      } else if (r.fichas) msg.textContent = tr('progreso.ruleta.fichas', { n: c.n, nombre: getCharacter(r.fichas).name });
      else msg.textContent = tr('progreso.ruleta.monedas', { n: c.n });
      buttons();
    }, 3800);
  };
  buttons();
}
