// Cofres: dibujo (SVG), fila de huecos del inicio y apertura con premios.
import * as col from '../coleccion.js';
import { canShowAd, showAd } from '../ads.js';
import { getCharacter } from '../characters/roster.js';
import { MIO } from '../characters/custom.js';
import { drawHead } from '../characters/heads.js';
import { sfx, tone, noise } from '../engine/audio.js';
import { toast, adLabel } from './modal.js';
import { tr } from '../i18n/index.js';

const nombreCofre = (tipo) => tr(`tienda.cofre.${tipo}`);
const ATUENDO_NOMBRE = (id) => col.ATUENDOS.find((a) => a.id === id)?.nombre ?? id;

// Cofre en tres cuartos (viewBox recortado al dibujo, 94×74): frente de x=8 a 76, costado hasta 93; la tapa es medio barril.
// Los colores salen de las variables --w* (cuerpo) y --m* (herrajes) de cada tipo en style.css.
const LID = 'M8 45C8 27 12 18 20 15H88C80 18 76 27 76 45Z';
const END = 'M76 45C76 27 80 18 88 15C92 17 93 25 93 37Z';
const lidBand = (x) => `M${x} 45C${x} 27 ${x + 4} 18 ${x + 12} 15h8C${x + 12} 18 ${x + 8} 27 ${x + 8} 45Z`;
const rivets = (pts) => pts.map(([x, y]) => `<circle class="rivet" cx="${x}" cy="${y}" r="1.5"/><circle class="shine" cx="${x - 0.4}" cy="${y - 0.4}" r=".5"/>`).join('');
// montón de monedas que asoma al abrir
const COINS = [[24, 43], [35, 40], [47, 41], [59, 39], [71, 41], [80, 39], [30, 44], [42, 44], [54, 43], [66, 44], [41, 36], [53, 35], [65, 36]]
  .sort((a, b) => a[1] - b[1])
  .map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="3.6"/><path class="shine" d="M${x - 4} ${y - 1}q4-2.5 8 0q-4-1-8 0Z"/>`)
  .join('');
let uid = 0; // los degradados necesitan un id distinto en cada cofre de la página

/** Cofre dibujado en SVG (`size` en rem). */
export const chestHTML = (tipo, size = 6) => {
  const id = `cf${++uid}`;
  const grad = (name, stops, x2 = 0, y2 = 1) =>
    `<linearGradient id="${id}${name}" x2="${x2}" y2="${y2}">${stops.map(([o, c]) => `<stop offset="${o}" style="stop-color:var(${c})"/>`).join('')}</linearGradient>`;
  const w = `url(#${id}w)`;
  const l = `url(#${id}l)`;
  const m = `url(#${id}m)`;
  const gem = tipo === 'oro' || tipo === 'epico';
  return `<div class="chest c-${tipo}" style="--s:${size}rem" aria-hidden="true"><svg viewBox="5 12 94 74">
<defs>${grad('w', [[0, '--w1'], [1, '--w2']])}${grad('l', [[0, '--w2'], [0.35, '--w0'], [1, '--w2']])}${grad('m', [[0, '--m0'], [0.45, '--m1'], [0.55, '--m2'], [1, '--m1']], 1, 1)}</defs>
<ellipse cx="52" cy="80" rx="46" ry="5" fill="#0006"/>
<path class="inside" d="M8 45L25 37H93L76 45Z"/>
<g class="hoard">${COINS}</g>
<g class="body">
<path fill="${w}" d="M8 45H76V80H8Z"/><path fill="${w}" d="M76 45L93 37V70L76 80Z"/><path fill="#0006" d="M76 45L93 37V70L76 80Z"/>
<path class="seam" d="M8 57H76L93 48M8 68H76L93 59"/>
<path class="grain" d="M25 52q8-2 15 0M45 63q9 2 14-1M23 73q7-1 12 1M80 54l9-5M79 70l10-6"/>
<path fill="${m}" d="M15 45h8v35h-8zM61 45h8v35h-8z"/>
<path fill="${m}" d="M8 74H76L93 64V70L76 80H8Z"/>
<path fill="${m}" d="M8 45H76L93 37V43L76 51H8Z"/>
${rivets([[19, 57], [19, 68], [65, 57], [65, 68], [11, 48], [73, 48], [11, 77], [73, 77], [89, 42], [89, 69]])}
</g>
<g class="lid">
<path fill="${l}" d="${LID}"/><path fill="${w}" d="${END}"/><path fill="#0006" d="${END}"/>
<path class="seam" d="M9.5 33H77.5M13 22H81"/>
<path class="grain" d="M27 28q8-2 15 0M44 39q9 2 14-1M39 19q6-1 11 0"/>
<path fill="${m}" d="${lidBand(15)}"/><path fill="${m}" d="${lidBand(56)}"/>
<path fill="${m}" d="M8 40H76V45H8Z"/><path fill="${m}" d="M76 40C79 38 85 34 93 32V37L76 45Z"/>
${rivets([[19.5, 33], [23, 22], [60.5, 33], [64, 22]])}
</g>
<g class="lock"><path fill="${m}" d="M33 43h18v13q0 6-9 9q-9-3-9-9Z"/>
<path class="keyhole" d="M42 49a2.8 2.8 0 0 1 1.5 5.2L45 60h-6l1.500-5.800A2.8 2.8 0 0 1 42 49Z"/>
${gem ? '<path class="gem" d="M42 39l5 5-5 5-5-5Z"/><path class="shine" d="M42 40.500l2 2.500h-3.500Z"/>' : `<path fill="${m}" d="M37 40h10v6H37Z"/>`}</g>
</svg></div>`;
};

