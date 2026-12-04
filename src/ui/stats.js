// Ficha del jugador en el título (monedas y racha) y pantalla de estadísticas.
import * as progreso from '../progreso.js';
import { drawHead } from '../characters/heads.js';
import { xpNeeded } from '../coleccion.js';
import * as esc from '../escalera.js';

export const FLAME_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="fl-out" d="M12 1c.5 3.5 6 6.5 6 12.5a6 6 0 0 1-12 0c0-2.6 1.4-4.2 2.6-5.6.2 1.9 1 3.1 2.1 3.6C10.4 8.2 11 4.5 12 1z"/><path class="fl-in" d="M12 11.5c1.5 1.4 2.8 2.8 2.8 4.7a2.8 2.8 0 0 1-5.6 0c0-1.4 1-2.4 1.7-3.1.2.8.6 1.3 1.1 1.5-.2-1-.1-2 0-3.1z"/></svg>';
export const TROPHY_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v2h3.5v2.5A4.5 4.5 0 0 1 16.3 12a5 5 0 0 1-3.3 2.8V18h3v3H8v-3h3v-3.2A5 5 0 0 1 7.7 12 4.5 4.5 0 0 1 3.5 7.5V5H7zM5.5 7v.5a2.5 2.5 0 0 0 1.8 2.4A9 9 0 0 1 7 7zm13 0H17a9 9 0 0 1-.3 2.9 2.5 2.5 0 0 0 1.8-2.4z"/></svg>';

const CHART_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21V3h2.5v15.5H21V21zM7.5 16v-5H11v5zm5 0V6H16v10zm5 0v-7H21v7z"/></svg>';
const LEVELS = ['FÁCIL', 'NORMAL', 'DIFÍCIL'];
const fmt = (n) => n.toLocaleString('es-ES');
const pct = (w, p) => (p ? `${Math.round((100 * w) / p)} %` : '—');

/** Cabecera del título: ficha (nivel, XP, racha: la mayor de local y online) y monedas aparte. */
export function renderWallet(el = document.getElementById('btn-stats')) {
  const d = progreso.get();
  if (!el.dataset.built) {
    el.dataset.built = '1';
    el.innerHTML = `<span class="w-level"><b></b></span><span class="w-xp"><span class="w-row"><small class="w-name">NIVEL</small><span class="w-streak">${FLAME_SVG}<b></b></span></span><i><em></em></i><small class="w-num"></small></span>
      <span class="w-trophy">${CHART_SVG}</span>`;
  }
  el.querySelector('.w-level b').textContent = d.nivel;
  el.querySelector('.w-xp em').style.width = `${Math.min(100, (100 * d.xp) / xpNeeded(d.nivel))}%`;
  el.querySelector('.w-num').textContent = `${d.xp}/${xpNeeded(d.nivel)} XP`;
  const coins = document.querySelector('#btn-coins b');
  if (coins) coins.textContent = fmt(d.monedas);
  const streak = Math.max(d.racha.local.actual, d.racha.online.actual);
  el.querySelector('.w-streak').classList.toggle('hidden', streak < 2);
  el.querySelector('.w-streak b').textContent = streak;
}

/** Botón de trofeos del inicio: cuenta, arena más alta y aviso si hay premios por cobrar. */
export function renderRoadChip(el = document.getElementById('btn-road')) {
  const d = progreso.get();
  const open = esc.arenas();
  const pending = esc.pendingRoad() + esc.pendingPass();
  el.innerHTML = `<span class="rc-ico">${TROPHY_SVG}</span><span class="rc-txt"><b>${fmt(d.trofeos)}</b><small>${esc.arenaName(open.at(-1))}</small></span>${pending ? `<i class="dot">${pending}</i>` : ''}`;
}

