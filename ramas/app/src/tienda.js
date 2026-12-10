// Tienda con ofertas del día, ruleta diaria y entrega de premios del camino de trofeos y del pase.
// Las ofertas y la ruleta salen de la fecha y la semilla del jugador: cambian a medianoche, sin servidor.
import { ROSTER } from './characters/roster.js';
import * as progreso from './progreso.js';
import * as col from './coleccion.js';
import * as esc from './escalera.js';
import { tr } from './i18n/index.js';

const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

// ------------------------------------------------------------ ofertas del día
/** Cuatro ofertas de hoy. Cada una se compra una vez al día. */
export function offers() {
  const d = progreso.get();
  const rnd = col.seeded(col.daySeed(`tienda${d.semilla}`));
  const mine = col.unlockedRoster();
  const out = [];
  // atuendo con descuento para un personaje tuyo que no lo tenga
  const outfits = [];
  for (const c of mine) for (const a of col.ATUENDOS) if (a.precio && !col.hasOutfit(c.id, a.id)) outfits.push([c, a]);
  // lo ya comprado hoy se sigue enseñando (vendido), no se cambia por otro artículo
  const sold = d.dia.vendido || {};
  const r1 = rnd();
  const [soldChar, soldOutfit] = (sold.atuendo || '').split(':');
  const bought = [ROSTER.find((c) => c.id === soldChar), col.ATUENDOS.find((a) => a.id === soldOutfit)];
  const outfit = bought[0] && bought[1] ? bought : outfits[Math.floor(r1 * outfits.length)];
  if (outfit) {
    const [c, a] = outfit;
    out.push({ id: 'atuendo', tipo: 'atuendo', titulo: `${a.nombre}`, sub: tr('datos.tienda.para', { nombre: c.name }), char: c.id, atuendo: a.id, precio: Math.round(a.precio * 0.7), antes: a.precio });
  }
  // accesorio con descuento
  const accs = col.ACCESORIOS.filter((a) => a.precio && !col.hasAccessory(a.id));
  const r2 = rnd();
  const acc = col.ACCESORIOS.find((a) => a.id === sold.accesorio) || accs[Math.floor(r2 * accs.length)];
  if (acc) {
    const a = acc;
    out.push({ id: 'accesorio', tipo: 'accesorio', titulo: a.nombre, sub: tr('datos.tienda.accesorio'), accesorio: a.id, precio: Math.round(a.precio * 0.75), antes: a.precio });
  }
  // cofre
  const gold = rnd() < 0.35;
  out.push({ id: 'cofre', tipo: 'cofre', cofre: gold ? 'oro' : 'plata', titulo: gold ? col.COFRES.oro.nombre : col.COFRES.plata.nombre, sub: tr('datos.tienda.alMomento'), precio: gold ? 450 : 160 });
  // fichas de un personaje
  const r4 = pick(mine, rnd);
  const c = ROSTER.find((x) => x.id === sold.fichas) || r4;
  out.push({ id: 'fichas', tipo: 'fichas', char: c.id, n: 10, titulo: tr('comun.fichas', { n: 10 }), sub: c.name, precio: 250 });
  return out.map((o) => ({ ...o, comprado: !!d.dia.tienda[o.id] }));
}

/** Compra una oferta. @returns { ok, cofre? (contenido para enseñar) } o { error } */
export function buyOffer(id) {
  const o = offers().find((x) => x.id === id);
  if (!o || o.comprado) return { error: tr('datos.tienda.yaLaTienes') };
  if (progreso.get().monedas < o.precio) return { error: tr('luchadores.faltanMonedas') };
  return progreso.mutate((d) => {
    d.monedas -= o.precio;
    d.dia.tienda[o.id] = 1;
    if (o.tipo === 'atuendo') (d.dia.vendido ||= {})[o.id] = `${o.char}:${o.atuendo}`;
    if (o.tipo === 'accesorio') (d.dia.vendido ||= {})[o.id] = o.accesorio;
    if (o.tipo === 'fichas') (d.dia.vendido ||= {})[o.id] = o.char;
    if (o.tipo === 'atuendo') {
      d.compras[`${o.char}:${o.atuendo}`] = 1;
      d.equipado[o.char] = o.atuendo;
    }
    if (o.tipo === 'accesorio') col.giveAccessory(d, o.accesorio);
    if (o.tipo === 'fichas') col.addMxp(d, o.char, o.n * col.MXP_POR_FICHA);
    return { ok: true, cofre: o.tipo === 'cofre' ? col.roll(d, o.cofre) : null };
  });
}

/** Monedas gratis con anuncio (una vez al día, punto `tienda`). */
export const FREE_COINS = 40;
export function freeCoins() {
  progreso.mutate((d) => {
    d.monedas += FREE_COINS;
    d.monedasTotal += FREE_COINS;
  });
}

