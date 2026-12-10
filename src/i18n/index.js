// Idiomas del juego. Todo texto visible sale de aquí: t('zona.pantalla.elemento', { params }).
// Los textos están en src/i18n/<idioma>/<zona>.js. Para añadir un idioma: copiar la carpeta en/,
// traducirla, importarla abajo y añadirla a IDIOMAS (ver docs/claude/idiomas.md).
// El idioma elegido se guarda en localStorage aparte del progreso (no viaja a la nube).
import es from './es/index.js';
import en from './en/index.js';

/** código → nombre en su propio idioma, locale para Intl y textos. */
export const IDIOMAS = {
  es: { nombre: 'Español', locale: 'es-ES', textos: es },
  en: { nombre: 'English', locale: 'en-US', textos: en },
};
const BASE = 'es'; // si a un idioma le falta una clave, se usa la de este
const POR_DEFECTO = 'en'; // dispositivo en un idioma que no tenemos
const CLAVE = 'hf.idioma';
const DEPURAR = typeof location !== 'undefined' && /^(localhost|127.0.0.1)$/.test(location.hostname);

function detectar() {
  try {
    const guardado = localStorage.getItem(CLAVE);
    if (guardado && IDIOMAS[guardado]) return guardado;
  } catch {}
  const nav = typeof navigator !== 'undefined' ? navigator : {}; // en Node (tests) puede no haber
  for (const l of nav.languages || [nav.language || '']) {
    const cod = String(l).toLowerCase().split('-')[0];
    if (IDIOMAS[cod]) return cod;
  }
  return POR_DEFECTO;
}

let actual = detectar();
let plurales = new Intl.PluralRules(IDIOMAS[actual].locale);

/** Código del idioma activo ('es', 'en'…). */
export const idioma = () => actual;
/** Locale para Intl y toLocale*(). */
export const locale = () => IDIOMAS[actual].locale;

/** Guarda el idioma y recarga la página: así todo (constantes de módulo incluidas) sale en el nuevo. */
export function setIdioma(cod) {
  if (!IDIOMAS[cod] || cod === actual) return;
  try {
    localStorage.setItem(CLAVE, cod);
  } catch {}
  location.reload();
}

function buscar(clave) {
  return IDIOMAS[actual].textos[clave] ?? IDIOMAS[BASE].textos[clave];
}

function rellenar(s, params) {
  if (!params) return s;
  return s.replace(/\{(\w+)\}/g, (m, k) => {
    const v = params[k];
    if (v == null) return m;
    return typeof v === 'number' ? num(v) : String(v);
  });
}

/**
 * Texto de una clave. Los {nombre} se sustituyen por params.nombre (los números, con el formato
 * del idioma). Si el valor es un objeto { one, other } (y zero opcional), elige según params.n.
 */
export function t(clave, params) {
  let v = buscar(clave);
  if (v == null) {
    if (DEPURAR) console.warn('i18n: falta la clave', clave);
    return clave;
  }
  if (typeof v === 'object') {
    const n = params?.n ?? 0;
    v = (n === 0 && v.zero) || v[plurales.select(n)] || v.other;
  }
  return rellenar(v, params);
}

/** Alias de t que usa el código del juego: allí `t` suele ser el tiempo y taparía la función. */
export const tr = t;

/** ¿Existe la clave en el idioma activo o en el base? */
export const hay = (clave) => buscar(clave) != null;

/**
 * Texto que viene de datos del juego (defs de personajes, piezas): la traducción si existe la
 * clave y si no el literal tal cual. Los datos se quedan en español porque forman parte del hash
 * del modo online (rosterHash): traducirlos dentro rompería el emparejamiento entre idiomas.
 */
export function dato(clave, literal, params) {
  return hay(clave) ? t(clave, params) : rellenar(String(literal ?? ''), params);
}

// Luchador propio (custom.js): sus textos salen de las piezas elegidas (cfg.ref), no de un def.
const PIEZA = {
  'special.name': (r) => `pz.ulti.${r.ulti}.name`,
  'special.description': (r) => `pz.ulti.${r.ulti}.description`,
  'special.params.say': (r) => `pz.ulti.${r.ulti}.say`,
  'special.fx.text': (r) => `pz.ulti.${r.ulti}.fx`,
  'finisher.name': (r) => `pz.remate.${r.remate}.name`,
};

/**
 * Texto de un personaje: pj(cfg, 'special.name') → clave pj.<id>.special.name o el literal del def.
 * Campos: tagline, special.name, special.description, special.params.say, special.fx.text, finisher.name.
 */
export function pj(cfg, campo, params) {
  const literal = campo.split('.').reduce((o, k) => o?.[k], cfg);
  if (cfg.ref) {
    if (campo === 'tagline') return t('pz.tagline', { estilo: dato(`pz.estilo.${cfg.ref.estilo}`, cfg.ref.estiloNombre) });
    if (PIEZA[campo]) return dato(PIEZA[campo](cfg.ref), literal, params);
  }
  return dato(`pj.${cfg.id}.${campo}`, literal, params);
}

/** Número con el formato del idioma (1.234 / 1,234). */
export const num = (n, opts) => Number(n).toLocaleString(locale(), opts);

/** Fecha con el formato del idioma. Por defecto «3 de mayo» / «May 3». */
export const fecha = (ms, opts = { day: 'numeric', month: 'long' }) => new Date(ms).toLocaleDateString(locale(), opts);

/** Lista natural: «A, B y C» / «A, B, and C». */
export function lista(items) {
  try {
    return new Intl.ListFormat(locale(), { type: 'conjunction' }).format(items);
  } catch {
    return items.join(', ');
  }
}
