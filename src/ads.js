// Anuncios con recompensa. Solo se muestran cuando el jugador pulsa un botón que lo dice y siempre
// dan algo a cambio. En el navegador el proveedor es simulado (una pantalla propia con cuenta atrás);
// en la app es AdMob (`anunciosAdmob.js`, lo enchufa main.js con `setAdProvider`).
// Puntos y topes: docs/claude/plan-enganche.md → «Puntos de anuncio».
import { adsToday, adsTodayTotal, countAd } from './progreso.js';
import { NATIVA } from './app.js';
import { tr } from './i18n/index.js';

/** Puntos de anuncio: tope diario de cada uno. Los de fases futuras ya están definidos. */
export const AD_POINTS = {
  doblar: { tope: 5, premio: tr('anuncios.premio.doblar') },
  racha: { tope: 1, premio: tr('anuncios.premio.racha') },
  acelerar: { tope: 3, premio: tr('anuncios.premio.acelerar') },
  probar: { tope: 3, premio: tr('anuncios.premio.probar') },
  continuar: { tope: 2, premio: tr('anuncios.premio.continuar') },
  reto: { tope: 9, premio: tr('anuncios.premio.reto') },
  ruleta: { tope: 3, premio: tr('anuncios.premio.ruleta') },
  tienda: { tope: 3, premio: tr('anuncios.premio.tienda') },
};
export const TOPE_TOTAL = 30;

/**
 * Proveedor de anuncios:
 * - `ready(point)`: true si ahora hay un anuncio que enseñar.
 * - `show(point)`: Promise<boolean>, true si se ha visto entero (hay que dar el premio).
 */
let provider = null;
export function setAdProvider(p) {
  provider = p;
}

/** Quedan anuncios de este punto hoy (y el proveedor tiene alguno). */
export function canShowAd(point) {
  const p = AD_POINTS[point];
  if (!p || !provider) return false;
  if (adsToday(point) >= p.tope || adsTodayTotal() >= TOPE_TOTAL) return false;
  return provider.ready(point);
}

let showing = false;
/** Enseña un anuncio. @returns true si hay que dar la recompensa. */
export async function showAd(point) {
  if (showing || !canShowAd(point)) return false;
  showing = true;
  try {
    const rewarded = await provider.show(point);
    if (rewarded) countAd(point);
    return rewarded;
  } catch {
    return false;
  } finally {
    showing = false;
  }
}

export const isShowingAd = () => showing;

// ------------------------------------------------------------ proveedor simulado
const FAKE_ADS = [
  { marca: tr('anuncios.falso.jamones.marca'), lema: tr('anuncios.falso.jamones.lema'), color: '#ff3d5a' },
  { marca: tr('anuncios.falso.botijo.marca'), lema: tr('anuncios.falso.botijo.lema'), color: '#2fbf71' },
  { marca: tr('anuncios.falso.gimnasio.marca'), lema: tr('anuncios.falso.gimnasio.lema'), color: '#3a86ff' },
  { marca: tr('anuncios.falso.churreria.marca'), lema: tr('anuncios.falso.churreria.lema'), color: '#ffd23f' },
];
const AD_SECONDS = 5;

/**
 * Pantalla de anuncio de mentira: cuenta atrás y «Recoger». Cerrar antes de tiempo no da premio.
 * `?anuncios=0` simula que no hay anuncios (para probar ese caso).
 */
export function simulatedProvider({ seconds = AD_SECONDS } = {}) {
  const none = new URLSearchParams(location.search).get('anuncios') === '0';
  return {
    ready: () => !none,
    show: (point) =>
      new Promise((resolve) => {
        const ad = FAKE_ADS[Math.floor(Math.random() * FAKE_ADS.length)];
        const el = document.createElement('section');
        el.className = 'ad-sim';
        el.style.setProperty('--ac', ad.color);
        el.innerHTML = `
          <div class="ad-card" role="dialog" aria-label="${tr('anuncios.prueba.aria')}">
            <span class="ad-tag">${tr('anuncios.prueba.etiqueta')}</span>
            <button class="ad-close" aria-label="${tr('anuncios.prueba.cerrarAria')}">✕</button>
            <div class="ad-brand">${ad.marca}</div>
            <p class="ad-claim">${ad.lema}</p>
            <div class="ad-foot">
              <span class="ad-prize">${tr('anuncios.prueba.premio', { premio: AD_POINTS[point]?.premio ?? '' })}</span>
              <button class="ad-collect btn-big" disabled><span class="ad-count">${seconds}</span></button>
            </div>
          </div>`;
        document.body.appendChild(el);
        const collect = el.querySelector('.ad-collect');
        const counter = el.querySelector('.ad-count');
        let left = seconds;
        const timer = setInterval(() => {
          left--;
          if (left > 0) return void (counter.textContent = left);
          clearInterval(timer);
          collect.disabled = false;
          counter.textContent = tr('anuncios.prueba.recoger');
          el.classList.add('done');
        }, 1000);
        const close = (rewarded) => {
          clearInterval(timer);
          el.remove();
          resolve(rewarded);
        };
        collect.addEventListener('click', () => close(true));
        el.querySelector('.ad-close').addEventListener('click', () => close(left <= 0));
      }),
  };
}

// en la app no hay anuncios hasta que AdMob tenga uno cargado (main.js)
if (!NATIVA) setAdProvider(simulatedProvider());
