// Comprueba los textos de los idiomas: mismas claves que el español, mismos {parámetros} y mismas
// formas de plural.   node tools/i18n-check.mjs
// También comprueba que cada personaje (pj.<id>.*) y cada pieza (pz.*) tienen traducción.
// Las claves pj.* y pz.* (traducción de datos de personajes y piezas) solo existen fuera del
// español: en español se usa el literal de los defs (ver dato() en src/i18n/index.js).
import { readdirSync, readFileSync } from 'node:fs';

const base = (await import('../src/i18n/es/index.js')).default;
const idiomas = readdirSync(new URL('../src/i18n/', import.meta.url), { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== 'es')
  .map((d) => d.name);
const DATOS = /^(pj|pz)\./;
const CAMPOS_PJ = ['tagline', 'special.name', 'special.description', 'special.params.say', 'special.fx.text', 'finisher.name'];
const { ROSTER } = await import('../src/characters/roster.js');
const piezas = await import('../src/characters/piezas.js');
const params = (v) => {
  const s = typeof v === 'object' ? Object.values(v).join(' ') : String(v);
  return [...new Set(s.match(/\{\w+\}/g) || [])].sort().join(',');
};

let fallos = 0;
const mal = (msg) => {
  fallos++;
  console.log('FALLO', msg);
};
for (const cod of idiomas) {
  const otro = (await import(`../src/i18n/${cod}/index.js`)).default;
  for (const k of Object.keys(base)) {
    if (!(k in otro)) mal(`${cod}: falta ${k}`);
    else if (params(base[k]) !== params(otro[k])) mal(`${cod}: ${k} tiene parámetros distintos (${params(base[k])} / ${params(otro[k])})`);
    else if ((typeof base[k] === 'object') !== (typeof otro[k] === 'object')) mal(`${cod}: ${k} plural en uno y no en otro`);
  }
  for (const k of Object.keys(otro)) if (!(k in base) && !DATOS.test(k)) mal(`${cod}: sobra ${k} (no está en es)`);
  // textos de personajes y piezas: se quedan en español en sus datos y se traducen con pj()/dato()
  for (const c of ROSTER) {
    for (const campo of CAMPOS_PJ) {
      const v = campo.split('.').reduce((o, x) => o?.[x], c);
      if (v && !(`pj.${c.id}.${campo}` in otro)) mal(`${cod}: falta pj.${c.id}.${campo} («${v}»)`);
    }
  }
  const pz = [
    ...Object.entries(piezas.PIEZAS).flatMap(([g, l]) => l.map((x) => `pz.${g}.${x.id}`)),
    ...Object.keys(piezas.ESTILOS).map((id) => `pz.estilo.${id}`),
    ...Object.entries(piezas.ULTIS).flatMap(([id, u]) => [`pz.ulti.${id}.name`, `pz.ulti.${id}.description`, ...(u.fx?.text ? [`pz.ulti.${id}.fx`] : []), ...(u.params?.say ? [`pz.ulti.${id}.say`] : [])]),
    ...Object.keys(piezas.REMATES).map((id) => `pz.remate.${id}.name`),
    ...Object.keys(piezas.ENTRADAS_PROPIAS).map((id) => `pz.entrada.${id}`),
  ];
  for (const k of pz) if (!(k in otro)) mal(`${cod}: falta ${k}`);
  console.log(`${cod}: ${Object.keys(otro).length} textos`);
}
// cada clave escrita en el código (tr('…'), t('…'), data-i18n…) existe en español
const usadas = new Map();
const leer = (dir) => {
  for (const d of readdirSync(new URL(dir, import.meta.url), { withFileTypes: true })) {
    if (d.isDirectory()) { if (d.name !== 'i18n') leer(`${dir}${d.name}/`); continue; }
    if (!d.name.endsWith('.js')) continue;
    const src = readFileSync(new URL(dir + d.name, import.meta.url), 'utf8');
    for (const m of src.matchAll(/(?<![\w.$])tr?\('([\w.-]+(?: [\w.-]+)*)'/g)) usadas.set(m[1], dir + d.name);
  }
};
leer('../src/');
console.log(`claves escritas en el código: ${usadas.size}`);
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
for (const m of html.matchAll(/data-i18n(?:-html)?="([^"]+)"/g)) usadas.set(m[1], 'index.html');
for (const m of html.matchAll(/data-i18n-attr="([^"]+)"/g)) for (const par of m[1].split(';')) usadas.set(par.split(':')[1].trim(), 'index.html');
for (const [k, donde] of usadas) if (!(k in base)) mal(`falta en es: ${k} (usada en ${donde.replace('../', '')})`);
console.log(`es: ${Object.keys(base).length} textos`);
console.log(fallos ? `${fallos} fallos` : 'todo bien');
process.exit(fallos ? 1 : 0);
