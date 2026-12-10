# Idiomas

El juego está en español e inglés y admite más idiomas. Todo texto visible sale de `src/i18n/`.

## Cómo funciona

- `src/i18n/index.js`:
  - `tr('zona.pantalla.elemento', params)` devuelve el texto. En el código del juego se usa siempre `tr`, el alias de `t`: allí `t` suele ser el tiempo de una animación y, si tapara a la función, daría un error al dibujar.
  - `tools/i18n-check.mjs` también comprueba que cada clave escrita como `tr('…')` o `data-i18n` existe.
  - `{nombre}` se sustituye por `params.nombre`. Los números se formatean según el idioma.
  - Si el valor es un objeto `{ one, other }` (y `zero` opcional), se elige la forma según `params.n` con `Intl.PluralRules`.
  - Otras funciones:
    - `num(n)`: número formateado.
    - `fecha(ms, opts)`: fecha formateada.
    - `lista(items)`: «A, B y C».
    - `idioma()` y `locale()`: idioma activo.
    - `dato(clave, literal)` y `pj(cfg, campo)`: textos de datos (ver más abajo).
- Si a un idioma le falta una clave, se usa la española. Si no existe en ninguno, se muestra la propia clave y, en localhost, sale un aviso en la consola.
- Elección del idioma:
  - Se guarda en `localStorage['hf.idioma']`, aparte del progreso: no se copia a la nube.
  - La primera vez se usa el idioma del dispositivo (`navigator.languages`). Si no lo tenemos, se usa inglés.
  - Ajustes → IDIOMA (`#btn-lang`, en `main.js`) llama a `setIdioma(cod)`, que guarda y **recarga la página**. Así sirve todo, incluidas las constantes de módulo. Por eso `tr()` se puede usar en constantes de módulo: el idioma no cambia sin recargar.
  - Ajustes solo se abre desde el título, así que la recarga nunca corta un combate.
- Firebase recibe el idioma para sus correos (`auth.languageCode` en `cuenta.js`).
- Los archivos de idioma se importan estáticamente (`src/i18n/es/index.js`, `src/i18n/en/index.js`), sin build ni `await` de nivel superior.

## Archivos de textos

- `src/i18n/<idioma>/<zona>.js`, cada uno con `export default { 'clave': 'texto' }`. `<idioma>/index.js` los une todos.
- Zonas:

| Zona | Qué contiene |
|---|---|
| comun | Botones genéricos, monedas/fichas con plural y textos del CSS |
| menu | index.html |
| ajustes | Ajustes y Privacidad de index.html |
| partida | main.js |
| cuenta | Tarjeta de Ajustes (ajustes.js) |
| perfil | Ligas y perfil (perfil.js) |
| online | lobby.js y online.js |
| combate | Banners, onomatopeyas y HUD |
| luchadores | fighters.js, select.js y entrancePreview.js |
| editor | Editor del luchador propio |
| progreso | Pantallas de progreso |
| tienda | Tienda y cofres |
| anuncios | ads.js, anunciosAdmob.js y modal.js |
| datos | coleccion.js, diario.js, escalera.js, tienda.js, progreso.js y escenarios |
| personajes | Textos de los personajes |
| piezas | Piezas del luchador propio |
| remates | Animaciones de remates y especiales |
| entradas | Animaciones de entrada |

- HTML estático (`src/i18n/dom.js`, `aplicarDom()` al arrancar `main.js`):
  - `data-i18n="clave"` → `textContent`.
  - `data-i18n-html` → `innerHTML`.
  - `data-i18n-attr="aria-label:clave;placeholder:clave2"` → atributos.
  - El español se queda escrito en el HTML como texto inicial.
- Texto en CSS: `content: var(--t-listo, '…')`. `aplicarDom` rellena esas variables; la lista está en `dom.js`.

## Regla de los datos de personajes y piezas (importante para el online)

- Los textos de `src/characters/defs/*.js` (tagline, special.name/description/params.say/fx.text, finisher.name) y de `src/characters/piezas.js` **se quedan en español y no se traducen dentro**. Forman parte del hash del online (`rosterHash()`). Si cambiaran según el idioma, dos jugadores con idiomas distintos no se emparejarían, y no saldría ningún error.
- Se traducen al mostrarlos:
  - `pj(cfg, 'special.name')` busca `pj.<id>.special.name`; si no existe, devuelve el literal del def.
  - El luchador propio lleva `cfg.ref` (ulti, remate, estilo) y usa las claves `pz.*`.
  - En las piezas del editor: `dato('pz.<grupo>.<id>', nombre)`.
- En español no hay claves `pj.*` ni `pz.*` (salvo `pz.tagline`): se usa el literal del def.
- **Al crear un personaje**, añadir sus claves `pj.<id>.*` en `src/i18n/en/personajes.js` (y en cada idioma que no sea español). `node tools/i18n-check.mjs` avisa si falta alguna.
- Las onomatopeyas del especial (`special.fx.text`) se traducen en `Match.onHit` cuando coinciden con las del def.

## Qué no se traduce

- Nombres de personajes, de grupos (LPS, QUINTA DEL BUITRE…) y nombres de usuario.
- Carteles de los escenarios (DISCOTECA MINAYA, CHIRINGUITO EL BUITRE, TÓMBOLA…): son parte del decorado.
- Ids, eventos de analítica, códigos de error del servidor y textos de depuración (`?debug`).
- Valores que se comparan en la lógica: se compara con ids, nunca con el texto visible (p. ej. `dataset.repetir` en el botón del arcade, ids de pestaña del editor).

## Añadir un idioma

1. Copiar `src/i18n/en/` como `src/i18n/<cod>/` y traducir los valores.
2. Importarlo en `src/i18n/index.js` y añadirlo a `IDIOMAS` con su nombre y su locale.
3. Ejecutar `node tools/i18n-check.mjs`. Comprueba:
   - que las claves son las mismas que en español;
   - que coinciden los `{parámetros}` y los plurales;
   - que cada personaje y cada pieza tiene traducción.
