// CHEMI — alto, fuerte y sabelotodo; estudia farmacia y nutrición. Caricatura dibujada.
// Especial: le cae al rival un móvil gigante que demuestra que Chemi tenía razón.
export default {
  id: 'chemi',
  name: 'Chemi',
  tagline: 'Búscalo, que tengo razón',
  color: '#22b8e8',
  groups: ['minaya'],
  head: {
    type: 'drawn',
    size: 1,
    art: {
      skin: '#f3c8a4', hair: 'mop', hairColor: '#241813', hairColor2: '#4d372b', brows: '#1f130e', eye: '#4a3020',
      wide: 0.93, eyeSize: 0.82, brow: 'soft', smile: 'wide', goateeColor: 'rgba(55,35,26,0.22)',
      stubbleColor: 'rgba(55,35,26,0.1)', extra: ['thickBrows', 'stubble', 'goatee'],
    },
  },
  body: {
    shirt: '#d9d0bd', shorts: '#2f3a4f', skin: '#f3c8a4', gloves: '#f3c8a4', shoes: '#f4f6f8',
    detail: 'crew', detailColor: '#bdb29c', scale: 1.04, build: 'fuerte', legs: 1.45,
  },
  stats: { health: 160, speed: 1.02, jump: 1, power: 1.1, weight: 1.1 },
  finisher: { type: 'searchIt', name: 'Lo he buscado', combo: ['jump', 'special', 'punch'] },
  entrance: 'scrolling',
  special: {
    name: '¡Búscalo!',
    description: 'Dice «Búscalo y verás» y le cae al rival un móvil gigante que le da la razón.',
    type: 'skyDrop',
    damage: 21,
    cooldown: 8,
    params: {
      startup: 0.55, recovery: 0.4, say: 'Búscalo y verás', fall: 0.56,
      building: 'phone', sign: 'TENGO RAZÓN', width: 160, height: 200, stay: 1.9,
      hit: { dizzy: 1.5 },
    },
    fx: { color: '#22b8e8', color2: '#fff3a8', text: '¡RAZÓN!' },
    ai: { min: 100, max: 900 },
  },
};
