// Ventana de aviso con botones y rótulo efímero (toast). DOM propio, encima de cualquier pantalla.
import { sfx } from '../engine/audio.js';
import { tr } from '../i18n/index.js';

let open = null;

/**
 * @param title  título grande
 * @param html   cuerpo (HTML de confianza: solo textos del juego)
 * @param buttons [{ label, cls, fn, keep }]: `fn` se llama al pulsar; la ventana se cierra salvo con `keep`
 * @param close  texto del botón de cerrar; `null`, sin él (se cierra tocando fuera)
 */
export function ask({ title, html = '', buttons = [], cls = '', close: closeLabel = tr('comun.cerrar') }) {
  close();
  const el = document.createElement('section');
  el.className = `modal ${cls}`;
  el.innerHTML = `<div class="modal-card" role="dialog" aria-label="${title}"><h3>${title}</h3><div class="modal-body">${html}</div><div class="modal-actions"></div></div>`;
  const row = el.querySelector('.modal-actions');
  for (const b of closeLabel === null ? buttons : [...buttons, { label: closeLabel, cls: 'btn-small' }]) {
    const btn = document.createElement('button');
    btn.className = b.cls || 'btn-small';
    btn.innerHTML = b.label;
    btn.addEventListener('click', () => {
      sfx.select();
      if (!b.keep) close();
      b.fn?.();
    });
    row.appendChild(btn);
  }
  // un toque fuera de la tarjeta cierra
  el.addEventListener('pointerdown', (e) => e.target === el && close());
  document.body.appendChild(el);
  open = el;
  return el;
}

export function close() {
  open?.remove();
  open = null;
}

let toastTimer = 0;
/** Rótulo breve arriba en el centro. */
export function toast(text, kind = '') {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.className = kind;
  el.textContent = text;
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

/** Etiqueta de botón de anuncio con recompensa. */
export const adLabel = (text) => `<span class="ad-play" aria-hidden="true"></span><span>${text}</span><small>${tr('comun.verAnuncio')}</small>`;
