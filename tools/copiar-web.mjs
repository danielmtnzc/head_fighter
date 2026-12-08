// Copia a www/ solo lo que va dentro de la app: nada de fotos/, tools/, worker/ ni docs/.
import { cpSync, rmSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = `${root}www`;
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const item of ['index.html', 'css', 'src', 'assets']) {
  cpSync(`${root}${item}`, `${out}/${item}`, { recursive: true, filter: (src) => !src.endsWith('og.png') });
}
console.log('www/ lista');
