// ARI — media, ligera y fuerte; estudia medicina, muy sargenta y fan de los bichitos amarillos.
// Caricatura dibujada. Especial: llama a la camilla de urgencias, que atropella al rival.
export default {
  id: 'ara',
  name: 'Ari',
  tagline: '¡Firmes o te pongo la vía!',
  color: '#ffb703',
  groups: ['minaya'],
  head: {
    type: 'drawn',
    size: 1,
    art: {
      skin: '#f0bb95', hair: 'balayage', hairColor: '#4e3020', hairColor2: '#c99c62', brows: '#53341f', eye: '#8a5a24',
      wide: 0.93, eyeSize: 0.96, brow: 'soft', lipColor: '#c8656a', extra: ['lashes'],
    },
  },
  body: {
    shirt: '#666b78', shorts: '#33405c', skin: '#f0bb95', gloves: '#f0bb95', shoes: '#f4f6f8',
    detail: 'ringChain', detailColor: '#ffd23f', scale: 1, build: 'fuerte', legs: 1,
  },
  stats: { health: 160, speed: 1.04, jump: 1.02, power: 1.15, weight: 0.95 },
  finisher: { type: 'yellowSerum', name: 'Suero amarillo', combo: ['punch', 'special', 'kick'] },
  entrance: 'ambulance',
  special: {
    name: '¡Camilla de urgencias!',
    description: 'Su camilla de urgencias arrolla al rival.',
    type: 'stretcher',
    damage: 21,
    cooldown: 8,
    params: { say: '¡PACIENTE, A LA CAMILLA!', startup: 0.55, recovery: 0.3, speed: 660, behind: 250 },
    fx: { color: '#ffb703', color2: '#fff3a8', text: '¡INGRESADO!' },
    ai: { min: 100, max: 800 },
  },
};
