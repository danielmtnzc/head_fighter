// Pantalla «Hoy»: Locura del día, tres retos diarios y el cofre de remates.
import * as diario from '../diario.js';
import * as col from '../coleccion.js';
import * as progreso from '../progreso.js';
import { canShowAd, showAd } from '../ads.js';
import { sfx } from '../engine/audio.js';
import { chestHTML, openChest } from './chests.js';
import { toast, adLabel } from './modal.js';
import * as esc from '../escalera.js';
import * as tienda from '../tienda.js';
import { openWheel, canSpin } from './wheel.js';
import { tr } from '../i18n/index.js';

// Icono grande de cada Locura (solo imagen).
const ICONOS = { lunar: '🌙', turbo: '⚡', energia: '🔋', subita: '💀', espejo: '🪞', hielo: '🧊', jamones: '🍖', cabezones: '🎈', ruleta: '🎲' };

// Icono y color de cada reto según su tipo; los de grupo comparten los suyos.
const TIPOS_RETO = {
  ganar3: ['⚔️', '#ff5a6e'], jugar5: ['🥊', '#ff9a3d'], online2: ['🌐', '#7df9ff'], remate: ['💥', '#ff7ad9'],
  perfecta: ['🛡️', '#6fa8ff'], dificil: ['🔥', '#ff7a1a'], arcade3: ['🏆', '#ffd23f'], locura: ['🤪', '#c77dff'],
};
const TIPO_GRUPO = ['👥', '#5ce08a'];

/** Tiempo hasta la medianoche del móvil, que es cuando cambia el día (ver `today` en progreso.js). */
function untilTomorrow() {
  const now = new Date();
  const s = Math.max(0, Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 1000));
  const p = (n) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
}

