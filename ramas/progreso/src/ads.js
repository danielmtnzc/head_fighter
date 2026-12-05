// Anuncios con recompensa. Solo se muestran cuando el jugador pulsa un botón que lo dice y siempre
// dan algo a cambio. De momento el proveedor es simulado (una pantalla propia con cuenta atrás);
// para enchufar uno real (AdMob en la app, por ejemplo) basta con `setAdProvider` y la misma interfaz.
// Puntos y topes: docs/claude/plan-enganche.md → «Puntos de anuncio».
import { adsToday, adsTodayTotal, countAd } from './progreso.js';

/** Puntos de anuncio: tope diario de cada uno. Los de fases futuras ya están definidos. */
export const AD_POINTS = {
  doblar: { tope: 5, premio: 'x2 monedas' },
  racha: { tope: 1, premio: 'Salvar la racha' },
  cofre_ya: { tope: 1, premio: 'Abrir un cofre ya' },
  acelerar: { tope: 3, premio: 'Cofre 30 min antes' },
  probar: { tope: 3, premio: 'Probar un luchador' },
  continuar: { tope: 2, premio: 'Seguir en el arcade' },
  reto: { tope: 9, premio: 'Cambiar un reto' },
  ruleta: { tope: 3, premio: 'Otra tirada de la ruleta' },
  tienda: { tope: 3, premio: 'Monedas gratis' },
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
  { marca: 'JAMONES EL CABEZÓN', lema: 'Curado 36 meses. Como tus rencores.', color: '#ff3d5a' },
  { marca: 'BOTIJO TURBO 3000', lema: 'Refresca el doble. Pega el triple.', color: '#2fbf71' },
  { marca: 'GIMNASIO LA TORTA', lema: 'Primera clase gratis. La segunda, también duele.', color: '#3a86ff' },
  { marca: 'CHURRERÍA EL REMATE', lema: 'Combo de tres porras: arriba, abajo, especial.', color: '#ffd23f' },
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
          <div class="ad-card" role="dialog" aria-label="Anuncio de prueba">
            <span class="ad-tag">ANUNCIO DE PRUEBA</span>
            <button class="ad-close" aria-label="Cerrar anuncio">✕</button>
            <div class="ad-brand">${ad.marca}</div>
            <p class="ad-claim">${ad.lema}</p>
            <div class="ad-foot">
              <span class="ad-prize">Premio: ${AD_POINTS[point]?.premio ?? ''}</span>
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
          counter.textContent = '¡RECOGER!';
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

setAdProvider(simulatedProvider());
