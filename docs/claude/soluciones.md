# Registro de soluciones

Bugs difíciles ya resueltos: síntoma, causa y solución en dos o tres líneas.

- **Online: miles de «esperas» con buena wifi.** Causa: `LockstepSession` guardaba el tiempo no gastado; tras un parón de un móvil, el otro iba siempre al límite (esperaba en uno de cada tres fotogramas). Solución: en cada espera se descarta una décima parte de ese tiempo (`DEBT_FORGIVE`).

- **En el móvil, al escribir (p. ej. cambiar el nombre) la ventana se hacía diminuta.** Causa: la letra raíz depende del alto (`dvh`) y el teclado lo reduce. Solución: `src/main.js` deja fija la letra raíz mientras hay un campo enfocado; las ventanas con campo deben ser bajas e ir arriba (`.modal-name`).