export class DailyScreen {
  /** @param onPlayMadness abre la selección para jugar la Locura */
  constructor(onPlayMadness, onChange) {
    this.root = document.getElementById('screen-daily');
    this.onPlayMadness = onPlayMadness;
    this.onChange = onChange;
    this.root.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-act]');
      if (b) this.action(b.dataset.act, Number(b.dataset.i));
    });
  }

  /** Cuenta atrás de la cabecera. Se para sola al salir de la pantalla y repinta si cambia el día. */
  tick() {
    clearTimeout(this.timer);
    if (this.day !== progreso.today()) return this.refresh();
    this.root.querySelector('.dy-reset').innerHTML = `<small>${tr('progreso.hoy.nuevosRetos')}</small><b>${untilTomorrow()}</b>`;
    this.timer = setTimeout(() => {
      if (!this.root.classList.contains('hidden')) this.tick();
    }, 1000);
  }

  render() {
    this.day = progreso.today();
    const l = diario.todayMadness();
    const lp = diario.madnessProgress();
    const rem = progreso.get().cofres.remates;
    this.root.querySelector('.dy-madness').style.setProperty('--lc', l.color);
    const ev = esc.todayEvent();
    this.root.querySelector('.dy-madness').innerHTML = `
      <i class="dy-rays" aria-hidden="true"></i>
      <span class="dy-icon" aria-hidden="true">${ICONOS[l.id] ?? '🤪'}</span>
      <span class="dy-kicker">${tr('progreso.hoy.locura')}</span>
      <div class="dy-mad-name">${l.nombre}</div>
      <p>${l.texto}</p>
      ${ev ? `<div class="dy-event" style="--ec:${ev.color}"><b>${ev.nombre}</b><small>${ev.texto}</small></div>` : ''}
      <div class="dy-goal">
        <div class="dy-pips">${Array.from({ length: diario.LOCURA_VICTORIAS }, (_, i) => `<i class="${i < lp.victorias ? 'on' : ''}">${i < lp.victorias ? '★' : i + 1}</i>`).join('')}
          ${chestHTML('oro', 3.6)}</div>
        <span>${tr(lp.cobrado ? 'progreso.hoy.cofreCobrado' : 'progreso.hoy.victoriasCofre', { n: diario.LOCURA_VICTORIAS })}</span>
      </div>
      ${lp.listo ? `<button class="btn-big" data-act="madness-claim">${tr('progreso.hoy.cofreOro')}</button>` : `<button class="btn-big" data-act="madness">${tr('progreso.hoy.aLocura')}</button>`}`;
    this.root.querySelector('.dy-list').innerHTML = diario
      .todayChallenges()
      .map((r, i) => {
        const pct = Math.min(100, (100 * r.n) / r.def.meta);
        const meta = r.def.meta;
        const n = Math.min(r.n, meta);
        const [icono, color] = TIPOS_RETO[r.id] ?? TIPO_GRUPO;
        const quedan = diario.CAMBIOS_POR_RETO - (r.cambios || 0);
        const foot = r.cobrado
          ? `<b class="dy-done">${tr('progreso.hoy.hecho')}</b>`
          : r.hecho
            ? `<button class="btn-big dy-claim" data-act="claim" data-i="${i}">${tr('progreso.hoy.cobrar')}</button>`
            : quedan <= 0
              ? `<small class="dy-nomore">${tr('progreso.hoy.sinCambios')}</small>`
              : canShowAd('reto')
                ? `<button class="btn-ad dy-reroll" data-act="reroll" data-i="${i}">${adLabel(tr('progreso.hoy.cambiar'))}</button>`
                : '';
        return `<div class="dy-card ${r.hecho ? 'ready' : ''} ${r.cobrado ? 'done' : ''}" style="--rc:${color}">
          <div class="dy-art"><i class="dy-halo" aria-hidden="true"></i><span aria-hidden="true">${icono}</span>
            <div class="dy-pay"><b><i class="coin"></i>${r.def.monedas}</b><small>+${diario.XP_RETO} XP</small></div></div>
          <b class="dy-name">${r.def.texto}</b>
          <i class="dy-bar" style="--meta:${meta}"><em style="width:${(100 * n) / meta}%"></em><small>${n}/${meta}</small></i>
          <div class="dy-foot">${foot}</div></div>`;
      })
      .join('');
    const paso = 360 / tienda.RULETA.length;
    this.root.querySelector('.dy-extra').innerHTML =
      `<button class="dy-wheel ${canSpin() ? 'ready' : ''}" data-act="wheel"><span class="dy-wheel-art" aria-hidden="true"><i style="background:conic-gradient(${tienda.RULETA.map((c, i) => `${c.color} ${i * paso}deg ${(i + 1) * paso}deg`).join(', ')})"></i></span><span class="dy-wheel-txt"><b>${tr('progreso.hoy.ruleta')}</b><small>${tienda.freeSpin() ? tr('progreso.hoy.gratis') : canSpin() ? tr('progreso.hoy.conAnuncio') : tr('progreso.hoy.mananaMas')}</small></span></button>`;
    const full = rem >= col.REMATES_COFRE;
    const quedan = col.REMATES_COFRE - rem;
    const fin = this.root.querySelector('.dy-finisher');
    fin.classList.toggle('ready', full);
    fin.style.setProperty('--p', Math.min(1, rem / col.REMATES_COFRE));
    fin.innerHTML = `<i class="dy-fin-rays" aria-hidden="true"></i>
      <span class="dy-fin-art">${chestHTML('oro', 5.4)}</span>
      <div><b>${tr('progreso.hoy.cofreRemates')}</b>
      <span class="dy-slots" aria-hidden="true">${Array.from({ length: col.REMATES_COFRE }, (_, i) => `<i class="${i < rem ? 'on' : ''}">💥</i>`).join('')}</span>
      <small>${full ? tr('progreso.hoy.listoAbrir') : tr('progreso.hoy.faltanRemates', { n: quedan })}</small></div>
      ${full ? `<button class="dy-fin-open" data-act="finisher"><span class="btn-big">${tr('progreso.hoy.abrir')}</span></button>` : ''}`;
    this.tick();
  }

  async action(act, i) {
    sfx.select();
    if (act === 'madness') return this.onPlayMadness();
    if (act === 'wheel') return openWheel(() => this.refresh());
    if (act === 'madness-claim' && diario.claimMadness()) openChest(col.openPrize('oro'), () => this.refresh());
    if (act === 'finisher') openChest(col.openFinisherChest(), () => this.refresh());
    if (act === 'claim') {
      const r = diario.claimChallenge(i);
      if (r) toast(r.subeNivel ? tr('progreso.hoy.cobradoNivel', { n: r.monedas, xp: r.xp, nivel: r.subeNivel }) : tr('progreso.hoy.cobrado', { n: r.monedas, xp: r.xp }));
    }
    if (act === 'reroll' && (await showAd('reto'))) diario.rerollChallenge(i);
    this.refresh();
  }

  refresh() {
    this.render();
    this.onChange?.();
  }
}
