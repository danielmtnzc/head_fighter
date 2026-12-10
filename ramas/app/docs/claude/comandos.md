# Comandos

- Arrancar: `node server.js` → http://localhost:5173 (servidor estático sin dependencias; puerto con la variable `PORT`).
- En Claude: configuración `la-quinta-del-buitre` de `.claude/launch.json`.
- El juego no tiene build ni paquetes (solo `worker/` usa npm, para `wrangler`). Los módulos ES necesitan servidor: abrir `index.html` con `file://` no funciona.
- Probar en el móvil: mismo wifi y abrir `http://<IP-del-PC>:5173` en horizontal (el servidor escucha en 0.0.0.0).
- Publicar: GitHub Pages sirve la rama `gh-pages`, que monta `.github/workflows/pages.yml` en cada push. En los ajustes del repositorio, Pages debe publicar desde `gh-pages` (carpeta raíz), no desde `main`. `main` queda en la raíz y cada otra rama en `/ramas/<rama>/` (las `/` del nombre pasan a `-`); `/ramas/` lista todas. Para probar algo sin tocar la versión estable: trabajar en una rama, subirla y abrir su URL; al fusionar en `main` y borrar la rama, desaparece de `/ramas/`. Las rutas del juego deben seguir siendo relativas para que funcione en subcarpetas.
- Imagen de vista previa del enlace (`assets/og.png`, 1200×630, citada en las etiquetas `og:` de `index.html` con la URL de la raíz: solo se ve cuando está en `main`). La dibuja `tools/og.html` con el código del juego (reparto y poses en `cast`). Para regenerarla, con el servidor arrancado, desde la raíz del proyecto: `& "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe" --headless=new --hide-scrollbars --force-device-scale-factor=1 --window-size=1200,630 --user-data-dir="$env:TEMP\og-chrome" --virtual-time-budget=8000 --screenshot="$PWD\assets\og.png" http://localhost:5173/tools/og.html`. WhatsApp guarda la vista previa de un enlace ya enviado.

## Pruebas

- `node tools/sim.mjs`: determinismo. Juega todos los cruces por duplicado (mandos inventados, especiales forzados) y compara el estado en cada tick; acaba con `OK …` y un hash global. Ejecutarla tras tocar la simulación o añadir personajes o especiales.
- `tools/determinismo.html` (con el servidor arrancado): las mismas partidas en el navegador. El hash debe coincidir con el de node en cualquier dispositivo; cambia cuando cambian reglas o personajes.
- `node tools/red-sim.mjs`: lockstep con red de mentira (latencia, pérdida, distintas frecuencias de pantalla); comprueba que ambos lados simulan lo mismo y que una desincronización se detecta.
- `tools/red-local.html`: dos «dispositivos» en una página, con latencia y pérdida ajustables.
- `tools/ligas-demo.html` (con el servidor arrancado): la pantalla LIGAS Y PERFIL con un servidor de mentira en memoria, para verla y probarla sin conexión ni cuenta (botones para ver con ligas, sin ligas y sin perfil).
- `node tools/i18n-check.mjs`: textos de los idiomas. Comprueba que todos tienen las mismas claves que el español, con los mismos parámetros y plurales, y que cada personaje y cada pieza tiene traducción. Ejecutarlo tras añadir textos o personajes.
- Probar otro idioma en el navegador: Ajustes → IDIOMA, o en la consola `localStorage.setItem('hf.idioma', 'en')` y recargar.
- `node tools/combate-test.mjs`: bloqueo, combos y duración media de combates IA contra IA.
- `node tools/api-test.mjs`: API de cuentas, resultados y ligas (sesión de Firebase, trofeos, cupo, ligas, progreso, borrado) con D1 simulado; no necesita Cloudflare ni Firebase.
- Salas (Worker): la primera vez `npm install` dentro de `worker/`. Para probarlas, arrancar la configuración `salas-prueba` de `.claude/launch.json` (puerto 8788, plazos cortos) y ejecutar `node tools/worker-test.mjs`.
- Jugar online en local: configuración `online` de `.claude/launch.json` o `node tools/dev-online.mjs` (juego y salas a la vez). Por separado, `node server.js` y `npm run dev -- --ip 0.0.0.0` en `worker/`. En el móvil, misma wifi y `http://<IP-del-PC>:<puerto>`; el cortafuegos debe permitir Node y `workerd` (puerto 8787). `tools/online-local.html` abre dos jugadores en una ventana (el navegador debe estar visible: oculto no refresca).
- Bot de «Buscar partida»: `?bot=1` hace que el botón vaya directo contra él (`?debug=1` muestra su nivel). `?debug=sinp2p` en un jugador impide conectar con el rival, para probar el paso a bot. Pruebas sin navegador: `node tools/bot-test.mjs`.
- Publicar el Worker (solo si cambia `worker/`; `git push` no lo actualiza): en `worker/`, `npx wrangler login` y `npm run deploy` (en PowerShell, `npx.cmd` y `npm.cmd`). `npx wrangler logout` retira el permiso. Su URL está en `src/net/config.js`.
- Secreto para borrar usuarios de Firebase: clave JSON de la cuenta de servicio `borrar-usuarios` (Google Cloud → Cuentas de servicio → Claves), guardada desde `worker/` con `Get-Content -Raw <clave.json> | npx.cmd wrangler secret put FIREBASE_SERVICE_ACCOUNT`; después se borra el archivo. Nunca en el repositorio.

