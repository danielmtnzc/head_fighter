// Pantalla «Trofeos»: camino de trofeos con sus premios y arenas, y pase de la temporada.
import * as esc from '../escalera.js';
import * as tienda from '../tienda.js';
import * as progreso from '../progreso.js';
import { sfx } from '../engine/audio.js';
import { chestHTML, openChest } from './chests.js';
import { toast } from './modal.js';
import { TROPHY_SVG } from './stats.js';

const fmt = (n) => n.toLocaleString('es-ES');
const ICON = {
  monedas: () => '<i class="coin"></i>',
  cofre: (p) => chestHTML(p.cofre, 3.4),
  arena: () => '<span class="rd-ico arena">▲</span>',
  personaje: () => '<span class="rd-ico char">☻</span>',
  accesorio: () => '<span class="rd-ico acc">★</span>',
};

export class RoadScreen {
  constructor(onChange) {
    this.root = document.getElementById('screen-road');
    this.onChange = onChange;
    this.tab = 'camino';
    this.root.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-act]');
      if (!b) return;
      sfx.select();
      if (b.dataset.act === 'tab') {
        this.tab = b.dataset.tab;
        return this.render();
      }
      const r = b.dataset.act === 'road' ? tienda.claimRoad() : tienda.claimPass();
      if (!r) return;
      if (r.cofre) openChest(r.cofre, () => this.refresh());
      else toast(r.texto, 'gold');
      this.refresh();
    });
  }

  refresh() {
    this.render();
    this.onChange?.();
  }

  render() {
    const d = progreso.get();
    this.root.querySelector('.rd-now').innerHTML = `<span class="rd-trophy">${TROPHY_SVG}</span><b>${fmt(d.trofeos)}</b><small>récord ${fmt(d.trofeosMax)} · suelo ${fmt(esc.floor())}</small>`;
    this.root.querySelectorAll('.rd-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === this.tab));
    const body = this.root.querySelector('.rd-body');
    if (this.tab === 'camino') body.innerHTML = this.roadHTML(d);
    else body.innerHTML = this.passHTML();
    // la línea dorada llega hasta el último tramo que alcanzan tus trofeos
    const line = body.querySelector('.rd-line');
    if (line) {
      const reached = [...body.querySelectorAll('.rd-node')].filter((n) => Number(n.dataset.t) <= d.trofeos).at(-1);
      const start = body.querySelector('.rd-start');
      const x = (reached || start).offsetLeft + (reached || start).offsetWidth / 2 - line.offsetLeft;
      line.style.width = `${body.querySelector('.rd-track').scrollWidth - 2 * line.offsetLeft}px`;
      line.firstElementChild.style.width = `${Math.max(0, x)}px`;
    }
    // el camino se abre por donde vas
    const now = body.querySelector('.rd-node.next, .rd-node.ready');
    if (now) body.querySelector('.rd-track').scrollLeft = now.offsetLeft - 120;
  }

  roadHTML(d) {
    const nodes = esc.CAMINO.map((t, i) => {
      const got = i < d.camino;
      const ready = !got && d.trofeosMax >= t.trofeos;
      const cls = got ? 'got' : ready ? 'ready' : i === d.camino ? 'next' : '';
      return `<div class="rd-node ${cls} p-${t.premio.tipo}" data-t="${t.trofeos}">
        <span class="rd-at">${fmt(t.trofeos)}</span>
        <div class="rd-prize">${ICON[t.premio.tipo](t.premio)}<small>${tienda.prizeLabel(t.premio)}</small></div>
        ${ready && i === d.camino ? '<button class="btn-big" data-act="road">¡COBRAR!</button>' : got ? '<b class="rd-ok">✓</b>' : ''}
      </div>`;
    });
    return `<div class="rd-track"><div class="rd-line"><em></em></div><div class="rd-start"><b>0</b><small>Azotea · Estadio</small></div>${nodes.join('')}</div>
      <p class="rd-note">Ganar sube trofeos y perder los baja (online ±30/20, contra la CPU según la dificultad, arcade +15 y +40 el jefe). Al llegar a una arena ya no bajas de su marca. Arenas: ${esc.arenas().map(esc.arenaName).join(', ')}.</p>`;
  }

  passHTML() {
    const p = esc.passState();
    const cells = Array.from({ length: esc.PASE_NIVELES }, (_, k) => {
      const n = k + 1;
      const pr = esc.passReward(n);
      const cls = n <= p.cobrados ? 'got' : n <= p.nivel ? 'ready' : '';
      return `<div class="ps-cell ${cls} p-${pr.tipo}"><span>${n}</span>${ICON[pr.tipo](pr)}<small>${tienda.prizeLabel(pr)}</small></div>`;
    }).join('');
    const into = p.nivel >= esc.PASE_NIVELES ? 1 : (p.puntos % esc.PASE_PUNTOS) / esc.PASE_PUNTOS;
    return `<div class="ps-head" style="--sc:${p.color}"><div><b>${p.nombre}</b><small>Temporada ${p.numero} · quedan ${p.diasQuedan} días · los trofeos no se reinician</small></div>
      <div class="ps-level"><span>NIVEL ${p.nivel}/${esc.PASE_NIVELES}</span><i><em style="width:${Math.round(into * 100)}%"></em></i><small>${p.puntos} puntos · ganar +10, jugar +3</small></div>
      ${p.cobrados < p.nivel ? '<button class="btn-big" data-act="pass">¡COBRAR!</button>' : ''}</div>
      <div class="ps-grid">${cells}</div>`;
  }
}
