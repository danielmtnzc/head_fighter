// Ficha del jugador en el título (monedas y racha) y pantalla de estadísticas.
import * as progreso from '../progreso.js';
import { drawHead } from '../characters/heads.js';
import { xpNeeded } from '../coleccion.js';
import * as esc from '../escalera.js';
import { tr, num } from '../i18n/index.js';

export const FLAME_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="fl-out" d="M12 1c.5 3.5 6 6.5 6 12.5a6 6 0 0 1-12 0c0-2.6 1.4-4.2 2.6-5.6.2 1.9 1 3.1 2.1 3.6C10.4 8.2 11 4.5 12 1z"/><path class="fl-in" d="M12 11.5c1.5 1.4 2.8 2.8 2.8 4.7a2.8 2.8 0 0 1-5.6 0c0-1.4 1-2.4 1.7-3.1.2.8.6 1.3 1.1 1.5-.2-1-.1-2 0-3.1z"/></svg>';
/** Bandera: los puntos de camino (el trofeo queda para los trofeos online). */
export const PATH_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2h2.5v1H20l-3.5 5L20 13H7.5v9H5z"/></svg>';
export const TROPHY_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v2h3.5v2.5A4.5 4.5 0 0 1 16.3 12a5 5 0 0 1-3.3 2.8V18h3v3H8v-3h3v-3.2A5 5 0 0 1 7.7 12 4.5 4.5 0 0 1 3.5 7.5V5H7zM5.5 7v.5a2.5 2.5 0 0 0 1.8 2.4A9 9 0 0 1 7 7zm13 0H17a9 9 0 0 1-.3 2.9 2.5 2.5 0 0 0 1.8-2.4z"/></svg>';

const CHART_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21V3h2.5v15.5H21V21zM7.5 16v-5H11v5zm5 0V6H16v10zm5 0v-7H21v7z"/></svg>';
const STAR_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 3 6.4 7 .8-5.2 4.8 1.4 7L12 17.4 5.8 21l1.4-7L2 9.2l7-.8z"/></svg>';
const BOLT_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 1 4 14h6l-1 9 11-14h-7z"/></svg>';
const LEVELS = [tr('progreso.dificultad.facil'), tr('progreso.dificultad.normal'), tr('progreso.dificultad.dificil')];
const pct = (w, p) => (p ? `${Math.round((100 * w) / p)} %` : '—');

/** Cabecera del título: ficha (nivel, XP, racha: la mayor de local y online) y monedas aparte. */
export function renderWallet(el = document.getElementById('btn-stats')) {
  const d = progreso.get();
  if (!el.dataset.built) {
    el.dataset.built = '1';
    el.innerHTML = `<span class="w-level"><b></b></span><span class="w-xp"><span class="w-row"><small class="w-name">${tr('progreso.stats.nivelSolo')}</small><span class="w-streak">${FLAME_SVG}<b></b></span></span><i><em></em></i><small class="w-num"></small></span>
      <span class="w-trophy">${CHART_SVG}</span>`;
  }
  el.querySelector('.w-level b').textContent = d.nivel;
  el.querySelector('.w-xp em').style.width = `${Math.min(100, (100 * d.xp) / xpNeeded(d.nivel))}%`;
  el.querySelector('.w-num').textContent = tr('progreso.stats.xp', { xp: d.xp, total: xpNeeded(d.nivel) });
  const coins = document.querySelector('#btn-coins b');
  if (coins) coins.textContent = num(d.monedas);
  const streak = Math.max(d.racha.local.actual, d.racha.online.actual);
  el.querySelector('.w-streak').classList.toggle('hidden', streak < 2);
  el.querySelector('.w-streak b').textContent = streak;
}

