// Pantalla del arcade: la escalera de rivales con El Buitre arriba del todo.
import * as arcade from '../arcade.js';
import * as col from '../coleccion.js';
import * as progreso from '../progreso.js';
import { drawHead } from '../characters/heads.js';
import { sfx } from '../engine/audio.js';
import { adLabel } from './modal.js';
import { canShowAd } from '../ads.js';

const LEVELS = ['FÁCIL', 'NORMAL', 'DIFÍCIL'];

export class ArcadeScreen {
  constructor(roster) {
    this.roster = roster;
    this.root = document.getElementById('screen-arcade');
    this.ladder = this.root.querySelector('.ar-ladder');
    this.picks = this.root.querySelector('.ar-picks');
    this.asc = this.root.querySelector('.ar-asc');
    this.picks.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-i]');
      if (!b) return;
      sfx.select();
      arcade.startRun(this.roster[Number(b.dataset.i)], arcade.vuelta());
      this.render();
    });
    // ascensión: elegir vuelta antes del primer combate
    this.asc.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-v]');
      if (!b || b.disabled) return;
      sfx.select();
      const run = arcade.current();
      arcade.startRun(run.me, Number(b.dataset.v));
      this.render();
    });
  }

  /** Empieza una escalera nueva con este luchador (si se puede usar), en la vuelta más alta abierta, y la enseña. */
  openNew(cfg) {
    const me = cfg && col.canPlay(cfg.id) ? cfg : this.roster.find((c) => col.canPlay(c.id));
    arcade.startRun(me, arcade.vueltaAbierta());
    this.render();
  }

  /**
   * Selector de vuelta (solo antes del primer combate y con la 2.ª abierta): ⏮ a la 1, ◀ ▶ de una en
   * una y ⏭ a la más alta abierta. Debajo, el tramo de la curva, lo que endurece y la Locura si la hay.
   */
  renderAscension(run) {
    const open = arcade.vueltaAbierta();
    const v = run.vuelta;
    const choosing = !arcade.saved() && open > 1;
    const h = arcade.dureza(v);
    const x = (n) => `×${n.toFixed(n < 10 ? 2 : 1).replace(/\.?0+$/, '').replace('.', ',')}`;
    const tramo = arcade.tramo(v);
    const info = v > 1 ? `<small>Rivales: vida ${x(h.vida)} · pegada ${x(h.pegada)} · CPU difícil · trofeos ${x(h.trofeos)}</small>` : '<small>El arcade de siempre</small>';
    const loc = h.locura ? `<i class="asc-loc" style="--lc:${h.locura.color}">${h.locura.nombre}</i>` : '';
    const btn = (to, label, aria, off) => `<button data-v="${to}" aria-label="${aria}" ${off ? 'disabled' : ''}>${label}</button>`;
    this.asc.classList.toggle('hidden', !(choosing || v > 1));
    this.asc.classList.toggle('locked', !choosing);
    this.asc.dataset.tramo = tramo;
    this.asc.innerHTML = `${choosing ? btn(1, '⏮', 'Primera vuelta', v <= 1) + btn(v - 1, '◀', 'Vuelta anterior', v <= 1) : ''}
      <div class="asc-mid"><b>VUELTA ${v} <em>${tramo}</em>${loc}</b>${info}</div>
      ${choosing ? btn(v + 1, '▶', 'Vuelta siguiente', v >= open) + btn(open, '⏭', 'Vuelta más alta', v >= open) : ''}`;
  }

  render() {
    const run = arcade.current();
    if (!run) return;
    const d = progreso.get();
    const boss = arcade.isBoss();
    this.root.querySelector('.ar-title').innerHTML = boss
      ? '<span class="ar-boss-title">¡EL JEFE!</span>'
      : `RIVAL <b>${run.idx + 1}</b>/${run.ladder.length} · ${LEVELS[arcade.level()]}`;
    const vmax = d.arcade.vueltaMax || 0;
    const best = !d.arcade.completado
      ? d.arcade.mejor ? `Tu récord: rival ${d.arcade.mejor}` : 'Primera vez: cofre épico al vencer al jefe'
      : run.vuelta > vmax ? `Vuelta nueva: ${run.vuelta >= 4 ? 'cofre épico' : 'cofre de oro'} y ${arcade.premioVuelta(run.vuelta, true).monedas} monedas` : `★ Récord: vuelta ${vmax}`;
    this.root.querySelector('.ar-best').textContent = best;
    this.renderAscension(run);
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
    const choosing = !arcade.saved();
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
    // escalera a medias: se puede descartar; si caíste, seguir pide anuncio
    this.root.querySelector('#btn-arcade-reset').classList.toggle('hidden', !arcade.saved());
    const fight = this.root.querySelector('#btn-arcade-fight');
    fight.className = run.caido ? 'btn-ad' : 'btn-big';
    fight.classList.toggle('hidden', run.caido && !canShowAd('continuar'));
    fight.innerHTML = run.caido ? adLabel('SEGUIR') : '¡A PELEAR!';
    this.root.querySelector('.ar-me').innerHTML = `TÚ: <b style="color:${run.me.color}">${run.me.name}</b>${run.continues < arcade.CONTINUES ? ` · ${run.continues} continuación${run.continues === 1 ? '' : 'es'}` : ''}`;
  }
}
