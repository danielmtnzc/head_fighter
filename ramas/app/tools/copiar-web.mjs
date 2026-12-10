// Copia a www/ solo lo que va dentro de la app: nada de fotos/, tools/, worker/ ni docs/.
import { cpSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = `${root}www`;
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const item of ['index.html', 'css', 'src', 'assets']) {
  cpSync(`${root}${item}`, `${out}/${item}`, { recursive: true, filter: (src) => !src.endsWith('og.png') });
}
// PUBLICAR=1 solo para la versión de Play: anuncios reales en lugar de los de prueba
const prueba = process.env.PUBLICAR !== '1';
writeFileSync(`${out}/src/build.js`, `// Generado por tools/copiar-web.mjs
export const PRUEBA = ${prueba};
`);
console.log(`www/ lista (${prueba ? 'anuncios de prueba' : 'anuncios REALES'})`);