/** Botón del camino en el inicio: cuenta, arena más alta y aviso si hay premios por cobrar. */
export function renderRoadChip(el = document.getElementById('btn-road')) {
  const d = progreso.get();
  const open = esc.arenas();
  const pending = esc.pendingRoad() + esc.pendingPass();
  el.innerHTML = `<span class="rc-ico">${PATH_SVG}</span><span class="rc-txt"><b>${num(d.trofeos)}</b><small>${esc.arenaName(open.at(-1))}</small></span>${pending ? `<i class="dot">${pending}</i>` : ''}`;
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
    this.root.querySelector('.st-wallet').innerHTML = `<i class="coin"></i><b>${num(d.monedas)}</b>`;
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
    note.textContent = progreso.isPersistent() ? '' : tr('progreso.stats.noGuarda');
  }

  empty() {
    return `<canvas class="st-face" width="160" height="160"></canvas>
      <h3>${tr('progreso.stats.vacioTitulo')}</h3>
      <p>${tr('progreso.stats.vacioTexto')}</p>
      ${this.playButton(tr('progreso.stats.hookPrimero'))}`;
  }

  playButton(hook) {
    return `<button class="st-play" data-play="1"><b>${tr('progreso.stats.jugar')}</b><small>${hook}</small></button>`;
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
      ? tr('progreso.stats.rachaEmpieza')
      : now >= best
        ? tr('progreso.stats.rachaRecord')
        : tr('progreso.stats.rachaFaltan', { n: need, best });
    const prize = esc.CAMINO.find((t) => t.trofeos > d.trofeosMax);
    const prizeGoal = prize ? tr('progreso.stats.premioSiguiente', { n: prize.trofeos - d.trofeos }) : tr('progreso.stats.caminoCompleto');
    const xp = xpNeeded(d.nivel);
    // el gancho del botón: lo que tienes más a mano
    const hook = best && now && now < best ? tr('progreso.stats.hookRecord') : prize ? tr('progreso.stats.hookPremio') : tr('progreso.stats.hookVictoria');
    const card = (cls, icon, value, label, goal) =>
      `<div class="st-big ${cls}"><span class="st-mark">${icon}</span><b class="st-num">${value}</b><span>${label}</span><small>${goal}</small></div>`;
    const medal = (cls, icon, label, n) =>
      `<div class="st-medal ${cls}">${icon}<b>${num(n)}</b><span>${label}</span></div>`;
    const ring = (cls, w, p, label) =>
      `<div class="st-diff ${cls}"><div class="st-ring" style="--p:${p ? (100 * w) / p : 0}"><b>${pct(w, p)}</b></div><span>${label}</span><small>${tr('progreso.stats.de', { a: num(w), b: num(p) })}</small></div>`;
    const end = (n) => (o.partidas ? (100 * n) / o.partidas : 0);

    return `<div class="st-hero" style="--pc:${fav.color}">
        <div class="st-stage"><canvas class="st-face" width="160" height="160"></canvas></div>
        <b>${fav.name}</b>
        <span>${tr('progreso.stats.nivel', { n: d.nivel })}</span>
        <i><em style="width:${Math.min(100, (100 * d.xp) / xp)}%"></em></i>
        <small>${tr('progreso.stats.xpArena', { xp: d.xp, total: xp, arena: esc.arenaName(esc.arenas().at(-1)) })}</small>
      </div>
      <div class="st-top">
        ${card('wins', STAR_SVG, pct(wins, played), tr('progreso.stats.victorias'), tr('progreso.stats.combates', { a: num(wins), b: num(played) }))}
        ${card('fire', FLAME_SVG, now, tr('progreso.stats.racha'), streakGoal)}
        ${card('cup', PATH_SVG, num(d.trofeos), tr('progreso.stats.camino'), prizeGoal)}
      </div>
      <div class="st-mid">
        <div class="st-panel cpu"><h3>${tr('progreso.stats.contraCpu')}</h3>
          <div class="st-rings">${d.local.porNivel.map((l, i) => ring(['easy', 'mid', 'hard'][i], l.victorias, l.partidas, LEVELS[i])).join('')}</div>
        </div>
        <div class="st-panel"><h3>${tr('progreso.stats.online')}</h3>
          ${
            o.partidas
              ? `<div class="st-online"><div class="st-ring split" style="--w:${end(o.victorias)};--t:${end(o.victorias + o.empates)}"><b>${pct(o.victorias, o.partidas)}</b></div>
            <ul><li class="win"><b>${num(o.victorias)}</b>${tr('progreso.stats.ganados')}</li><li class="tie"><b>${num(o.empates)}</b>${tr('progreso.stats.empates')}</li><li class="loss"><b>${num(o.derrotas)}</b>${tr('progreso.stats.perdidos')}</li></ul></div>${o.abandonos ? `<p class="st-note">${tr('progreso.stats.abandonos', { n: o.abandonos })}</p>` : ''}`
              : `<p class="st-note">${tr('progreso.stats.sinOnline')}</p>`
          }
        </div>
        <div class="st-medals">
          ${medal('ko', BOLT_SVG, tr('progreso.stats.remates'), d.local.remates + o.remates)}
          ${medal('perf', STAR_SVG, tr('progreso.stats.perfectas'), d.local.perfectas + o.perfectas)}
          ${medal('gold', '<i class="coin"></i>', tr('progreso.stats.ganadas'), d.monedasTotal)}
        </div>
      </div>
      <div class="st-foot">
        <div class="st-podium">${mine
          .map(
            (c, i) => `<button class="st-char${i === 0 ? ' fav' : ''}" data-char="${c.i}" style="--pc:${c.cfg.color}">
          <em>${i + 1}</em><canvas width="160" height="160"></canvas>
          <div><b>${c.cfg.name}</b><span>${tr('progreso.stats.victoriasCorto', { n: c.victorias, p: pct(c.victorias, c.partidas) })}</span></div></button>`,
          )
          .join('')}</div>
        ${this.playButton(hook)}
      </div>`;
  }
}
