// Escenarios disponibles y cómo se sortea el de cada combate.
import azotea from './azotea.js';
import estadio from './estadio.js';
import playa from './playa.js';
import discoteca from './discoteca.js';
import feria from './feria.js';
import nevada from './nevada.js';

export const STAGES = [azotea, estadio, playa, discoteca, feria, nevada];

let last = null;

/** Uno al azar, distinto del anterior. */
export function randomStage() {
  const others = STAGES.filter((s) => s !== last);
  last = others[Math.floor(Math.random() * others.length)];
  return last;
}

/** El que toca con la semilla de un combate online: los dos ven el mismo. */
export const stageFor = (seed) => STAGES[seed % STAGES.length];
