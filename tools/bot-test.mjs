// Prueba del rival bot sin navegador: node tools/bot-test.mjs
import { BotGame } from '../src/net/bot.js';

const DT = 1 / 60;
let failures = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FALLO'} ${name}${ok ? '' : ` ${detail}`}`);
};
const stage = { drawBackground() {}, drawFloor() {} };
const idle = { poll: () => ({ x: 0, jump: false, punch: false, kick: false, special: false }) };

/** Partida contra el bot, apuntando las pantallas que pide. */
function game(from) {
  const log = [];
  const g = new BotGame({
    controller: idle,
    matchOpts: () => ({ stage, silent: true }),
    pickFor: (side) => side,
    from,
    on: { screen: (s) => log.push(s), change: () => {}, end: (code) => log.push(`fin:${code}`) },
  });
  g.log = log;
  g.time = 0;
  /** Deja pasar el tiempo hasta que se cumpla la condición; false si no llega. */
  g.until = (done, max = 200) => {
    for (const start = g.time; g.time - start < max; g.time += DT) {
      if (done()) return true;
      g.update(DT);
    }
    return done();
  };
  return g;
}

/** Hasta el primer resultado, con el jugador quieto. */
function toResult(g) {
  g.toggleReady();
  g.until(() => g.phase === 'vs');
  g.ready();
  return g.until(() => g.phase === 'result');
}

const readyTimes = [];
const outcomes = { revancha: 0, cambia: 0, 'se va': 0 };
const delays = [];
const levels = new Set();
let finished = 0;
let beaten = 0;
for (let i = 0; i < 150; i++) {
  const g = game();
  levels.add(g.level);
  g.until(() => g.rivalReady, 12);
  readyTimes.push(g.time);
  if (!toResult(g)) continue;
  finished++;
  if (g.verdict.winner === 1 - g.side) beaten++;
  const at = g.time;
  g.until(() => g.rivalWantsRematch || g.closed || g.phase === 'select', 10);
  delays.push(g.time - at);
  outcomes[g.closed ? 'se va' : g.phase === 'select' ? 'cambia' : 'revancha']++;
}
const range = (list) => `${Math.min(...list).toFixed(2)}-${Math.max(...list).toFixed(2)} s`;
check('marca «listo» entre 3 y 9 s', Math.min(...readyTimes) >= 2.9 && Math.max(...readyTimes) <= 9.1, range(readyTimes));
check('todos los combates terminan', finished === 150, `${finished}`);
check('usa los tres niveles', levels.size === 3);
check('el bot gana a un jugador quieto', beaten > 140, `${beaten}`);
check('decide entre 1,5 y 4 s', Math.min(...delays) >= 1.4 && Math.max(...delays) <= 4.1, range(delays));
check('a veces repite, a veces cambia y a veces se va', Object.values(outcomes).every((n) => n > 5), JSON.stringify(outcomes));
console.log('     tras el combate:', JSON.stringify(outcomes));

const waiting = game();
waiting.until(() => waiting.closed, 70);
check('si no marcas «listo», se va a los 60 s', waiting.closed && waiting.log.includes('fin:adios') && waiting.time > 59, `${waiting.time}`);

const inherited = game({ side: 1, pick: 3, rivalPick: 2, ready: true });
check('hereda lo elegido', inherited.side === 1 && inherited.selection.picks[1] === 3 && inherited.selection.picks[0] === 2 && inherited.isReady);
check('y empieza cuando él marca «listo»', inherited.until(() => inherited.phase === 'vs', 10));
check('con los luchadores elegidos', inherited.match.fighters[1].cfg !== inherited.match.fighters[0].cfg);

// pedir revancha: contesta pronto, con combate nuevo o yéndose
let again = 0;
let gone = 0;
let slow = 0;
for (let i = 0; i < 60; i++) {
  const g = game();
  toResult(g);
  const at = g.time;
  g.rematch();
  g.until(() => g.phase !== 'result' || g.closed, 10);
  if (g.time - at > 3.1) slow++;
  if (g.phase === 'vs') again++;
  else if (g.closed) gone++;
}
check('a la revancha contesta en menos de 3 s', slow === 0 && again > 10 && gone > 5, `lentas ${slow}, sí ${again}, no ${gone}`);

// sin hacer nada en el resultado, el bot acaba yéndose
let allLeft = true;
for (let i = 0; i < 20; i++) {
  const g = game();
  toResult(g);
  // «cambiar luchadores» lleva a la selección, donde se va a los 60 s
  g.until(() => g.closed, 90);
  allLeft &&= g.closed;
}
check('si no respondes, se va', allLeft);

const changer = game();
toResult(changer);
changer.change();
check('«cambiar luchadores» vuelve a la selección', changer.phase === 'select' && !changer.rivalReady && changer.log.at(-1) === 'select');

// fuera de la app
const realNow = Date.now;
let now = realNow();
Date.now = () => now;
const away = (g, seconds) => {
  g.setHidden(true);
  now += seconds * 1000;
  g.setHidden(false);
};
const fighting = game();
fighting.toggleReady();
fighting.until(() => fighting.phase === 'vs');
fighting.ready();
fighting.until(() => fighting.match.phase === 'fight');
away(fighting, 10);
check('10 s fuera no cuentan', fighting.phase === 'fight');
away(fighting, 31);
check('30 s fuera en combate es derrota', fighting.verdict?.reason === 'abandono' && fighting.verdict.winner === 1 - fighting.side);
const frame = fighting.match.frame;
fighting.until(() => false, 1);
check('y el combate abandonado se detiene', fighting.match.frame === frame);
const absent = game();
away(absent, 31);
check('30 s fuera en la selección: el rival se va', absent.closed && absent.log.includes('fin:adios'));
Date.now = realNow;

const left = game();
left.leave();
left.until(() => false, 70);
check('al salir no vuelve a avisar', left.log.length === 0);

console.log(failures ? `${failures} FALLOS` : 'OK');
process.exit(failures ? 1 : 0);
