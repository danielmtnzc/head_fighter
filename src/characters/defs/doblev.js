// DOBLE V — altísimo, fuerte y futbolero, con rodillas de goma. Caricatura dibujada.
// Especial: estira la pierna de goma por todo el escenario y arrea una patada larguísima.
export default {
  id: 'doblev',
  name: 'Doble V',
  tagline: '¡Cuidado, que se me sale!',
  color: '#d9a21b',
  groups: ['quinta'],
  head: {
    type: 'drawn',
    size: 1,
    art: {
      skin: '#f0bd97', hair: 'ringlets', hairColor: '#2a1a14', hairColor2: '#5a3f30', brows: '#24150f', eye: '#4a2c1a',
      eyeSize: 0.84, brow: 'soft', smile: 'wide', mustacheColor: '#3a251c', goateeColor: 'rgba(55,35,26,0.3)',
      stubbleColor: 'rgba(55,35,26,0.15)', frameColor: '#d6dde6',
      extra: ['thickBrows', 'stubble', 'goatee', 'thinMustache', 'hexGlasses'],
    },
  },
  body: {
    shirt: '#f4f5f7', shorts: '#e4e6ec', skin: '#f0bd97', gloves: '#f0bd97', shoes: '#a4163a',
    detail: 'football', detailColor: '#a4163a', number: 'VV', socks: '#f4f5f7', sockTrim: '#a4163a',
    kneeBrace: '#3a4256', scale: 1.08, build: 'fuerte', legs: 1.9,
  },
  stats: { health: 160, speed: 1, jump: 0.96, power: 1.12, weight: 1.1 },
  finisher: { type: 'penalty', name: 'Penalti decisivo', combo: ['kick', 'jump', 'special'] },
  entrance: 'surgery',
  special: {
    name: 'Pierna de goma',
    description: 'Estira la pierna como un chicle por todo el escenario y arrea una patada larguísima; rebota en la banda y vuelve de golpe.',
    type: 'rubberLeg',
    damage: 17,
    cooldown: 8,
    params: { startup: 0.7, recovery: 0.45, say: '¡Cuidado, que se me estira!', speed: 900, backSpeed: 1000, bounce: 10, wait: 0.3 },
    fx: { color: '#d9a21b', color2: '#fff3c4', text: '¡PIERNAZO!' },
    ai: { min: 120, max: 900 },
  },
};
