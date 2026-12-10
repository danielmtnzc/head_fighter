// El luchador propio: convierte una ficha de ids (piezas.js) en la configuración que entiende el
// motor. `MIO` es siempre el mismo objeto, el último de PLANTILLA: al guardar se rellena de nuevo.
import { ROSTER } from './roster.js';
import { PIELES, TONOS_PELO, OJOS, TINTES, ESTILOS, ULTIS, REMATES, NOMBRES, APODOS, limpiarFicha } from './piezas.js';

export const ID_PROPIO = 'propio';
/** Con `false`, el editor está oculto y solo se juega con los personajes predefinidos. */
export const LUCHADOR_PROPIO = false;

const lighten = (hex) => `#${[1, 3, 5].map((i) => Math.min(255, parseInt(hex.slice(i, i + 2), 16) + 45).toString(16).padStart(2, '0')).join('')}`;

export function buildCustom(raw) {
  const f = limpiarFicha(raw);
  const skin = PIELES[f.piel];
  const hair = TONOS_PELO[f.colorPelo];
  const detail = TINTES[f.detalle];
  const art = {
    skin,
    hair: f.pelo,
    hairColor: hair,
    hairColor2: lighten(hair),
    brows: hair,
    eye: OJOS[f.ojos],
    extra: [f.barba !== 'ninguna' && f.barba, f.acc !== 'ninguno' && f.acc].filter(Boolean),
    extraColor: detail,
    bandColor: detail,
  };
  if (f.cara === 'larga') art.face = 'long';
  if (f.sonrisa !== 'normal') art.smile = f.sonrisa;
  const body = {
    shirt: f.ropa === 'labcoat' ? '#f4f5f7' : TINTES[f.camiseta],
    shorts: TINTES[f.pantalon],
    skin,
    gloves: TINTES[f.guantes],
    shoes: TINTES[f.zapas],
    detail: f.ropa,
    detailColor: detail,
    scale: 1, // igual para todos: el tamaño no da ventaja
    build: f.complexion,
  };
  return {
    id: ID_PROPIO,
    propio: true,
    groups: [], // no es de ningún grupo; la selección lo enseña siempre
    name: `${NOMBRES[f.nombre]} ${APODOS[f.apodo]}`.toUpperCase(),
    tagline: `Tu luchador · ${ESTILOS[f.estilo].nombre}`,
    color: TINTES[f.camiseta] === '#151018' || TINTES[f.camiseta] === '#2b2d42' ? detail : TINTES[f.camiseta],
    head: { type: 'drawn', size: 1, art },
    body,
    stats: { ...ESTILOS[f.estilo].stats },
    finisher: { ...REMATES[f.remate] },
    entrance: f.entrada,
    special: structuredClone(ULTIS[f.ulti]),
    // para traducir sus textos (src/i18n/index.js, pj)
    ref: { ulti: f.ulti, remate: f.remate, estilo: f.estilo, estiloNombre: ESTILOS[f.estilo].nombre },
  };
}

export const MIO = buildCustom();
/** Lo que se puede elegir para pelear: la plantilla y, si está activado, tu luchador. */
export const PLANTILLA = LUCHADOR_PROPIO ? [...ROSTER, MIO] : [...ROSTER];

export function ponerMio(ficha) {
  Object.assign(MIO, buildCustom(ficha));
}