/** «1 h 20 min», «12 min», «45 s». */
export function fmtTime(ms) {
  const s = Math.ceil(ms / 1000);
  if (s >= 3600) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return m ? tr('tienda.tiempo.hm', { h, m }) : tr('tienda.tiempo.h', { h });
  }
  if (s >= 60) return tr('tienda.tiempo.min', { n: Math.ceil(s / 60) });
  return tr('tienda.tiempo.s', { n: s });
}

// ------------------------------------------------------------ fila del inicio
export class ChestRow {
  /** @param btn botón del inicio que resume los cofres (icono, estado y aviso); opcional */
  constructor(el, onChange, btn = null) {
    this.el = el;
    this.btn = btn;
    this.onChange = onChange;
    this.sig = '';
    this.sel = null; // hueco que se ve en el panel de detalle
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-slot], button[data-act]');
      if (!b) return;
      sfx.select();
      if (b.dataset.act) this.act(b.dataset.act);
      else this.tap(b.dataset.slot);
    });
  }

  /** Al abrir la hoja: vuelve a elegir sola el cofre más interesante. */
  reset() {
    this.sel = null;
    this.sig = '';
    this.update();
  }

  /** Repinta si algo ha cambiado (se llama cada fotograma con el inicio a la vista). */
  update() {
    const now = Date.now();
    const free = col.freeLeft(now);
    const n = col.slotCount();
    const states = [0, 1, 2, 3].map((i) => col.slotState(i, now));
    // a la izquierda: el que se está abriendo; si no hay, el que se haya tocado (o nada)
    const curso = col.slotState('curso', now);
    const busy = curso.estado !== 'vacio';
    if (busy || (this.sel !== null && !states[this.sel].tipo)) this.sel = null;
    const sig = JSON.stringify([!free, n, this.sel, curso.estado, curso.tipo, states.map((s) => [s.estado, s.tipo]), canShowAd('acelerar')]);
    if (sig !== this.sig) {
      this.sig = sig;
      this.render(free, n, states, curso);
      if (this.btn) this.summary(free, states.slice(0, n), curso);
    }
    this.tick(free, states, n, curso);
  }

  render(free, n, states, curso) {
    const busy = curso.estado !== 'vacio';
    const slot = (s, i) => {
      if (i >= n) return `<button class="slot locked" data-slot="${i}"><i class="padlock" aria-hidden="true"></i><span>${tr('tienda.cofre.nivelHueco', { n: col.NIVEL_HUECO_4 })}</span></button>`;
      if (s.estado === 'vacio') return `<button class="slot empty" data-slot="${i}">${chestHTML('madera', 6)}<span>${tr('tienda.cofre.huecoLibre')}</span></button>`;
      const label = s.estado === 'listo' ? tr('tienda.cofre.abrir') : busy ? tr('tienda.cofre.enCola') : tr('tienda.cofre.empezar');
      return `<button class="slot ${s.estado} t-${s.tipo}${i === this.sel ? ' sel' : ''}" data-slot="${i}" aria-pressed="${i === this.sel}">${chestHTML(s.tipo, 6.8)}<span>${label}</span><small>${nombreCofre(s.tipo)}</small></button>`;
    };
    const shown = busy ? curso : states[this.sel];
    this.el.innerHTML =
      `<div class="chest-detail${shown?.tipo ? '' : ' vacio'}">${this.detail(shown)}</div><div class="chest-side">` +
      `<button class="gift${free ? '' : ' listo'}" data-slot="free">${chestHTML('madera', 4.4)}<b>${tr('tienda.cofre.regaloGratis')}</b><span></span></button>` +
      `<div class="slots">${states.map(slot).join('')}</div></div>`;
  }

  /** Panel del cofre elegido: qué es, qué trae y lo que se puede hacer con él. */
  detail(s) {
    if (!s?.tipo) return `<p>${tr('tienda.cofre.tocaUno')}</p>`;
    const c = col.COFRES[s.tipo];
    const total = fmtTime(c.seg * 1000);
    const buttons = [];
    if (s.estado === 'listo') buttons.push(`<button class="btn-big" data-act="abrir">${tr('tienda.cofre.abrir')}</button>`);
    if (s.estado === 'cerrado') buttons.push(`<button class="btn-big" data-act="empezar">${tr('tienda.cofre.empezarTiempo', { total })}</button>`);
    if (s.estado === 'abriendo' && canShowAd('acelerar')) buttons.push(`<button class="btn-ad" data-act="acelerar">${adLabel(tr('tienda.cofre.menos30'))}</button>`);
    const info = {
      listo: tr('tienda.cofre.listoAbrir'),
      abriendo: `${tr('tienda.cofre.seAbreEn')} <b class="left"></b><i class="bar"><em></em></i>`,
      cerrado: tr('tienda.cofre.tarda', { total }),
    }[s.estado];
    const extra = c.atuendo >= 1 ? `<li class="d-outfit">${tr('tienda.cofre.atuendoSeguro')}</li>` : c.atuendo ? `<li class="d-outfit">${tr('tienda.cofre.atuendoQuiza')}</li>` : '';
    return `<h4>${c.nombre.toUpperCase()}</h4>${chestHTML(s.tipo, 9)}
      <ul><li class="d-coins">${tr('tienda.cofre.monedasRango', { a: c.monedas[0], b: c.monedas[1] })}</li><li>${tr('comun.fichas', { n: c.fichas })}</li>${extra}</ul>
      <p>${info}</p><div class="d-actions">${buttons.join('')}</div>`;
  }

  /** Lo que cambia cada segundo, sin rehacer los botones (se perderían los toques). */
  tick(free, states, n, curso) {
    const set = (el, text) => el && el.textContent !== text && (el.textContent = text);
    set(this.el.querySelector('.gift span'), free ? tr('tienda.cofre.enTiempo', { t: fmtTime(free) }) : tr('tienda.cofre.abrir'));
    if (curso.estado !== 'abriendo') return;
    const box = this.el.querySelector('.chest-detail');
    set(box?.querySelector('.left'), fmtTime(curso.left));
    box?.querySelector('em')?.style.setProperty('width', `${(100 * (1 - curso.left / (col.COFRES[curso.tipo].seg * 1000))).toFixed(1)}%`);
    // el botón del inicio lleva la cuenta atrás
    const ready = !free || states.slice(0, n).some((s) => s.estado === 'listo');
    if (this.btn && !ready) set(this.btn.querySelector('.rail-lbl'), fmtTime(curso.left));
  }

  /** Botón del inicio: el mejor cofre que hay, qué le pasa y cuántos se pueden abrir ya. */
  summary(free, slots, curso) {
    const states = [curso, ...slots];
    const RANK = ['madera', 'plata', 'oro', 'epico'];
    const ready = states.filter((s) => s.estado === 'listo').length + (free ? 0 : 1);
    const opening = states.find((s) => s.estado === 'abriendo');
    const full = states.filter((s) => s.estado !== 'vacio');
    const best = full.map((s) => s.tipo).sort((a, b) => RANK.indexOf(b) - RANK.indexOf(a))[0] || 'madera';
    const tipo = states.find((s) => s.estado === 'listo')?.tipo || (free ? opening?.tipo || best : 'madera');
    const label = ready ? tr('tienda.cofre.abrir') : opening ? fmtTime(opening.left) : `${slots.filter((s) => s.estado !== 'vacio').length}/${slots.length}`;
    this.btn.querySelector('.rail-ico').innerHTML = chestHTML(tipo, 4.4);
    this.btn.querySelector('.rail-lbl').textContent = label;
    this.btn.classList.toggle('ready', ready > 0);
    const dot = this.btn.querySelector('.dot');
    dot.textContent = ready > 1 ? ready : '';
    dot.classList.toggle('hidden', !ready);
  }

  tap(which) {
    if (which === 'free') {
      const r = col.openFree();
      if (r) return openChest(r, this.onChange);
      return toast(tr('tienda.toast.regaloLlega', { t: fmtTime(col.freeLeft()) }));
    }
    const i = Number(which);
    if (i >= col.slotCount()) return toast(tr('tienda.toast.huecoNuevo', { n: col.NIVEL_HUECO_4 }));
    if (col.slotState(i).estado === 'vacio') return toast(tr('tienda.toast.ganaCombates'));
    if (col.unlocking() && col.slotState(i).estado !== 'listo') {
      const c = col.COFRES[col.slotState(i).tipo];
      return toast(tr('tienda.toast.enCola', { nombre: c.nombre.toLowerCase(), t: fmtTime(c.seg * 1000) }));
    }
    // con otro abriéndose, uno ya listo (guardados antiguos) se recoge directamente
    if (col.unlocking()) return openChest(col.openSlot(i), this.onChange);
    this.sel = i;
    this.update();
  }

  /** Botones del panel de detalle. */
  act(what) {
    const i = col.unlocking() ? 'curso' : this.sel;
    if (i === null) return;
    if (what === 'abrir') openChest(col.openSlot(i), this.onChange);
    else if (what === 'empezar') col.startUnlock(i);
    else return this.ad(what, i);
    this.update();
  }

  async ad(point, i) {
    if (!(await showAd(point))) return;
    if (point === 'acelerar') col.speedUp(i);
    this.sig = '';
    this.update();
    this.onChange?.();
  }
}

