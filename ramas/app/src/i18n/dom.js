// Traduce el HTML estático (index.html) a partir de atributos:
//   data-i18n="clave"                 → textContent
//   data-i18n-html="clave"            → innerHTML (solo claves nuestras con <b>, <br>…)
//   data-i18n-attr="placeholder:clave;aria-label:clave2"
// El español se queda escrito en el HTML como texto inicial por si algo falla.
import { t, idioma } from './index.js';

// Textos que pone el CSS con content: var(--t-…) (css/style.css)
const CSS = { '--t-listo': 'comun.css.listo', '--t-invitado': 'comun.css.invitado' };

export function aplicarDom(root = document) {
  if (root === document) {
    document.documentElement.lang = idioma();
    for (const [v, clave] of Object.entries(CSS)) document.documentElement.style.setProperty(v, JSON.stringify(t(clave)));
  }
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-html]')) el.innerHTML = t(el.dataset.i18nHtml);
  for (const el of root.querySelectorAll('[data-i18n-attr]')) {
    for (const par of el.dataset.i18nAttr.split(';')) {
      const [attr, clave] = par.split(':').map((s) => s.trim());
      if (attr && clave) el.setAttribute(attr, t(clave));
    }
  }
}