export class StatsScreen {
  /**
   * @param roster lista de personajes (para nombres, colores y cabezas)
   * @param actions { onPlay(), onFighter(índice) }
   */
  constructor(roster, { onPlay, onFighter }) {
    this.roster = roster;
    this.root = document.getElementById('screen-stats');
    this.body = this.root.querySelector('.st-body');
    this.body.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.char) onFighter(Number(b.dataset.char));
      else if (b.dataset.play) onPlay();
    });
  }

  render() {
    const d = progreso.get();
    this.root.querySelector('.st-wallet').innerHTML = `<i class="coin"></i><b>${fmt(d.monedas)}</b>`;
    // luchadores más usados; el primero es tu favorito
    const mine = Object.entries(d.personajes)
      .map(([id, s]) => ({ ...s, i: this.roster.findIndex((c) => c.id === id) }))
      .filter((c) => c.i >= 0 && c.partidas)
      .map((c) => ({ ...c, cfg: this.roster[c.i] }))
      .sort((a, b) => b.partidas - a.partidas || b.victorias - a.victorias)
      .slice(0, 5);
    const played = d.local.partidas + d.online.partidas;
    const fav = mine[0]?.cfg || this.roster.find((c) => c.id === d.inicio) || this.roster[0];
    this.body.classList.toggle('empty', !played);
    this.body.innerHTML = played ? this.full(d, mine, played, fav) : this.empty();
    this.body.scrollTop = 0;
    const heads = [fav, ...(played ? mine.map((c) => c.cfg) : [])];
    this.body.querySelectorAll('canvas').forEach((cv, i) => {
      const c = cv.getContext('2d');
      c.translate(80, 90);
      drawHead(c, heads[i], 54, i < 2 ? 'win' : 'idle', 0, 1);
    });
    const note = this.root.querySelector('.st-save');
    note.textContent = progreso.isPersistent() ? '' : 'Este navegador no deja guardar: el progreso se perderá al cerrar.';
  }

  empty() {
    return `<canvas class="st-face" width="160" height="160"></canvas>
      <h3>AÚN NO HAY NADA QUE CONTAR</h3>
      <p>Juega un combate y aquí verás tus victorias, tu racha y tus favoritos.</p>
      <button class="btn-small st-play" data-play="1">JUGAR</button>`;
  }

  full(d, mine, played, fav) {
    const o = d.online;
    const wins = d.local.victorias + o.victorias;
    const rachas = [d.racha.local, d.racha.online];
    const now = Math.max(...rachas.map((r) => r.actual));
    const best = Math.max(...rachas.map((r) => r.mejor));
    // victorias seguidas que faltan para superar la mejor marca, en el modo que la tenga más a mano
    const need = Math.min(...rachas.map((r) => best - r.actual + 1));
    const streakGoal = !best
      ? 'Gana para empezar una racha'
      : now >= best
        ? '¡Estás en tu récord!'
        : `${need} ${need === 1 ? 'victoria' : 'victorias'} y bates tu récord (${best})`;
    const prize = esc.CAMINO.find((t) => t.trofeos > d.trofeosMax);
    const prizeGoal = prize ? `Siguiente premio a ${fmt(prize.trofeos - d.trofeos)} trofeos` : 'Camino completado';
    const xp = xpNeeded(d.nivel);
    const big = (cls, art, label, goal) =>
      `<div class="st-big ${cls}">${art}<span>${label}</span><small>${goal}</small></div>`;
    const medal = (label, n) => `<span class="st-medal"><b>${fmt(n)}</b>${label}</span>`;
    const bar = (label, w, p) =>
      `<div class="st-bar"><span>${label}</span><i><em style="width:${p ? (100 * w) / p : 0}%"></em></i><b>${pct(w, p)}</b><small>${fmt(w)} de ${fmt(p)}</small></div>`;
    const parts = [
      ['win', 'Ganados', o.victorias],
      ['tie', 'Empates', o.empates],
      ['loss', 'Perdidos', o.derrotas],
    ];

    return `<div class="st-top">
        <div class="st-hero" style="--pc:${fav.color}">
          <canvas class="st-face" width="160" height="160"></canvas>
          <div><b>${fav.name}</b><span>NIVEL ${d.nivel}</span>
            <i><em style="width:${Math.min(100, (100 * d.xp) / xp)}%"></em></i>
            <small>${d.xp}/${xp} XP · ${esc.arenaName(esc.arenas().at(-1))}</small></div>
        </div>
        ${big('wins', `<div class="st-ring" style="--p:${(100 * wins) / played}"><b>${pct(wins, played)}</b></div>`, 'VICTORIAS', `${fmt(wins)} de ${fmt(played)} combates`)}
        ${big('fire', `<b class="st-num">${FLAME_SVG}${now}</b>`, 'RACHA', streakGoal)}
        ${big('cup', `<b class="st-num">${TROPHY_SVG}${fmt(d.trofeos)}</b>`, 'TROFEOS', prizeGoal)}
      </div>
      <div class="st-medals">${medal('REMATES', d.local.remates + o.remates)}${medal('PERFECTAS', d.local.perfectas + o.perfectas)}${medal('MONEDAS GANADAS', d.monedasTotal)}</div>
      <div class="st-panels">
        <div class="st-panel"><h3>CONTRA LA CPU</h3>
          ${d.local.porNivel.map((l, i) => bar(LEVELS[i], l.victorias, l.partidas)).join('')}
        </div>
        <div class="st-panel"><h3>ONLINE</h3>
          <div class="st-stack">${parts.map(([cls, , n]) => (n ? `<em class="${cls}" style="flex:${n}">${fmt(n)}</em>` : '')).join('')}</div>
          <div class="st-legend">${parts.map(([cls, label, n]) => `<span class="${cls}">${label} ${fmt(n)}</span>`).join('')}</div>
          <p class="st-note">${o.partidas ? `${pct(o.victorias, o.partidas)} de victorias en ${fmt(o.partidas)} combates${o.abandonos ? ` · abandonos: ${o.abandonos}` : ''}` : 'Aún no has jugado online.'}</p>
        </div>
      </div>
      <div class="st-podium">${mine
        .map(
          (c, i) => `<button class="st-char${i === 0 ? ' fav' : ''}" data-char="${c.i}" style="--pc:${c.cfg.color}">
          <canvas width="160" height="160"></canvas>
          <div><b>${c.cfg.name}</b><span>${c.victorias} V · ${pct(c.victorias, c.partidas)}</span>
          <i><em style="width:${(100 * c.victorias) / c.partidas}%"></em></i></div></button>`,
        )
        .join('')}</div>`;
  }
}
