// ROMY — súper alto (2,10), pesado y de complexión media. Caricatura dibujada.
// Especial: llama a Santi, que llega a caballo; Romy se sube con la bandera y cargan juntos.
export default {
  id: 'romy',
  name: 'Romy',
  tagline: '¡A galope y sin frenos!',
  color: '#b08d57',
  groups: ['minaya'],
  head: {
    type: 'drawn',
    size: 1,
    art: {
      skin: '#e9ad85', hair: 'tousled', hairColor: '#2b1c15', hairColor2: '#6a4a36', brows: '#24150f', eye: '#3c2415',
      eyeSize: 0.86, brow: 'soft', smile: 'teeth', mustacheColor: '#33221a', goateeColor: 'rgba(40,26,18,0.55)',
      stubbleColor: 'rgba(45,28,20,0.16)', extra: ['thickBrows', 'stubble', 'goatee', 'thinMustache', 'hoop'],
    },
  },
  body: {
    shirt: '#2a2c35', shorts: '#2a2c35', skin: '#e9ad85', gloves: '#e9ad85', shoes: '#f4f6f8',
    detail: 'trackJacket', detailColor: '#ffc93c', tracksuit: '#ffffff', scale: 1.08, build: 'normal', legs: 2.3,
  },
  stats: { health: 165, speed: 1, jump: 0.96, power: 1.16, weight: 1.1 },
  finisher: { type: 'military', name: 'Servicio militar', combo: ['kick', 'punch', 'special'] },
  entrance: 'bullRide',
  special: {
    name: '¡La caballería!',
    description: 'Santi llega a caballo, Romy se sube con la bandera y cargan juntos.',
    type: 'cavalry',
    damage: 21,
    cooldown: 8,
    params: { say: '¡SANTI, A MÍ!', startup: 0.8, speed: 640, duration: 1.25, recovery: 0.35, behind: 330, reach: 96 },
    fx: { color: '#d62828', color2: '#ffc300', text: '¡POR ESPAÑA!' },
    ai: { min: 110, max: 800 },
  },
};