// ------------------------------------------------------------ apertura
// Fases (clases de `.chest-open`): charging (tiembla y se le escapa la luz) → opened (estalla) →
// looting (se encoge y salen las tarjetas) → done. Los tiempos van en ms y deben cuadrar con style.css.
const CARGA = { madera: 900, plata: 1100, oro: 1300, epico: 1600 };
const MONEDAS = { madera: 14, plata: 20, oro: 28, epico: 38 };
const ESTALLIDO = 850; // del estallido a la primera tarjeta
const ENTRE_CARTAS = 260;
const GRACIA = 250; // para que un doble toque al abrir no se salte la animación

/** Monedas y chispas que salen disparadas del cofre. */
function burstHTML(tipo) {
  const rnd = (a, b) => a + Math.random() * (b - a);
  return Array.from({ length: MONEDAS[tipo] }, (_, i) => {
    const kind = i % 3 ? 'co-coin' : 'co-spark';
    return `<i class="${kind}" style="--x:${rnd(-17, 17).toFixed(1)}rem;--y:${rnd(-18, -6).toFixed(1)}rem;--r:${Math.round(rnd(-540, 540))}deg;--d:${Math.round(rnd(0, 180))}ms;--t:${Math.round(rnd(800, 1200))}ms"></i>`;
  }).join('');
}

