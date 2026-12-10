// Vista previa de una entrada a pantalla completa: la misma presentación del combate (Intro), pero
// solo el turno de tu luchador, para saber qué se compra. Solo imagen y sonido.
import { Intro } from '../entrances/intro.js';
import { SEG } from '../entrances/base.js';
import { Fighter } from '../characters/fighter.js';
import { STAGES } from '../stages/index.js';
import { VIEW_H } from '../config.js';
import { tr } from '../i18n/index.js';

export function previewEntrance(cfg, name) {
  const el = document.createElement('div');
  el.className = 'ent-preview';
  el.innerHTML = `<canvas></canvas><b class="ent-name">${tr('luchadores.entradaN', { nombre: name })}</b><div class="ent-bar">
    <button class="btn-big ent-again" data-act="again">↻ ${tr('luchadores.repetir')}</button><button class="btn-big" data-act="close">✕ ${tr('comun.cerrar')}</button></div>`;
  document.body.appendChild(el);
  const canvas = el.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  const scale = canvas.height / VIEW_H;
  const view = { w: canvas.width / scale, h: VIEW_H, scale, groundY: VIEW_H * 0.8 };
  const match = { fighters: [new Fighter(cfg, 0), new Fighter(cfg, 1)], stage: STAGES[0], elapsed: 0 };
  let intro;
  let last = 0;
  let raf = 0;
  const start = () => {
    intro = new Intro(match, view);
  };
  const frame = (now) => {
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    // se queda en el último fotograma del turno: el rival no llega a salir
    if (intro.t < SEG) intro.update(Math.min(dt, SEG - intro.t));
    ctx.setTransform(view.scale, 0, 0, view.scale, 0, 0);
    intro.draw(ctx, view);
    raf = requestAnimationFrame(frame);
  };
  el.addEventListener('click', (e) => {
    const act = e.target.closest('button')?.dataset.act;
    if (act === 'again') start();
    if (act === 'close') {
      cancelAnimationFrame(raf);
      el.remove();
    }
  });
  start();
  raf = requestAnimationFrame(frame);
}
