# Registro de soluciones

Bugs difíciles ya resueltos: síntoma, causa y solución en dos o tres líneas.

- **Online: miles de «esperas» con buena wifi.** Causa: `LockstepSession` guardaba el tiempo no gastado; tras un parón de un móvil, el otro iba siempre al límite (esperaba en uno de cada tres fotogramas). Solución: en cada espera se descarta una décima parte de ese tiempo (`DEBT_FORGIVE`).

- **En el móvil, al escribir (p. ej. cambiar el nombre) la ventana se hacía diminuta.** Causa: la letra raíz depende del alto (`dvh`) y el teclado lo reduce. Solución: `src/main.js` deja fija la letra raíz mientras hay un campo enfocado; las ventanas con campo deben ser bajas e ir arriba (`.modal-name`).

- **Franja negra arriba en la app Android** (donde salen las notificaciones). Causa: el plugin `SystemBars` de Capacitor (modo `native` por defecto) rellena la vista con los márgenes de las barras y del recorte de la cámara, y Android no dibuja junto al recorte. Solución: `"SystemBars": { "insetsHandling": "disable" }` en `capacitor.config.json` y `layoutInDisplayCutoutMode` ALWAYS/SHORT_EDGES en `MainActivity.java`; los márgenes los pone el CSS con `env(safe-area-inset-*)`.

- **En el móvil, la casilla «Entiendo que no se puede deshacer» no se marcaba (con ratón sí) y no se podía desplazar una ventana que no cabe.** Causa: `src/input/noZoom.js` cancela `touchstart` en todo lo que no es un `button` (para frenar el zoom de iOS), y el CSS pone `touch-action: none` a todo. Solución: las `label` cuentan como botones en `noZoom.js`, `.modal-card` está en su lista de zonas con gesto nativo y lleva `touch-action: pan-y`. Cualquier control táctil nuevo que no sea `button` necesita lo mismo.

- **«t is not a function» al dibujar un escenario o una animación** (al traducir el juego). Causa: la función de traducir importada como `t` quedaba tapada por variables locales `t` (tiempo) en el dibujo de escenarios, remates y entradas. Solución: en el código del juego se usa siempre el alias `tr` (src/i18n/index.js); `tools/i18n-check.mjs` y una pasada de remates y entradas lo detectan.
