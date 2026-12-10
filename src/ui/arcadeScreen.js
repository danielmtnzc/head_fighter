// Pantalla del arcade: camino de rivales arriba y, en el centro, el cartel del próximo combate.
import * as arcade from '../arcade.js';
import * as col from '../coleccion.js';
import * as progreso from '../progreso.js';
import { arcadePuntos } from '../escalera.js';
import { Fighter } from '../characters/fighter.js';
import { drawFighterPreview, POSE_BOX } from '../characters/fighterRenderer.js';
import { drawHead } from '../characters/heads.js';
import { sfx } from '../engine/audio.js';
import { chestHTML } from './chests.js';
import { STATS } from './select.js';
import { adLabel, ask } from './modal.js';
import { canShowAd } from '../ads.js';
import { tr, num, pj } from '../i18n/index.js';

const LEVELS = [tr('progreso.dificultad.facil'), tr('progreso.dificultad.normal'), tr('progreso.dificultad.dificil')];
const { w: W, h: H } = POSE_BOX;
const ROOM = 318; // alto disponible para el luchador
const FEET = 14; // margen bajo los pies
const heightOf = ({ head, body }) => (88 + 40 * (head.size || 1) + ((body.legs || 1) - 1) * 21) * (body.scale || 1);

export class ArcadeScreen {
  constructor(roster) {
    this.roster = roster;
    this.root = document.getElementById('screen-arcade');
    const $ = (s) => this.root.querySelector(s);
    this.ladder = $('.ar-ladder');
    this.asc = $('.ar-asc');
    this.chooser = $('.ar-chooser');
    this.grid = $('.ar-grid');
    this.change = $('.ar-change');
    const poser = (el, side) => {
      const canvas = el.querySelector('canvas');
      canvas.width = W * 2;
      canvas.height = H * 2;
      return { el, side, canvas, ctx: canvas.getContext('2d'), name: el.querySelector('.ar-name'), look: null, fighter: null, scale: 1, cheer: 0 };
    };
    this.sides = ['.ar-you', '.ar-rival'].map((s, side) => poser($(s), side));
    this.preview = poser($('.ar-stage'), 0); // el de la ventana de elegir
    this.picked = null;
    this.seen = null; // { run, idx } de lo último pintado, para animar el avance
    this.change.addEventListener('click', () => {
      sfx.select();
      this.openChooser();
    });
    $('.ar-close').addEventListener('click', () => {
      sfx.select();
      this.chooser.classList.add('hidden');
    });
    this.grid.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-i]');
      if (!b) return;
      sfx.select();
      this.pick(this.roster[Number(b.dataset.i)]);
    });
    $('.ar-ok').addEventListener('click', () => {
      sfx.select();
      // el mismo de antes no rehace la escalera (se conservan los rivales)
      if (this.picked !== arcade.current().me) arcade.startRun(this.picked, arcade.vuelta());
      this.render();
    });
    // ascensión: elegir vuelta antes del primer combate
    this.asc.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-v]');
      if (!b) {
        // todo lo que no son flechas abre la explicación
        sfx.select();
        return this.help();
      }
      if (b.disabled) return;
      sfx.select();
      const run = arcade.current();
      arcade.startRun(run.me, Number(b.dataset.v));
      this.render();
    });
  }

  /** Empieza una escalera nueva con este luchador (si se puede usar), en la vuelta más alta abierta, y la enseña. */
  openNew(cfg) {
    const me = cfg && col.canPlay(cfg.id) ? cfg : this.roster.find((c) => col.canPlay(c.id));
    arcade.startRun(me, arcade.vueltaAbierta());
    this.render();
  }

  openChooser() {
    const { me } = arcade.current();
    this.grid.innerHTML = this.roster
      .map((c, i) =>
        col.canPlay(c.id) ? `<button style="--pc:${c.color};--n:${i}" data-i="${i}"><canvas width="192" height="192"></canvas><span>${c.name}</span></button>` : '',
      )
      .join('');
    this.chooser.classList.remove('hidden');
    this.pick(me);
    this.grid.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  }

  /** Enseña a este luchador en la ficha de la ventana (todavía sin elegirlo). */
  pick(cfg) {
    this.picked = cfg;
    this.grid.querySelectorAll('button').forEach((b) => {
      const c = this.roster[Number(b.dataset.i)];
      const on = c === cfg;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
      const ctx = b.querySelector('canvas').getContext('2d');
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      ctx.clearRect(0, 0, 96, 96);
      ctx.translate(46, 54);
      drawHead(ctx, c, 32, on ? 'win' : 'idle', 0, 1);
    });
    this.setFighter(this.preview, col.withOutfit(cfg));
    this.preview.cheer = 1.2;
    this.draw(this.preview, 0);
    this.chooser.style.setProperty('--pc', cfg.color);
    const $ = (s) => this.chooser.querySelector(s);
    $('.ar-pname').textContent = cfg.name;
    $('.ar-ptag').textContent = pj(cfg, 'tagline') || '';
    $('.ar-stats').innerHTML = STATS.map(([label, key, max]) => {
      const n = Math.max(1, Math.min(5, Math.round((cfg.stats[key] / max) * 5)));
      return `<div aria-label="${tr('progreso.arcade.statAria', { label, n })}"><span>${label}</span>${[1, 2, 3, 4, 5].map((k) => `<b class="${k <= n ? 'on' : ''}"></b>`).join('')}</div>`;
    }).join('');
    $('.ar-psp').textContent = `★ ${pj(cfg, 'special.name')}`;
  }

  setFighter(s, look) {
    if (look === s.look) return;
    s.look = look;
    s.fighter = new Fighter(look, s.side);
    s.fighter.state = 'idle';
    // pelos, coronas y sombreros sobresalen de la altura teórica: se mide para no cortar cabezas
    s.scale = Math.min(2.3, ROOM / heightOf(look), (H - FEET - 6) / this.topOf(s)) * (s === this.preview ? 0.8 : 1); // la ficha celebra con los brazos abiertos
  }

  /** Alto real del luchador a escala 1, de los pies al píxel más alto que se pinta. */
  topOf({ canvas, ctx, fighter }) {
    const base = canvas.height - 20;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawFighterPreview(ctx, fighter, canvas.width / 2, base, 2);
    const { data } = ctx.getImageData(0, 0, canvas.width, base);
    let i = 3;
    while (i < data.length && data[i] < 60) i += 4;
    return (base - Math.floor(i / 4 / canvas.width)) / 2;
  }

  draw(s, dt) {
    const f = s.fighter;
    if (!f) return;
    // recién elegido en la ventana: celebra un momento
    if (s.cheer > 0) s.cheer -= dt;
    f.state = s.cheer > 0 ? 'win' : 'idle';
    f.animT += dt;
    f.animate(dt);
    const c = s.ctx;
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, W, H);
    drawFighterPreview(c, f, W / 2, H - FEET, s.scale);
  }

  tick(dt) {
    if (!this.chooser.classList.contains('hidden')) return this.draw(this.preview, dt);
    for (const s of this.sides) this.draw(s, dt);
  }

  /**
   * Selector de vuelta (flechas solo antes del primer combate y con la 2.ª abierta): ⏮ a la 1, ◀ ▶ de
   * una en una y ⏭ a la más alta abierta. El centro (vuelta, tramo, Locura y «?») abre la explicación.
   */
  renderAscension(run) {
    const open = arcade.vueltaAbierta();
    const v = run.vuelta;
    const choosing = !arcade.saved() && open > 1;
    const { locura } = arcade.dureza(v);
    const tramo = arcade.tramo(v);
    const loc = locura ? `<i class="asc-loc" style="--lc:${locura.color}">${locura.nombre}</i>` : '';
    const btn = (to, label, aria, off) => `<button data-v="${to}" aria-label="${aria}" ${off ? 'disabled' : ''}>${label}</button>`;
    this.asc.classList.toggle('locked', !choosing);
    this.asc.dataset.tramo = tramo;
    this.asc.innerHTML = `${choosing ? btn(1, '⏮', tr('progreso.arcade.primeraVuelta'), v <= 1) + btn(v - 1, '◀', tr('progreso.arcade.vueltaAnterior'), v <= 1) : ''}
      <button class="asc-help" aria-label="${tr('progreso.arcade.vueltaQue', { v })}">
        <span class="asc-mid"><b>${tr('progreso.arcade.vuelta', { v })}</b><span><em>${tr(`progreso.tramo.${tramo}`)}</em>${loc}</span></span><i>?</i>
      </button>
      ${choosing ? btn(v + 1, '▶', tr('progreso.arcade.vueltaSiguiente'), v >= open) + btn(open, '⏭', tr('progreso.arcade.vueltaMasAlta'), v >= open) : ''}`;
  }

  /** Ventana del «?»: el recorrido, lo que tiene la vuelta elegida, las reglas y la escala de tramos. */
  help() {
    const v = arcade.current().vuelta;
    const h = arcade.dureza(v);
    const a = progreso.get().arcade;
    const first = v <= 1 ? !a.completado : v > (a.vueltaMax || 0);
    const premio = arcade.premioVuelta(v, first);
    const x = (n) => `×${num(Number(n.toFixed(n < 10 ? 2 : 1)))}`;
    const tile = (label, val, note = '') => `<div><small>${label}</small><b>${val}</b>${note && `<i>${note}</i>`}</div>`;
    const tiles = v > 1
      ? tile(tr('progreso.arcade.vidaRival'), x(h.vida), tr('progreso.arcade.jefe', { x: x(h.vidaJefe) })) + tile(tr('progreso.arcade.pegadaRival'), x(h.pegada), tr('progreso.arcade.jefe', { x: x(h.pegadaJefe) })) + tile(tr('partida.cpu'), tr('progreso.dificultad.dificil')) + tile(tr('progreso.arcade.puntos'), x(h.trofeos))
      : tile(tr('progreso.arcade.vidaRival'), tr('progreso.dificultad.normal')) + tile(tr('progreso.arcade.pegadaRival'), tr('progreso.dificultad.normal')) + tile(tr('partida.cpu'), tr('progreso.arcade.sube'), tr('progreso.arcade.deFacilADificil')) + tile(tr('progreso.arcade.puntos'), tr('progreso.dificultad.normal'));
    const next = (Math.floor(v / 3) + 1) * 3;
    const locura = h.locura
      ? tr('progreso.arcade.locuraEsta', { nombre: `<b>${h.locura.nombre}</b>` })
      : tr('progreso.arcade.locuraProxima', { nombre: `<b>${arcade.locuraDe(next).nombre}</b>`, v: next });
    const rule = (icon, title, text) => `<li><span>${icon}</span><p><b>${title}</b>${text}</p></li>`;
    // los tramos se comparan con arcade.tramo(v) (id en español, también en el CSS): se traducen solo al mostrarlos
    const tramos = [['1', 'NORMAL'], ['2-5', 'ASUMIBLE'], ['6-10', 'DURA'], ['11-15', 'EL MURO'], ['16+', 'IMPOSIBLE']]
      .map(([n, id]) => `<div data-tramo="${id}" class="${id === arcade.tramo(v) ? 'on' : ''}"><b>${tr(`progreso.tramo.${id}`)}</b><small>${n}</small></div>`)
      .join('');
    ask({
      title: tr('progreso.arcade.tituloVueltas'),
      cls: 'asc-modal',
      close: tr('progreso.arcade.entendido'),
      html: `<div class="am-path"><span>${tr('progreso.arcade.ochoRivales')}</span><i>▶</i><span class="boss">${tr('progreso.arcade.buitre')}</span><i>▶</i><span class="open">${tr('progreso.arcade.seAbre')}</span></div>
        <div class="am-cols">
          <section>
            <h4>${tr('progreso.arcade.tuVuelta', { v })}</h4>
            <div class="am-tiles">${tiles}</div>
            <div class="am-prize">${chestHTML(premio.cofre, 3.4)}
              <p><b>${first ? tr('progreso.arcade.alVencerPrimera') : tr('progreso.arcade.alVencerRepetida')}</b>${tr('progreso.arcade.premioCofre', { tipo: tr(premio.cofre === 'epico' ? 'progreso.arcade.tipoEpico' : 'progreso.arcade.tipoOro'), n: premio.monedas })}<br>${tr('progreso.arcade.cadaVictoria', { n: arcadePuntos(false, v), jefe: arcadePuntos(true, v) })}</p>
            </div>
            <div class="am-scale">${tramos}</div>
          </section>
          <section>
            <h4>${tr('progreso.arcade.reglas')}</h4>
            <ul>
              ${rule('♥', tr('progreso.arcade.corazones', { n: arcade.CONTINUES }), tr('progreso.arcade.corazonesTexto'))}
              ${rule('⚠', tr('progreso.arcade.salirMedias'), tr('progreso.arcade.salirMediasTexto'))}
              ${rule('⇄', tr('progreso.arcade.elegirAntes'), tr('progreso.arcade.elegirAntesTexto'))}
              ${rule('★', tr('progreso.arcade.locuraCada3'), tr('progreso.arcade.locuraReglas', { locura }))}
            </ul>
          </section>
        </div>`,
    });
  }

  /** Camino de casillas: vencidos con sello, el actual encendido y los que faltan en silueta. */
  renderLadder(run, advanced) {
    const last = run.ladder.length - 1;
    const v = run.vuelta;
    const first = v <= 1 ? !progreso.get().arcade.completado : v > (progreso.get().arcade.vueltaMax || 0);
    const chest = arcade.premioVuelta(v, first).cofre;
    this.ladder.innerHTML =
      run.ladder
        .map((c, i) => {
          const state = i < run.idx ? 'beaten' : i === run.idx ? 'now' : 'next';
          const level = v > 1 ? 2 : arcade.NIVELES[i];
          const stamp = i < run.idx ? `<b class="ko${advanced && i === run.idx - 1 ? ' stamp' : ''}">${tr('progreso.arcade.ko')}</b>` : '';
          return `<div class="rung ${state} l${level}${i === last ? ' boss' : ''}${advanced && i === run.idx ? ' arrive' : ''}"><canvas width="160" height="160"></canvas>${stamp}</div>`;
        })
        .join('<i class="ar-step"></i>') + `<span class="ar-prize" title="${tr('progreso.arcade.premioAria')}">${chestHTML(chest, 3.2)}</span>`;
    this.ladder.querySelectorAll('canvas').forEach((cv, i) => {
      const c = cv.getContext('2d');
      c.translate(80, 90);
      drawHead(c, run.ladder[i], i === last ? 58 : 54, i < run.idx ? 'ko' : 'idle', 0, 1);
    });
  }

  render() {
    const run = arcade.current();
    if (!run) return;
    const d = progreso.get();
    const boss = arcade.isBoss();
    const rival = arcade.rival();
    const advanced = this.seen?.run === run && run.idx > this.seen.idx;
    const entering = this.seen?.run !== run || this.seen.idx !== run.idx;
    this.seen = { run, idx: run.idx };
    this.chooser.classList.add('hidden');
    this.root.querySelector('.ar-title').innerHTML = boss
      ? `<span class="ar-boss-title">${tr('progreso.arcade.elJefe')}</span>`
      : tr('progreso.arcade.rivalTitulo', { i: `<b>${run.idx + 1}</b>`, total: run.ladder.length, nivel: LEVELS[arcade.level()] });
    // continuaciones como corazones
    const hearts = this.root.querySelector('.ar-hearts');
    hearts.innerHTML = Array.from({ length: arcade.CONTINUES }, (_, i) => `<i class="${i < run.continues ? '' : 'lost'}">♥</i>`).join('');
    hearts.setAttribute('aria-label', tr('progreso.arcade.continuaciones', { n: run.continues, total: arcade.CONTINUES }));
    const vmax = d.arcade.vueltaMax || 0;
    this.root.querySelector('.ar-best').textContent = !d.arcade.completado
      ? d.arcade.mejor ? tr('progreso.arcade.tuRecord', { n: d.arcade.mejor }) : tr('progreso.arcade.cofreEpicoJefe')
      : run.vuelta > vmax
        ? tr('progreso.arcade.vueltaNueva', { cofre: tr(run.vuelta >= 4 ? 'progreso.arcade.cofreEpicoNombre' : 'progreso.arcade.cofreOroNombre'), n: arcade.premioVuelta(run.vuelta, true).monedas })
        : tr('progreso.arcade.recordVuelta', { n: vmax });
    this.root.querySelector('.ar-reward').innerHTML = tr('progreso.arcade.siGanas', { pase: `<span>${tr('progreso.arcade.pase', { n: arcadePuntos(boss, run.vuelta) })}</span>` });
    this.renderAscension(run);
    this.renderLadder(run, advanced);

    const [you, other] = this.sides;
    this.setFighter(you, col.withOutfit(run.me));
    this.setFighter(other, rival);
    this.tick(0);
    for (const [s, c] of [[you, run.me], [other, rival]]) {
      s.name.textContent = c.name;
      s.el.style.setProperty('--pc', c.color);
    }
    const special = rival.special?.name && pj(rival, 'special.name');
    other.el.querySelector('.ar-info').textContent = special
      ? tr('progreso.arcade.infoEspecial', { nivel: LEVELS[arcade.level()], especial: special })
      : LEVELS[arcade.level()];
    // antes del primer combate se puede cambiar de luchador
    this.change.classList.toggle('hidden', arcade.saved());
    this.root.classList.toggle('boss-fight', Boolean(boss));
    // entrada del cartel: se reinicia la animación quitando y poniendo la clase
    this.root.classList.remove('enter');
    if (entering) {
      void this.root.offsetWidth;
      this.root.classList.add('enter');
    }
    // escalera a medias: se puede descartar; si caíste, seguir pide anuncio
    this.root.querySelector('#btn-arcade-reset').classList.toggle('hidden', !arcade.saved());
    const fight = this.root.querySelector('#btn-arcade-fight');
    fight.className = run.caido ? 'btn-ad' : 'btn-big';
    fight.classList.toggle('hidden', Boolean(run.caido && !canShowAd('continuar')));
    fight.innerHTML = run.caido ? adLabel(tr('partida.pausa.seguir')) : tr('progreso.arcade.aPelear');
  }
}
