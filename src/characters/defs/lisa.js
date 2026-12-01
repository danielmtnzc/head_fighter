// LISA — pequeña, ligera y fuerte; dentista, deportista y muy sargenta. Caricatura dibujada.
// Especial: pita, grita y deja al rival haciendo burpees.
export default {
  id: 'lisa',
  name: 'Lisa',
  tagline: 'Sin llorar y sin excusas',
  color: '#14c9b0',
  groups: ['minaya'],
  head: {
    type: 'drawn',
    size: 1,
    art: {
      skin: '#eebd9c', hair: 'long', hairColor: '#8a5434', hairColor2: '#c08a5a', brows: '#6b4128', eye: '#7f9db0',
      wide: 0.93, eyeSize: 1, brow: 'soft', lipColor: '#c96f72', extra: ['lashes', 'studs'],
    },
  },
  body: {
    shirt: '#1d1a22', shorts: '#2b3040', skin: '#eebd9c', gloves: '#eebd9c', shoes: '#f4f6f8',
    detail: 'necklace', detailColor: '#e3e9f0', sleeveless: true, scale: 0.92, build: 'fuerte', legs: 0.85,
  },
  stats: { health: 150, speed: 1.08, jump: 1.05, power: 1.05, weight: 0.95 },
  finisher: { type: 'bootCamp', name: 'Cien burpees', combo: ['jump', 'punch', 'special'] },
  entrance: 'burpeeDrop',
  special: {
    name: '¡Veinte burpees!',
    description: 'Grita como un sargento y pone al rival a hacer burpees.',
    type: 'burpees',
    damage: 24,
    cooldown: 8,
    params: { say: '¡Veinte burpees, YA!', startup: 0.5, recovery: 0.35, speed: 680, burpee: 1.5 },
    fx: { color: '#14c9b0', color2: '#fff3a8', text: '¡SIN LLORAR!' },
    ai: { min: 80, max: 650 },
  },
};
