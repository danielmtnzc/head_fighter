// Lo que cambia cada día: tres retos y la Locura del día (combate local con una regla loca).
// Sin servidor: se sortean con la fecha (la Locura, igual para todos; los retos, con la semilla del
// jugador). Las locuras solo se juegan en local: online no hay forma de pactarlas sin tocar el protocolo.
import * as progreso from './progreso.js';
import { PLANTILLA } from './characters/custom.js';
import { GROUPS } from './characters/groups.js';
import { seeded, daySeed, gainXp, unlockedRoster } from './coleccion.js';

const groupName = (id) => GROUPS.find((g) => g.id === id)?.name ?? id;
const inGroup = (c, g) => {
  const cfg = PLANTILLA.find((x) => x.id === c.yo) || PLANTILLA[0];
  return !cfg.groups || cfg.groups.includes(g);
};

/** Retos posibles: `ok(c)` dice si el combate cuenta, `meta` cuántos hacen falta. */
export const RETOS = [
  { id: 'ganar3', texto: 'Gana 3 combates', meta: 3, monedas: 50, ok: (c) => c.resultado === 'victoria' },
  { id: 'jugar5', texto: 'Juega 5 combates', meta: 5, monedas: 40, ok: () => true },
  { id: 'online2', texto: 'Juega 2 combates online', meta: 2, monedas: 60, ok: (c) => c.modo === 'online' },
  { id: 'remate', texto: 'Remata a un rival', meta: 1, monedas: 50, ok: (c) => c.resultado === 'victoria' && c.remate },
  { id: 'perfecta', texto: 'Gana sin que te toquen', meta: 1, monedas: 70, ok: (c) => c.resultado === 'victoria' && c.perfecta },
  { id: 'dificil', texto: 'Gana a la CPU en DIFÍCIL', meta: 1, monedas: 60, ok: (c) => c.resultado === 'victoria' && c.modo === 'local' && c.nivel === 2 },
  { id: 'arcade3', texto: 'Supera 3 rivales del arcade', meta: 3, monedas: 60, ok: (c) => c.resultado === 'victoria' && c.arcade },
  { id: 'locura', texto: 'Gana un combate de la Locura del día', meta: 1, monedas: 50, ok: (c) => c.resultado === 'victoria' && c.locura },
  ...GROUPS.map((g) => ({
    id: `grupo_${g.id}`,
    grupo: g.id,
    texto: `Gana 2 con alguien de ${groupName(g.id)}`,
    meta: 2,
    monedas: 60,
    ok: (c) => c.resultado === 'victoria' && inGroup(c, g.id),
  })),
];
export const XP_RETO = 30;
const reto = (id) => RETOS.find((r) => r.id === id);
/** Los de grupo solo salen si tienes a alguien de ese grupo. */
const posibles = () => RETOS.filter((r) => !r.grupo || unlockedRoster().some((c) => !c.groups || c.groups.includes(r.grupo)));

/** Los tres retos de hoy (se crean la primera vez que se miran). */
export function todayChallenges() {
  const d = progreso.get();
  if (!d.dia.retos.length || d.dia.retos.some((r) => !reto(r.id))) {
    const rnd = seeded(daySeed(`retos${d.semilla}`));
    const ids = posibles().map((r) => r.id).sort(() => rnd() - 0.5).slice(0, 3);
    progreso.mutate((x) => (x.dia.retos = ids.map((id) => ({ id, n: 0, cobrado: false }))));
  }
  return progreso.get().dia.retos.map((r) => ({ ...r, def: reto(r.id), hecho: r.n >= reto(r.id).meta }));
}

/** Cambios con anuncio por carta y día (AD_POINTS.reto en ads.js: 3 cartas × este número). */
export const CAMBIOS_POR_RETO = 3;

/** Cambia un reto sin cobrar por otro (anuncio «reto»). */
export function rerollChallenge(i) {
  const list = todayChallenges();
  if (!list[i] || list[i].cobrado || (list[i].cambios || 0) >= CAMBIOS_POR_RETO) return false;
  const used = list.map((r) => r.id);
  const options = posibles().filter((r) => !used.includes(r.id));
  const next = options[Math.floor(Math.random() * options.length)];
  progreso.mutate((d) => {
    d.dia.retos[i] = { id: next.id, n: 0, cobrado: false, cambios: (d.dia.retos[i].cambios || 0) + 1 };
    d.dia.cambios++;
  });
  return true;
}

