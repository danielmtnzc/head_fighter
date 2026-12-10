// REMATES: cuando el golpe definitivo deja al rival a 0, este se queda mareado y el
// ganador tiene unos segundos para meter la combinación (¡REMÁTALO!). Si acierta,
// se reproduce la escena del personaje (cfg.finisher.type).
//
// Se activa con Match({ finishers: true }): local, online y bot. Online la ventana es parte de
// la simulación y la duración de cada escena debe ser igual en los dos dispositivos: su `update`
// no puede depender del azar, de la pantalla ni de lo que haga `draw`.
// Una escena es { update(dt) -> true cuando termina, draw(ctx, view) }; la base está en scene.js.
import { FONT, OUTLINE } from '../../config.js';
import { tr } from '../../i18n/index.js';
import blackout from './blackout.js';
import barbecue from './barbecue.js';
import meteor from './meteor.js';
import thousandSlaps from './thousandSlaps.js';
import shootingGallery from './shootingGallery.js';
import openBar from './openBar.js';
import villageBrawl from './villageBrawl.js';
import xray from './xray.js';
import greenTsunami from './greenTsunami.js';
import familyBrawl from './familyBrawl.js';
import lastRound from './lastRound.js';
import badTrip from './badTrip.js';
import humanTower from './humanTower.js';
import kingCloud from './kingCloud.js';
import bootCamp from './bootCamp.js';
import searchIt from './searchIt.js';
import penalty from './penalty.js';
import yellowSerum from './yellowSerum.js';
import military from './military.js';

export const FINISHERS = {
  blackout,
  barbecue,
  meteor,
  thousandSlaps,
  shootingGallery,
  openBar,
  villageBrawl,
  xray,
  greenTsunami,
  familyBrawl,
  lastRound,
  badTrip,
  humanTower,
  kingCloud,
  bootCamp,
  searchIt,
  penalty,
  yellowSerum,
  military,
};

export const FINISH_WINDOW = {
  time: 5, // segundos para meter la combinación
  grace: 0.45, // al principio se ignoran las pulsaciones que venían de la pelea
};

export const DEFAULT_COMBO = ['punch', 'kick', 'special'];

const LABELS = { jump: tr('remate.index.salto'), punch: tr('remate.index.puno'), kick: tr('remate.index.patada'), special: tr('remate.index.especial') };
const COLORS = { jump: '#7df9ff', punch: '#ffd23f', kick: '#ff8a3d', special: '#ff3d5a' };

/** La combinación a meter, con lo ya acertado y el tiempo que queda (espacio de pantalla). */
export function drawPrompt(ctx, view, combo, done, left) {
  const w = 150;
  const h = 56;
  const gap = 18;
  const total = combo.length * w + (combo.length - 1) * gap;
  const x0 = (view.w - total) / 2;
  const y = view.h * 0.25;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  combo.forEach((act, i) => {
    const hit = i < done;
    const next = i === done;
    ctx.save();
    ctx.translate(x0 + i * (w + gap) + w / 2, y);
    if (next) ctx.scale(1.12, 1.12);
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 14);
    ctx.fillStyle = hit ? COLORS[act] : 'rgba(18,8,40,0.85)';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = next ? '#fff' : OUTLINE;
    ctx.stroke();
    ctx.font = `30px ${FONT}`;
    ctx.fillStyle = hit ? OUTLINE : COLORS[act];
    ctx.fillText(LABELS[act], 0, 2);
    ctx.restore();
  });
  // barra de tiempo
  const k = Math.max(0, left / FINISH_WINDOW.time);
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x0 - 3, y + h / 2 + 17, total + 6, 14);
  ctx.fillStyle = k < 0.35 ? '#ff3d5a' : '#fff';
  ctx.fillRect(x0, y + h / 2 + 20, total * k, 8);
  ctx.restore();
}
