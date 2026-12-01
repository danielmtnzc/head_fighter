// ENTRADAS: cada personaje elige la suya con `entrance` en su configuración (una clase de este
// registro). Sin el campo, o con uno desconocido, se usa la genérica. La presentación completa
// (los dos luchadores y el cara a cara) está en intro.js; la base, en base.js.
import { loadFonts } from './base.js';
import spotlight from './spotlight.js';
import thunder from './thunder.js';
import wildfire from './wildfire.js';
import crane from './crane.js';
import arcade from './arcade.js';
import fairground from './fairground.js';
import moonwalk from './moonwalk.js';
import tractor from './tractor.js';
import kneeSlide from './kneeSlide.js';
import portaloo from './portaloo.js';
import palmas from './palmas.js';
import cheers from './cheers.js';
import tasting from './tasting.js';
import rowBoat from './rowBoat.js';
import smokeKing from './smokeKing.js';
import burpeeDrop from './burpeeDrop.js';
import scrolling from './scrolling.js';
import surgery from './surgery.js';
import ambulance from './ambulance.js';
import bullRide from './bullRide.js';

export const ENTRANCES = {
  spotlight,
  thunder,
  wildfire,
  crane,
  arcade,
  fairground,
  moonwalk,
  tractor,
  kneeSlide,
  portaloo,
  palmas,
  cheers,
  tasting,
  rowBoat,
  smokeKing,
  burpeeDrop,
  scrolling,
  surgery,
  ambulance,
  bullRide,
};

/** Clase de la entrada de un personaje (la genérica si no tiene). */
export const entranceFor = (cfg) => ENTRANCES[cfg.entrance] || spotlight;

/** Pide de antemano las tipografías de todas las entradas. */
export function preloadEntranceFonts() {
  loadFonts([...new Set(Object.values(ENTRANCES).flatMap((E) => E.fonts || []))]);
}
