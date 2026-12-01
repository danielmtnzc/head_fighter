// JD — bajito y rápido. Caricatura dibujada. Especial: se transforma y embiste de cabeza.
export default {
  id: 'jd',
  name: 'JD',
  tagline: 'Pequeño pero de hierro',
  color: '#8b5cf6',
  groups: ['quinta'],
  head: {
    type: 'drawn',
    size: 1.04,
    art: {
      skin: '#f3c9a8', hair: 'fringe', hairColor: '#33231c', hairColor2: '#5b4133', brows: '#2a1b15', eye: '#4d3a24',
      face: 'long', nose: 'long', eyeSize: 0.84, brow: 'soft', extra: ['thickBrows', 'lids', 'goatee', 'thinMustache', 'mole'],
      goateeColor: 'rgba(55,35,26,0.36)', mustacheColor: 'rgba(55,35,26,0.55)',
    },
  },
  body: {
    shirt: '#b5352f', shorts: '#3f6499', skin: '#f3c9a8', gloves: '#f3c9a8', shoes: '#6b4a2b',
    detail: 'overalls', detailColor: '#3f6499', scale: 0.9, build: 'medioFuerte', legs: 0.8,
  },
  stats: { health: 150, speed: 1.1, jump: 1.06, power: 1, weight: 1 },
  finisher: { type: 'villageBrawl', name: 'Pelea en las fiestas', combo: ['jump', 'punch', 'kick'] },
  entrance: 'tractor',
  special: {
    name: 'Cabezazo de Mini Peka',
    description: 'Se transforma en un mini caballero de hierro, sale corriendo y arrea un cabezazo.',
    type: 'dash',
    damage: 22,
    cooldown: 8,
    params: { say: '¡Cabeza de hierro!',
      startup: 0.5, speed: 820, duration: 0.65, recovery: 0.4, run: true,
      form: {
        head: { type: 'armor', size: 1 },
        body: { shirt: '#5a6478', shorts: '#3b4252', skin: '#7d8799', gloves: '#b87333', shoes: '#2b303c', detail: 'bolt', detailColor: '#8dff6a', build: 'normal', width: 1.2 },
      },
    },
    fx: { color: '#8b5cf6', color2: '#8dff6a', text: '¡CABEZAZO!' },
    ai: { min: 110, max: 480 },
  },
};
