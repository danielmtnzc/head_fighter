// Ataques básicos comunes a todos los personajes.
// Tiempos en segundos: startup (preparación) → active (zona de impacto viva) → recovery.
// hitbox relativa a los pies del atacante, mirando a +x.
//
// Bloqueo: andando hacia atrás en el suelo se frenan puñetazos y especiales; la patada rompe la
// guardia. Combos: si un puñetazo entra (no bloqueado) se puede enlazar con otro puñetazo o una
// patada antes de recuperarse, hasta CHAIN_MAX golpes.
export const BLOCK = {
  damage: 0.2, // fracción del daño de un puñetazo bloqueado
  specialDamage: 0.45, // y de un especial
  knockback: 0.55,
  stun: 0.16, // segundos sin poder actuar tras bloquear
};
export const CHAIN_MAX = 3;
export const CHAIN_SCALE = [1, 0.85, 0.7]; // daño de cada golpe del combo
export const CHAIN_LINK = { knockback: { x: 240, y: 0 } }; // poco empuje en los golpes que dejan seguir
export const MOVES = {
  punch: {
    startup: 0.07, active: 0.09, recovery: 0.15, lunge: 150,
    hitbox: { x: 16, y: -72, w: 70, h: 40 },
    hit: { damage: 6, knockback: { x: 400, y: 0 }, hitstun: 0.28, hitstop: 0.06, shake: 3, power: 1 },
  },
  kick: {
    startup: 0.15, active: 0.11, recovery: 0.25, lunge: 110,
    hitbox: { x: 16, y: -86, w: 88, h: 58 },
    breaksGuard: true,
    hit: { damage: 10, knockback: { x: 520, y: -210 }, hitstun: 0.34, hitstop: 0.09, shake: 7, power: 2 },
  },
};
