// Panel de premio en la pantalla de resultado: monedas que suben, desglose, racha, marcador de la
// serie de revanchas y botones de anuncio con recompensa («x2» y «Salvar racha»).
import * as progreso from '../progreso.js';
import { canShowAd, showAd } from '../ads.js';
import { sfx } from '../engine/audio.js';
import { FLAME_SVG, PATH_SVG } from './stats.js';
import { arenaName } from '../escalera.js';
import { chestHTML } from './chests.js';
import { COFRES } from '../coleccion.js';

const $ = (sel) => document.querySelector(sel);

export class RewardPanel {
  constructor() {
    this.panel = $('.res-reward');
    this.series = $('.res-series');
    this.coins = this.panel.querySelector('.rw-coins b');
    this.list = this.panel.querySelector('.rw-list');
    this.streak = this.panel.querySelector('.rw-streak');
    this.btnDouble = $('#btn-ad-double');
    this.btnStreak = $('#btn-ad-streak');
    this.premio = null;
    this.anim = 0;
    this.btnDouble.addEventListener('click', () => this.watch('doblar'));
    this.btnStreak.addEventListener('click', () => this.watch('racha'));
  }

  /**
   * @param premio lo que devuelve progreso.recordMatch (null: combate que no cuenta)
   * @param serie { yo, rival, empates, rivalName } o null
   */
  show(premio, serie) {
    this.premio = premio;
    this.renderSeries(serie);
    this.panel.classList.toggle('hidden', !premio);
    if (!premio) return;
    this.list.innerHTML = premio.abandono
      ? '<span class="rw-chip bad">Abandono: sin monedas</span>'
      : premio.desglose.map((d, i) => `<span class="rw-chip" style="animation-delay:${0.25 + i * 0.12}s">${d.texto} <b>+${d.monedas}</b></span>`).join('');
    // colección: XP, cofre, nivel, maestría y retos
    const extra = [];
    if (premio.trofeos) extra.push(`<span class="rw-chip tro">${PATH_SVG}+${premio.trofeos} · ${premio.trofeosAhora}</span>`);
    if (premio.arenaNueva) extra.push(`<span class="rw-chip gold">¡Arena nueva: ${arenaName(premio.arenaNueva)}!</span>`);
    if (premio.xp) extra.push(`<span class="rw-chip xp">+${premio.xp} XP</span>`);
    if (premio.cofre === 'lleno') extra.push('<span class="rw-chip bad">Huecos de cofre llenos</span>');
    else if (premio.cofre) extra.push(`<span class="rw-chip chest">${chestHTML(premio.cofre, 1.5)} ¡${COFRES[premio.cofre].nombre}!</span>`);
    if (premio.subeNivel) extra.push(`<span class="rw-chip gold">¡Nivel ${premio.subeNivel}!</span>`);
    if (premio.maestria) extra.push(`<span class="rw-chip gold">Maestría ${premio.maestria}</span>`);
    for (const r of premio.retos || []) extra.push(`<span class="rw-chip ad">✓ ${r}</span>`);
    const n = premio.desglose.length;
    this.list.insertAdjacentHTML('beforeend', extra.map((h, i) => h.replace('class="rw-chip', `style="animation-delay:${0.25 + (n + i) * 0.12}s" class="rw-chip`)).join(''));
    this.countUp(0, premio.monedas * (premio.doblado ? 2 : 1));
    this.renderStreak();
    this.renderButtons();
  }

  renderSeries(s) {
    this.series.classList.toggle('hidden', !s || s.yo + s.rival + s.empates < 1);
    if (!s) return;
    this.series.innerHTML = `<span class="s-me"></span><b class="s-score"><em class="${s.yo > s.rival ? 'lead' : ''}">${s.yo}</em>–<em class="${s.rival > s.yo ? 'lead' : ''}">${s.rival}</em></b><span class="s-rival"></span>`;
    // los nombres son de jugadores: como texto, nunca como HTML
    this.series.querySelector('.s-me').textContent = s.meName;
    this.series.querySelector('.s-rival').textContent = s.rivalName;
  }

  renderStreak() {
    const p = this.premio;
    const n = p.rachaSalvada ? p.rachaAntes : p.racha;
    const lost = p.rachaPerdida && !p.rachaSalvada;
    this.streak.classList.toggle('hidden', n < 2 && !lost);
    this.streak.classList.toggle('lost', lost);
    this.streak.innerHTML = lost
      ? `${FLAME_SVG}<b>${p.rachaAntes}</b><span>RACHA PERDIDA</span>`
      : `${FLAME_SVG}<b>${n}</b><span>${p.rachaSalvada ? '¡SALVADA!' : 'EN RACHA'}</span>`;
  }

  renderButtons() {
    const p = this.premio;
    const canDouble = !!p && !p.doblado && p.monedas > 0 && canShowAd('doblar');
    this.btnDouble.classList.toggle('hidden', !canDouble);
    const canSave = !!p && p.rachaPerdida && !p.rachaSalvada && progreso.get().racha[p.modo].actual === 0 && canShowAd('racha');
    this.btnStreak.classList.toggle('hidden', !canSave);
  }

  async watch(point) {
    const p = this.premio;
    if (!p) return;
    const ok = await showAd(point);
    if (p !== this.premio) return; // ya es otro combate
    if (ok && point === 'doblar' && progreso.doubleReward(p)) {
      sfx.select();
      this.list.insertAdjacentHTML('beforeend', '<span class="rw-chip ad">Anuncio <b>x2</b></span>');
      this.countUp(p.monedas, p.monedas * 2);
    }
    if (ok && point === 'racha' && progreso.saveStreak(p)) {
      sfx.select();
      this.renderStreak();
      this.streak.classList.add('saved');
    }
    this.renderButtons();
    this.onChange?.();
  }

  /** Número de monedas que sube con un golpe al final. */
  countUp(from, to) {
    const id = ++this.anim;
    const t0 = performance.now();
    const dur = 500 + Math.min(900, (to - from) * 12);
    this.coins.parentElement.classList.remove('pop');
    const step = (now) => {
      if (id !== this.anim) return;
      const k = Math.min(1, (now - t0) / dur);
      const v = Math.round(from + (to - from) * (1 - (1 - k) ** 3));
      this.coins.textContent = `+${v}`;
      if (k < 1) requestAnimationFrame(step);
      else {
        void this.coins.offsetWidth;
        this.coins.parentElement.classList.add('pop');
      }
    };
    requestAnimationFrame(step);
  }
}
