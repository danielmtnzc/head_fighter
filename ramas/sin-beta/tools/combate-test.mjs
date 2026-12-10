// Bloqueo y combos, y duración de combates IA contra IA.   node tools/combate-test.mjs
import { Match } from '../src/engine/match.js';
import { ROSTER } from '../src/characters/roster.js';
import { AIController } from '../src/ai/ai.js';

let failures = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FALLO'} ${name}${ok ? '' : ` ${detail}`}`);
};
const none = { x: 0, jump: false, punch: false, kick: false, special: false };

/** Dos luchadores pegados y peleando; `inputs(tick, match)` → mandos de cada lado. */
function scene(inputs, ticks = 60, gap = 70) {
  const m = new Match({ cfgs: [ROSTER[0], ROSTER[0]], stage: {}, silent: true, seed: 5 });
  m.startCountdown();
  while (m.phase !== 'fight') m.tick([none, none]);
  const [a, b] = m.fighters;
  a.x = -gap / 2;
  b.x = gap / 2;
  const log = [];
  let last = b.hp;
  for (let t = 0; t < ticks; t++) {
    const [x, y] = inputs(t, m);
    m.tick([{ ...none, ...x }, { ...none, ...y }]);
    if (b.hp < last) log.push(Math.round((last - b.hp) * 10) / 10);
    last = b.hp;
  }
  return { m, a, b, log };
}
const back = { x: 1 }; // el de la derecha mira a la izquierda: atrás es +x

const open = scene((t) => [{ punch: t === 0 }, {}]);
const guarded = scene((t) => [{ punch: t === 0 }, back]);
check('el puñetazo entra sin guardia', open.log.length === 1, open.log);
check('bloqueado quita mucho menos', guarded.log.length === 1 && guarded.log[0] < open.log[0] / 3, `${guarded.log} / ${open.log}`);
check('bloqueando no queda aturdido', guarded.b.state === 'idle');

const kicked = scene((t) => [{ kick: t === 0 }, back]);
check('la patada rompe la guardia', kicked.log.length === 1 && kicked.log[0] >= 8, kicked.log);

const combo = scene((t, m) => [{ punch: t === 0 || !!m.fighters[0].action?.chains }, {}], 90);
check('combo de tres puñetazos', combo.log.length === 3, combo.log);
check('cada golpe del combo quita menos', combo.log[0] > combo.log[1] && combo.log[1] > combo.log[2], combo.log);
const mixed = scene((t, m) => [{ punch: t === 0, kick: !!m.fighters[0].action?.chains }, {}], 90);
check('puñetazo y patada enlazan', mixed.log.length === 2, mixed.log);
const blocked = scene((t, m) => [{ punch: t === 0 || !!m.fighters[0].action?.chains }, back], 40);
check('bloqueado no hay combo', blocked.log.length === 1, blocked.log);

// sin enlazar, un puñetazo nuevo nada más acabar el anterior no pilla al rival
const spaced = scene((t) => [{ punch: t === 0 || t === 24 }, {}], 70);
check('puñetazos sueltos seguidos no encadenan', spaced.log.length === 1, spaced.log);

const chip = scene((t, m) => {
  if (t === 0) m.fighters[1].hp = 0.5;
  return [{ punch: t === 0 }, back];
});
check('bloqueando no hay K.O.', chip.b.hp > 0 && chip.b.state !== 'ko', chip.b.hp);

// duración media: cada nivel de IA, con la plantilla entera
for (const level of [0, 1, 2]) {
  let seconds = 0;
  let timeouts = 0;
  const N = ROSTER.length * 3;
  for (let i = 0; i < N; i++) {
    const cfgs = [ROSTER[i % ROSTER.length], ROSTER[(i * 7 + 3) % ROSTER.length]];
    const m = new Match({ cfgs, stage: {}, silent: true, seed: 100 + i, controllers: [new AIController(level), new AIController(level)] });
    m.startCountdown();
    let ticks = 0;
    while (m.phase !== 'over' && ticks < 60 * 150) {
      m.tick(m.fighters.map((f, s) => f.controller.poll(f, m)));
      if (m.phase === 'fight') ticks++;
    }
    seconds += ticks / 60;
    if (m.result?.reason === 'time') timeouts++;
  }
  console.log(`IA nivel ${level}: ${(seconds / N).toFixed(0)} s de media, ${timeouts} de ${N} por tiempo`);
}

console.log(failures ? `\n${failures} fallos` : '\nTodo correcto');
process.exit(failures ? 1 : 0);