// ------------------------------------------------------------ ruleta diaria
/** Casillas de la ruleta (en orden alrededor de la rueda) y su peso. */
export const RULETA = [
  { texto: '20', tipo: 'monedas', n: 20, peso: 26, color: '#ffd23f' },
  { texto: tr('datos.ruleta.madera'), tipo: 'cofre', cofre: 'madera', peso: 16, color: '#b5651d' },
  { texto: '50', tipo: 'monedas', n: 50, peso: 18, color: '#ff9a3d' },
  { texto: tr('datos.ruleta.fichas'), tipo: 'fichas', n: 5, peso: 12, color: '#7df9ff' },
  { texto: '100', tipo: 'monedas', n: 100, peso: 9, color: '#2fbf71' },
  { texto: tr('datos.ruleta.plata'), tipo: 'cofre', cofre: 'plata', peso: 10, color: '#cfd8e6' },
  { texto: '250', tipo: 'monedas', n: 250, peso: 4, color: '#ff3d5a' },
  { texto: tr('datos.ruleta.oro'), tipo: 'cofre', cofre: 'oro', peso: 5, color: '#c77dff' },
];
/** Tirada gratis de hoy pendiente (las siguientes van con anuncio). */
export const freeSpin = () => progreso.get().dia.ruleta === 0;

/** Gira: elige casilla y da el premio. @returns { i, casilla, cofre?, fichas? } */
export function spin() {
  const total = RULETA.reduce((s, r) => s + r.peso, 0);
  let x = Math.random() * total;
  const i = RULETA.findIndex((r) => (x -= r.peso) < 0);
  const r = RULETA[i];
  return progreso.mutate((d) => {
    d.dia.ruleta++;
    const out = { i, casilla: r };
    if (r.tipo === 'monedas') {
      d.monedas += r.n;
      d.monedasTotal += r.n;
    } else if (r.tipo === 'cofre') out.cofre = col.roll(d, r.cofre);
    else {
      const c = pick(col.unlockedRoster(), Math.random);
      col.addMxp(d, c.id, r.n * col.MXP_POR_FICHA);
      out.fichas = c.id;
    }
    return out;
  });
}

// ------------------------------------------------------------ premios del camino y del pase
/** Entrega un premio. @returns { texto, cofre? } */
function grant(d, p) {
  if (p.tipo === 'monedas') {
    d.monedas += p.n;
    d.monedasTotal += p.n;
    return { texto: '+' + tr('comun.monedas', { n: p.n }) };
  }
  if (p.tipo === 'cofre') return { texto: col.COFRES[p.cofre].nombre, cofre: col.roll(d, p.cofre) };
  if (p.tipo === 'arena') return { texto: tr('datos.premio.arena', { arena: esc.arenaName(p.arena) }) };
  if (p.tipo === 'accesorio') {
    col.giveAccessory(d, p.accesorio);
    return { texto: tr('datos.premio.accesorio', { nombre: col.ACCESORIOS.find((a) => a.id === p.accesorio)?.nombre }) };
  }
  if (p.tipo === 'personaje') {
    // con bloqueo, uno bloqueado al azar; en la beta (todo abierto), fichas de maestría y monedas
    const locked = ROSTER.filter((c) => !col.isUnlocked(c.id) && !d.desbloqueados[c.id]);
    if (locked.length) {
      const c = locked[Math.floor(Math.random() * locked.length)];
      d.desbloqueados[c.id] = 1;
      return { texto: tr('datos.premio.desbloqueado', { nombre: c.name }) };
    }
    const c = pick(col.unlockedRoster(), Math.random);
    col.addMxp(d, c.id, 20 * col.MXP_POR_FICHA);
    d.monedas += 300;
    d.monedasTotal += 300;
    return { texto: tr('datos.premio.fichasMonedas', { fichas: 20, nombre: c.name, n: 300 }) };
  }
  return { texto: '' };
}

/** Texto corto de un premio (para el camino y el pase). */
export function prizeLabel(p) {
  return {
    monedas: () => tr('comun.monedas', { n: p.n }),
    cofre: () => col.COFRES[p.cofre].nombre,
    arena: () => esc.arenaName(p.arena),
    accesorio: () => col.ACCESORIOS.find((a) => a.id === p.accesorio)?.nombre,
    personaje: () => (col.BETA_TODO_ABIERTO ? tr('datos.premio.fichas300') : tr('datos.premio.personaje')),
  }[p.tipo]?.() ?? '';
}

/** Cobra el siguiente tramo alcanzado del camino. */
export function claimRoad() {
  const d = progreso.get();
  const t = esc.CAMINO[d.camino];
  if (!t || d.trofeosMax < t.trofeos) return null;
  return progreso.mutate((x) => {
    x.camino++;
    return grant(x, t.premio);
  });
}

/** Cobra el siguiente nivel alcanzado del pase de temporada. */
export function claimPass() {
  const p = esc.passState();
  if (p.cobrados >= p.nivel) return null;
  const nivel = p.cobrados + 1;
  return progreso.mutate((d) => {
    d.temporada.cobrados = nivel;
    return grant(d, esc.passReward(nivel));
  });
}
