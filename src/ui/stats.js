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
  /** @param roster lista de personajes (para nombres, colores y cabezas) */
  constructor(roster) {
    this.roster = roster;
    this.root = document.getElementById('screen-stats');
  }

  render() {
    const d = progreso.get();
    const all = (k) => d.local[k] + d.online[k];
    const played = all('partidas');
    const wins = all('victorias');
    const best = Math.max(d.racha.local.mejor, d.racha.online.mejor);
    const now = Math.max(d.racha.local.actual, d.racha.online.actual);
    const card = (label, value, extra = '', cls = '') =>
      `<div class="st-card ${cls}"><b>${value}</b><span>${label}</span>${extra ? `<small>${extra}</small>` : ''}</div>`;
    this.root.querySelector('.st-wallet').innerHTML = `<i class="coin"></i><b>${fmt(d.monedas)}</b>`;
    this.root.querySelector('.st-cards').innerHTML = [
      card('COMBATES', fmt(played)),
      card('VICTORIAS', fmt(wins), pct(wins, played)),
      card('RACHA', `${FLAME_SVG}${now}`, `mejor: ${best}`, 'fire'),
      card('REMATES', fmt(all('remates'))),
      card('PERFECTAS', fmt(all('perfectas'))),
      card('MONEDAS GANADAS', fmt(d.monedasTotal), '', 'gold'),
    ].join('');

    const row = (cells, cls = '') => `<tr class="${cls}">${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
    const head = (cells) => `<tr>${cells.map((c) => `<th>${c}</th>`).join('')}</tr>`;
    this.root.querySelector('.st-panel.cpu').innerHTML = `<h3>CONTRA LA CPU</h3><table>
      ${head(['', 'COMBATES', 'VICTORIAS', '%'])}
      ${d.local.porNivel.map((l, i) => row([LEVELS[i], fmt(l.partidas), fmt(l.victorias), pct(l.victorias, l.partidas)])).join('')}
      ${row([`${FLAME_SVG} RACHA`, d.racha.local.actual, `mejor ${d.racha.local.mejor}`, ''], 'streak')}
    </table>`;
    const o = d.online;
    this.root.querySelector('.st-panel.online').innerHTML = `<h3>ONLINE</h3><table>
      ${head(['COMBATES', 'GANADOS', 'PERDIDOS', 'EMPATES'])}
      ${row([fmt(o.partidas), fmt(o.victorias), fmt(o.derrotas), fmt(o.empates)])}
      ${row([`${FLAME_SVG} RACHA`, d.racha.online.actual, `mejor ${d.racha.online.mejor}`, `${pct(o.victorias, o.partidas)}`], 'streak')}
    </table>
    ${o.abandonos ? `<p class="st-note">Abandonos: ${o.abandonos}</p>` : ''}`;

    // luchadores más usados
    const mine = Object.entries(d.personajes)
      .map(([id, s]) => ({ cfg: this.roster.find((c) => c.id === id), ...s }))
      .filter((c) => c.cfg && c.partidas)
      .sort((a, b) => b.partidas - a.partidas || b.victorias - a.victorias)
      .slice(0, 6);
    const chars = this.root.querySelector('.st-chars');
    chars.innerHTML = `<h3>TUS LUCHADORES</h3><div class="st-row">${
      mine.length
        ? mine
            .map(
              (c, i) => `<div class="st-char${i === 0 ? ' fav' : ''}" style="--pc:${c.cfg.color}">
          <canvas width="160" height="160"></canvas>
          <div><b>${c.cfg.name}</b><span>${c.victorias} V · ${pct(c.victorias, c.partidas)}</span>
          <i><em style="width:${(100 * c.victorias) / c.partidas}%"></em></i></div></div>`,
            )
            .join('')
        : '<p class="st-empty">Juega un combate y aquí saldrán tus favoritos.</p>'
    }</div>`;
    chars.querySelectorAll('canvas').forEach((cv, i) => {
      const c = cv.getContext('2d');
      c.translate(80, 90);
      drawHead(c, mine[i].cfg, 54, i === 0 ? 'win' : 'idle', 0, 1);
    });
    const note = this.root.querySelector('.st-save');
    note.textContent = progreso.isPersistent() ? '' : 'Este navegador no deja guardar: el progreso se perderá al cerrar.';
  }
}
