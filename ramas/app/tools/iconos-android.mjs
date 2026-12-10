// Genera los iconos y el logo del arranque de Android desde assets/logo/icono.svg.
// Uso: node tools/iconos-android.mjs, abrir http://localhost:8799 y esperar a «Listo» (el script se cierra solo).
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const res = `${root}android/app/src/main/res`;

const pagina = `<!doctype html><meta charset="utf-8"><title>Iconos de Android</title><p>Generando…</p>
<script type="module">
  const svg = await (await fetch('/icono.svg')).text();
  const doc = () => new DOMParser().parseFromString(svg, 'image/svg+xml');
  // capa de fondo o de cabezas del icono adaptable; las cabezas, reducidas para que no se recorten
  function capa(fondo) {
    const d = doc();
    const cabezas = d.querySelector('svg > g[transform]');
    if (fondo) cabezas.remove();
    else {
      d.getElementById('fondo').remove();
      cabezas.setAttribute('transform', 'translate(512 512) scale(.92) translate(-512 -512)');
    }
    return new XMLSerializer().serializeToString(d);
  }
  async function imagen(texto) {
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([texto], { type: 'image/svg+xml' }));
    await img.decode();
    return img;
  }
  const entero = await imagen(svg), fondo = await imagen(capa(true)), cabezas = await imagen(capa(false));
  for (const [dpi, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
    for (const [nombre, img, dp, forma] of [
      ['ic_launcher', entero, 48, 'cuadrado'], ['ic_launcher_round', entero, 48, 'circulo'],
      ['ic_launcher_background', fondo, 108], ['ic_launcher_foreground', cabezas, 108],
    ]) {
      const c = document.createElement('canvas');
      c.width = c.height = dp * k;
      const ctx = c.getContext('2d');
      if (forma) {
        ctx.beginPath();
        if (forma === 'circulo') ctx.arc(c.width / 2, c.width / 2, c.width / 2, 0, 7);
        else ctx.roundRect(0, 0, c.width, c.width, c.width * 0.18);
        ctx.clip();
      }
      ctx.drawImage(img, 0, 0, c.width, c.width);
      const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
      await fetch('/png?f=mipmap-' + dpi + '/' + nombre + '.png', { method: 'POST', body: blob });
    }
  }
  // logo del arranque: las cabezas en grande, centradas sobre el color de fondo
  const grande = document.createElement('canvas');
  grande.width = grande.height = 1152;
  grande.getContext('2d').drawImage(cabezas, 0, 0, 1152, 1152);
  const logo = await new Promise((ok) => grande.toBlob(ok, 'image/png'));
  await fetch('/png?f=drawable-nodpi/splash_logo.png', { method: 'POST', body: logo });
  await fetch('/fin', { method: 'POST' });
  document.querySelector('p').textContent = 'Listo';
</script>`;

const server = createServer(async (req, out) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/icono.svg') {
    out.setHeader('content-type', 'image/svg+xml');
    return out.end(readFileSync(`${root}assets/logo/icono.svg`));
  }
  if (req.method === 'POST' && url.pathname === '/png') {
    const f = url.searchParams.get('f');
    if (!/^(mipmap-[a-z]+\/ic_launcher[a-z_]*|drawable-nodpi\/splash_logo)\.png$/.test(f)) { out.statusCode = 400; return out.end(); }
    const trozos = [];
    for await (const t of req) trozos.push(t);
    mkdirSync(dirname(`${res}/${f}`), { recursive: true });
    writeFileSync(`${res}/${f}`, Buffer.concat(trozos));
    console.log(f);
    return out.end();
  }
  if (url.pathname === '/fin') { out.end(); return server.close(); }
  out.setHeader('content-type', 'text/html; charset=utf-8');
  out.end(pagina);
});
server.listen(8799, '127.0.0.1');
