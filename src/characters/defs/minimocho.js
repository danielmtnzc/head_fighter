// MINIMOCHO — ligero, de media distancia. Caricatura dibujada. Especial: chorro de vómito verde.
export default {
  id: 'minimocho',
  name: 'MiniMocho',
  tagline: 'No le sentó bien la cena',
  color: '#9bc53d',
  groups: ['lps'],
  head: {
    type: 'drawn',
    size: 1.02,
    art: {
      skin: '#efc3a0', hair: 'buzz', hairColor: '#2b211d', brows: '#231a16', eye: '#7ec8ee',
      face: 'long', nose: 'long', eyeSize: 0.82, brow: 'soft', extra: ['thickBrows', 'lids'],
    },
  },
  body: {
    shirt: '#23232b', shorts: '#14141a', skin: '#efc3a0', gloves: '#efc3a0', shoes: '#f4f6f8',
    detail: 'trap', detailColor: '#ffd23f', scale: 1, build: 'medioDelgado', legs: 1,
  },
  stats: { health: 150, speed: 1.06, jump: 1.03, power: 1, weight: 1 },
  finisher: { type: 'greenTsunami', name: 'El tsunami verde', combo: ['kick', 'jump', 'punch'] },
  entrance: 'portaloo',
  special: {
    name: 'Pota de ucraniana',
    description: 'Se pone verde, se le revuelve la tripa y suelta un chorro de pota.',
    type: 'spray',
    damage: 22,
    cooldown: 8,
    params: { say: 'Uy... que me viene...', startup: 0.42, duration: 0.5, recovery: 0.35, reach: 290, mouthX: 15, mouthY: -50, sickSkin: '#a9c77a' },
    fx: { color: '#9bc53d', color2: '#d6e86a', text: '¡POTA DE UCRANIANA!' },
    ai: { min: 60, max: 280 },
  },
};
