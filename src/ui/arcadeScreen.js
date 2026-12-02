// Pantalla del arcade: la escalera de rivales con El Buitre arriba del todo.
import * as arcade from '../arcade.js';
import * as col from '../coleccion.js';
import * as progreso from '../progreso.js';
import { drawHead } from '../characters/heads.js';
import { sfx } from '../engine/audio.js';

const LEVELS = ['FÁCIL', 'NORMAL', 'DIFÍCIL'];

export class ArcadeScreen {
  constructor(roster) {
    this.roster = roster;
    this.root = document.getElementById('screen-arcade');
    this.ladder = this.root.querySelector('.ar-ladder');
    this.picks = this.root.querySelector('.ar-picks');
    this.picks.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-i]');
      if (!b) return;
      sfx.select();
      arcade.startRun(this.roster[Number(b.dataset.i)]);
      this.render();
    });
  }

  /** Empieza una escalera nueva con este luchador (si se puede usar) y la enseña. */
  openNew(cfg) {
    const me = cfg && col.canPlay(cfg.id) ? cfg : this.roster.find((c) => col.canPlay(c.id));
    arcade.startRun(me);
    this.render();
  }

  render() {
    const run = arcade.current();
    if (!run) return;
    const d = progreso.get();
    const boss = arcade.isBoss();
    this.root.querySelector('.ar-title').innerHTML = boss
      ? '<span class="ar-boss-title">¡EL JEFE!</span>'
      : `RIVAL <b>${run.idx + 1}</b>/${run.ladder.length} · ${LEVELS[arcade.level()]}`;
    this.root.querySelector('.ar-best').textContent = d.arcade.completado ? '★ Arcade completado' : d.arcade.mejor ? `Tu récord: rival ${d.arcade.mejor}` : 'Primera vez: cofre épico al vencer al jefe';
    this.ladder.innerHTML = run.ladder
      .map((c, i) => {
        const cls = i < run.idx ? 'beaten' : i === run.idx ? 'now' : 'next';
        return `<div class="rung ${cls} ${i === run.ladder.length - 1 ? 'boss' : ''}" style="--pc:${c.color}">
          <canvas width="200" height="200" data-i="${i}"></canvas>${i < run.idx ? '<b class="ko">K.O.</b>' : ''}<span>${i === run.idx || i === run.ladder.length - 1 ? c.name : i + 1}</span></div>`;
      })
      .join('<i class="ar-step"></i>');
    this.ladder.querySelectorAll('canvas').forEach((cv) => {
      const c = cv.getContext('2d');
      const i = Number(cv.dataset.i);
      c.translate(100, 112);
      drawHead(c, run.ladder[i], i === run.ladder.length - 1 ? 74 : 66, i < run.idx ? 'ko' : i === run.idx ? 'attack' : 'idle', 0, 1);
    });
    // antes del primer combate se puede cambiar de luchador
    const choosing = run.idx === 0;
    this.picks.classList.toggle('hidden', !choosing);
    if (choosing) {
      this.picks.innerHTML = this.roster
        .map((c, i) => (col.canPlay(c.id) ? `<button class="pick ${c === run.me ? 'on' : ''}" style="--pc:${c.color}" data-i="${i}"><canvas width="192" height="192"></canvas></button>` : ''))
        .join('');
      this.picks.querySelectorAll('canvas').forEach((cv) => {
        const c = cv.getContext('2d');
        c.setTransform(2, 0, 0, 2, 0, 0);
        c.translate(46, 54);
        drawHead(c, this.roster[Number(cv.parentElement.dataset.i)], 30, cv.parentElement.classList.contains('on') ? 'win' : 'idle', 0, 1);
      });
    }
    this.root.querySelector('.ar-me').innerHTML = `TÚ: <b style="color:${run.me.color}">${run.me.name}</b>${run.continues < arcade.CONTINUES ? ` · ${run.continues} continuación${run.continues === 1 ? '' : 'es'}` : ''}`;
  }
}
