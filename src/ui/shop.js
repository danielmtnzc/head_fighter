// Pantalla «Tienda»: ofertas del día (cambian a medianoche) y monedas gratis con anuncio.
import * as tienda from '../tienda.js';
import * as col from '../coleccion.js';
import * as progreso from '../progreso.js';
import { canShowAd, showAd } from '../ads.js';
import { getCharacter } from '../characters/roster.js';
import { drawHead } from '../characters/heads.js';
import { sfx } from '../engine/audio.js';
import { chestHTML, openChest } from './chests.js';
import { toast, adLabel } from './modal.js';

const fmt = (n) => n.toLocaleString('es-ES');

export class ShopScreen {
  constructor(onChange) {
    this.root = document.getElementById('screen-shop');
    this.onChange = onChange;
    this.root.addEventListener('click', async (e) => {
      const b = e.target.closest('button[data-buy]');
      if (!b) return;
      sfx.select();
      if (b.dataset.buy === 'gratis') {
        if (await showAd('tienda')) {
          tienda.freeCoins();
          toast(`+${tienda.FREE_COINS} monedas`, 'gold');
        }
      } else {
        const r = tienda.buyOffer(b.dataset.buy);
        if (r.error) toast(r.error, 'bad');
        else if (r.cofre) openChest(r.cofre, () => this.refresh());
        else toast('¡Comprado!', 'gold');
      }
      this.refresh();
    });
  }

  refresh() {
    this.render();
    this.onChange?.();
  }

  render() {
    const d = progreso.get();
    this.root.querySelector('.sh-wallet').innerHTML = `<i class="coin"></i><b>${fmt(d.monedas)}</b>`;
    const now = new Date();
    const mins = 24 * 60 - (now.getHours() * 60 + now.getMinutes());
    this.root.querySelector('.sh-reset').textContent = `Nuevas ofertas en ${Math.floor(mins / 60)} h ${mins % 60} min`;
    const cards = tienda.offers().map((o) => {
      let art = '';
      if (o.tipo === 'cofre') art = chestHTML(o.cofre, 7);
      else if (o.tipo === 'atuendo') {
        const a = col.ATUENDOS.find((x) => x.id === o.atuendo);
        art = `<span class="sw big" style="--a:${a.body.shirt};--b:${a.body.shorts};--d:${a.body.detailColor};--e:${a.body.shoes}"></span>`;
      } else if (o.tipo === 'accesorio') art = '<span class="rd-ico acc big">★</span>';
      if (o.char) art += `<canvas width="140" height="140" data-id="${o.char}"></canvas>`;
      return `<div class="sh-card t-${o.tipo} ${o.comprado ? 'sold' : ''}">
        ${o.antes ? `<span class="sh-off">-${Math.round(100 - (100 * o.precio) / o.antes)}%</span>` : ''}
        <div class="sh-art">${art}</div><b>${o.titulo}</b><small>${o.sub}</small>
        ${o.comprado ? '<span class="sh-sold">VENDIDO</span>' : `<button class="btn-big" data-buy="${o.id}"><i class="coin"></i>${fmt(o.precio)}${o.antes ? ` <s>${fmt(o.antes)}</s>` : ''}</button>`}
      </div>`;
    });
    const free = canShowAd('tienda')
      ? `<div class="sh-card t-gratis"><div class="sh-art"><i class="coin huge"></i></div><b>${tienda.FREE_COINS} monedas</b><small>regalo del día</small><button class="btn-ad" data-buy="gratis">${adLabel('GRATIS')}</button></div>`
      : '';
    const grid = this.root.querySelector('.sh-grid');
    grid.innerHTML = cards.join('') + free;
    grid.querySelectorAll('canvas').forEach((cv) => {
      const c = cv.getContext('2d');
      c.translate(70, 78);
      drawHead(c, getCharacter(cv.dataset.id), 46, 'win', 0, 1);
    });
  }
}