export function claimChallenge(i) {
  const r = todayChallenges()[i];
  if (!r || !r.hecho || r.cobrado) return null;
  return progreso.mutate((d) => {
    d.dia.retos[i].cobrado = true;
    d.monedas += r.def.monedas;
    d.monedasTotal += r.def.monedas;
    return { monedas: r.def.monedas, xp: XP_RETO, subeNivel: gainXp(d, XP_RETO) };
  });
}

/** Retos con premio por cobrar (para el aviso del botón RETOS). */
export const pendingClaims = () => todayChallenges().filter((r) => r.hecho && !r.cobrado).length;

// ------------------------------------------------------------ Locura del día
/** Reglas locas (`mods` de Match; `mirror` lo resuelve main.js). Solo local. */
export const LOCURAS = [
  { id: 'lunar', nombre: 'GRAVEDAD LUNAR', texto: 'Saltos eternos: la gravedad baja a menos de la mitad.', color: '#9ad1f5', mods: { gravity: 0.45 } },
  { id: 'turbo', nombre: 'TURBO', texto: 'Todo va un 30 % más rápido. Reflejos de gato.', color: '#ff3d5a', mods: { speed: 1.3 } },
  { id: 'energia', nombre: 'ESPECIAL INFINITO', texto: 'La barra de energía siempre llena.', color: '#ffd23f', mods: { energy: true } },
  { id: 'subita', nombre: 'MUERTE SÚBITA', texto: 'Empezáis con un tercio de la vida.', color: '#e0263c', mods: { hp: 0.35 } },
  { id: 'espejo', nombre: 'ESPEJO', texto: 'Tu rival es… tú mismo.', color: '#c77dff', mods: { mirror: true } },
  { id: 'hielo', nombre: 'SUELO DE HIELO', texto: 'Pista helada: frenar cuesta y todo resbala.', color: '#bde0fe', mods: { ice: 0.12 } },
  { id: 'jamones', nombre: 'LLUVIA DE JAMONES', texto: 'Caen jamones que curan y botijos que cargan el especial.', color: '#ff7a6b', mods: { items: true } },
  { id: 'cabezones', nombre: 'CABEZONES XXL', texto: 'Cabezas mucho más gordas. Solo por las risas.', color: '#ffb15c', mods: { bigHeads: 1.6 } },
  { id: 'ruleta', nombre: 'LUCHADORES AL AZAR', texto: 'Cada combate, luchadores al azar para los dos.', color: '#2fbf71', mods: { roulette: true } },
];
export const LOCURA_VICTORIAS = 3;

/** La de hoy: la misma para todos los jugadores. */
export const todayMadness = () => LOCURAS[daySeed('locura') % LOCURAS.length];

/** Se apunta las victorias de la Locura. Devuelve true si ya se puede cobrar el cofre. */
export function madnessProgress() {
  const l = progreso.get().dia.locura;
  return { victorias: Math.min(l.victorias, LOCURA_VICTORIAS), cobrado: l.cobrado, listo: l.victorias >= LOCURA_VICTORIAS && !l.cobrado };
}
export function claimMadness() {
  if (!madnessProgress().listo) return false;
  progreso.mutate((d) => (d.dia.locura.cobrado = true));
  return true;
}

/** Tras cada combate propio: avanza retos y Locura. Añade al premio `retos` (los recién completados). */
export function afterMatch(c, premio) {
  const list = todayChallenges();
  premio.retos = [];
  progreso.mutate((d) => {
    list.forEach((r, i) => {
      if (r.cobrado || r.hecho || premio.abandono || !r.def.ok(c)) return;
      d.dia.retos[i].n++;
      if (d.dia.retos[i].n >= r.def.meta) premio.retos.push(r.def.texto);
    });
    if (c.locura && c.resultado === 'victoria') d.dia.locura.victorias++;
  });
}