/** Pantalla de apertura: toca el cofre, estalla y salen los premios uno a uno. Un toque la salta. */
export function openChest(r, done) {
  if (!r) return;
  const el = document.createElement('section');
  el.className = `chest-open t-${r.tipo}`;
  el.innerHTML = `<div class="co-rays"></div><h3>${col.COFRES[r.tipo].nombre.toUpperCase()}</h3>
    <button class="co-chest" aria-label="${tr('tienda.cofre.abrirAria')}"><span class="co-glow"></span>${chestHTML(r.tipo, 15)}<span class="co-fx"></span></button>
    <p class="co-hint">${tr('tienda.cofre.tocaAbrir')}</p><div class="co-loot"></div>${r.sinObjetivo ? `<p class="co-goal">${tr('tienda.cofre.sinObjetivo')}</p>` : ''}<button class="btn-big co-ok hidden">${tr('tienda.cofre.genial')}</button>
    <button class="btn-small co-skip hidden">${tr('tienda.cofre.saltar')}</button><div class="co-flash"></div>`;
  document.body.appendChild(el);
  const loot = el.querySelector('.co-loot');
  const cards = [`<div class="loot coins"><i class="coin"></i><b>+${r.monedas}</b><span>${tr('tienda.cofre.monedasTit')}</span></div>`];
  if (r.objetivo) {
    const { id, n, total, nuevo } = r.objetivo;
    const cfg = getCharacter(id);
    cards.push(`<div class="loot ficha goal" style="--pc:${cfg.color}"><canvas width="140" height="140" data-id="${id}"></canvas><b>${nuevo ? tr('tienda.cofre.nuevo') : `x${n}`}</b><span>${cfg.name}</span><small>${nuevo ? tr('tienda.oferta.yaEsTuyo') : tr('tienda.cofre.fichasTotal', { total, max: col.FICHAS_PERSONAJE })}</small></div>`);
  }
  for (const f of r.fichas) {
    const cfg = getCharacter(f.id);
    cards.push(`<div class="loot ficha" style="--pc:${cfg.color}"><canvas width="140" height="140" data-id="${f.id}"></canvas><b>x${f.n}</b><span>${cfg.name}</span><small>${tr('tienda.cofre.maestria')}</small></div>`);
  }
  if (r.atuendo) {
    const cfg = getCharacter(r.atuendo.id);
    cards.push(`<div class="loot outfit" style="--pc:${cfg.color}"><canvas width="140" height="140" data-id="${cfg.id}"></canvas><b>${tr('tienda.cofre.atuendo')}</b><span>${ATUENDO_NOMBRE(r.atuendo.atuendo)}</span><small>${cfg.name}</small></div>`);
  }
  if (r.pieza) cards.push(`<div class="loot outfit" style="--pc:${MIO.color}"><canvas width="140" height="140" data-id="${MIO.id}"></canvas><b>${tr('tienda.cofre.pieza')}</b><span>${r.pieza.nombre}</span><small>${tr('tienda.cofre.tuLuchador')}</small></div>`);
  el.style.setProperty('--carga', `${CARGA[r.tipo]}ms`);
  const $ = (q) => el.querySelector(q);
  const timers = [];
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  let start = 0; // momento del toque que abre (0 = sin abrir)
  let finished = false;

  const burst = () => {
    el.classList.add('opened');
    $('.co-fx').innerHTML = burstHTML(r.tipo);
    sfx.boom();
    sfx.special();
    for (let i = 0; i < 6; i++) later(90 + i * 70, () => sfx.coin());
  };

  const showCards = () => {
    el.classList.add('looting');
    loot.innerHTML = cards.join('');
    loot.querySelectorAll('canvas').forEach((cv) => {
      const c = cv.getContext('2d');
      c.translate(70, 78);
      drawHead(c, cv.dataset.id === MIO.id ? MIO : getCharacter(cv.dataset.id), 48, 'win', 0, 1);
    });
  };

  const finish = () => {
    finished = true;
    el.classList.add('done');
    $('.co-skip').classList.add('hidden');
    $('.co-ok').classList.remove('hidden');
    $('.co-ok').focus();
  };

  const skip = () => {
    if (!start || finished || performance.now() - start < GRACIA) return;
    timers.forEach(clearTimeout);
    el.classList.add('skipped', 'opened');
    $('.co-fx').innerHTML = '';
    showCards();
    sfx.coin();
    finish();
  };

  const reveal = () => {
    if (start) return;
    start = performance.now();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      start -= GRACIA;
      return skip();
    }
    el.classList.add('charging');
    $('.co-skip').classList.remove('hidden');
    $('.co-skip').focus();
    // redoble: golpes cada vez más seguidos y más agudos
    const carga = CARGA[r.tipo];
    for (let t = 0, paso = 220; t < carga - 60; t += paso, paso = Math.max(70, paso * 0.82)) {
      later(t, () => {
        tone({ type: 'triangle', f: 180 + (t / carga) * 520, dur: 0.07, vol: 0.14 });
        noise({ dur: 0.05, vol: 0.12, freq: 900 });
      });
    }
    later(carga, burst);
    later(carga + ESTALLIDO, () => {
      showCards();
      cards.forEach((_, i) => {
        const card = loot.children[i];
        card.style.animationDelay = `${i * ENTRE_CARTAS}ms`;
        later(i * ENTRE_CARTAS + 120, () => sfx.coin());
      });
      later(cards.length * ENTRE_CARTAS + 300, finish);
    });
  };

  // el primer toque sobre el cofre abre; cualquier toque posterior salta
  el.addEventListener('click', (e) => {
    if (start) skip();
    else if (e.target.closest('.co-chest')) reveal();
  });
  el.querySelector('.co-ok').addEventListener('click', () => {
    sfx.select();
    el.remove();
    done?.();
  });
}