## Depuración

`?remate=<id>` en la URL (sin id, Ñañi) salta el menú y empieza un combate de ese personaje contra un rival fácil que cae de un golpe, para probar su remate (la revancha lo repite).

`?entrada=<id>` o `?entrada=<id>,<id>` empieza un combate para ver esas entradas (al azar las que falten; la revancha las repite). `HF.intro.seek(1.2)` congela la presentación en ese instante.

Progreso y anuncios: `HF.progreso.get()` muestra lo guardado y `HF.progreso.reset()` lo borra (también `localStorage.removeItem('hf.progreso')`). `?anuncios=0` simula que no hay anuncios (los botones de anuncio no salen). `?bloqueo=1` quita la beta con todo abierto y prueba los candados, la rotación diaria y «Probar». Para darse monedas o rellenar algo: `HF.progreso.mutate((d) => (d.monedas = 5000))`. Con el panel del navegador oculto, `requestAnimationFrame` no corre y el combate local se pausa: para probar desde la consola, avanzar a mano con `HF.match.tick([{x:0},{x:0}])` (online, `HF.online.update(1/60)`) e `HF.intro.finish()`.

En la consola del navegador, `HF.match` es el combate en curso y `HF.ROSTER` la plantilla. Ejemplos: `HF.match.fighters[0].energy = 100`, `HF.match.fighters[1].hp = 5`.

Simular combates IA contra IA sin dibujar (para equilibrar): crear `new Match({cfgs, controllers:[new AIController(1), new AIController(1)], stage:{drawBackground(){},drawFloor(){}}, silent:true})`, asignar `m.view = {w:960,h:540,groundY:430}`, llamar `m.startCountdown()` y repetir `m.tick()` hasta `m.phase === 'over'`; el resultado queda en `m.result`.

## App Android (Capacitor)

- Probar en el móvil (conectado por USB): `npm run movil` compila, instala y abre la app (`tools/movil.mjs`, que pone solo `JAVA_HOME` y `ANDROID_HOME`). Es lo equivalente a `flutter run`, sin recarga en caliente.
- `npm run apk` en la raíz copia el juego a `www/`, lo sincroniza y compila `android/app/build/outputs/apk/debug/app-debug.apk`. Necesita `JAVA_HOME` con JDK 21 (en este PC apunta al 17: `$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-21.0.13.9-hotspot"`) y `ANDROID_HOME`. Si falla con «SDK location not found», crear `android/local.properties` (solo local, ignorado por git) con `sdk.dir=C:/Users/merca/AppData/Local/Android/Sdk`; ya existe en este PC.
- Capacitor pide Node 24; `npm run sync` lo usa con `npx -p node@24` sin cambiar el Node del sistema y sincroniza Android e iOS (`ios/` se genera en Windows, pero solo se compila en un Mac o en Codemagic).
- La versión para Play se prepara con `$env:PUBLICAR='1'; npm run sync` (anuncios reales de AdMob); sin eso, siempre anuncios de prueba.
- Móvil por USB con depuración activada: `adb install -r <apk>`; inspeccionar en `chrome://inspect`.
- Lo propio de la app está en `src/app.js` y `android/app/src/main/java/`.
