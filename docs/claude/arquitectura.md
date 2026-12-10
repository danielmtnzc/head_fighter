# Arquitectura

## Carpetas

```
index.html, css/style.css     interfaz DOM (menús, HUD, controles táctiles)
server.js                     servidor estático de desarrollo
assets/heads/                 fotos de cabezas (PNG/WebP)
src/main.js                   arranque, flujo de pantallas, bucle principal
src/config.js                 constantes globales y utilidades (clamp, lerp, rand, approach)
src/progreso.js               progreso guardado en el dispositivo (único módulo que usa localStorage, salvo el idioma elegido en src/i18n; ver «Progreso»)
src/i18n/                     idiomas: t(), textos por zona (es/, en/), aplicarDom para index.html (ver idiomas.md)
src/ads.js                    anuncios con recompensa: puntos, topes diarios y proveedor (simulado en la web)
src/anunciosAdmob.js          proveedor AdMob de la app: consentimiento UMP y anuncio con recompensa
src/build.js                  PRUEBA (anuncios de prueba); copiar-web.mjs lo reescribe en www/
src/firebaseConfig.js         configuración pública de Firebase (null = sin analítica ni cuentas); firebaseApp.js carga el SDK
src/analitica.js              Google Analytics, solo con consentimiento
src/cuenta.js                 perfil, ligas y copia del progreso contra worker/src/api.js (pantalla en ui/perfil.js)
src/partidas.js               avisa al servidor de cada combate online para trofeos y liga (worker/src/liga.js)
src/coleccion.js              bloqueo (BETA_TODO_ABIERTO), 2 invitados del día (solo en JUGAR), prueba, atuendos, nivel, maestría y cofres
src/diario.js                 retos diarios y Locura del día (reglas locas, solo local)
src/arcade.js                 escalera del arcade, el jefe (El Buitre) y la ascensión (vueltas sin fin, con Locuras)
src/escalera.js               camino con arenas (por los trofeos del servidor), pase de temporada, eventos con calendario y nivel del bot
src/calendario.js, src/reloj.js  semanas y temporadas en UTC (también las usa el Worker) y hora del servidor con su desfase
src/tienda.js                 ofertas del día, ruleta y entrega de premios del camino y del pase
src/engine/lluvia.js          Lluvia de jamones (locura local)
src/engine/match.js           un combate: el "mundo" compartido y sus fases
src/engine/camera.js          cámara de lucha lateral (encuadre, zoom, sacudidas)
src/engine/effects.js         partículas, estallidos, textos cómic, destellos, líneas de velocidad
src/engine/audio.js           efectos de sonido sintetizados (WebAudio): compresor, bus saturado y reverb; tone/noise admiten pan, rev, sat, lp, f2/fdur
src/physics/physics.js        gravedad, suelo, paredes, separación entre luchadores
src/combat/moves.js           datos de puñetazo y patada
src/combat/combat.js          cajas de colisión y resolución de impactos (tryHit)
src/combat/specials/          un archivo por tipo de especial + index.js (registro)
src/combat/finishers/         remates finales: ventana y combinación (index.js) y una escena por remate (ver combate.md)
src/entrances/                presentación antes del combate: intro.js (reloj, cámara, cara a cara), base.js (marionetas
                              y utilidades), index.js (registro) y una entrada por archivo (ver interfaz.md)
src/characters/defs/          una configuración por personaje (+ _plantilla.js)
src/characters/roster.js      lista de personajes disponibles
src/characters/groups.js      grupos de personajes (LPS, La Quinta del Buitre, Minaya)
src/characters/fighter.js     entidad luchador: estado, entrada, ataques, animación
src/characters/poses.js       biblioteca de poses del esqueleto
src/characters/fighterRenderer.js  dibujo del cuerpo por piezas
src/characters/heads.js       cabezas (foto o dibujo paramétrico), independientes del cuerpo
src/input/                    keyboard.js (dos esquemas), touch.js (joystick + botones)
src/ai/ai.js                  IA del rival
src/stages/                   escenarios (uno por archivo), sorteo (index.js) y piezas comunes
src/ui/hud.js, select.js      HUD y pantalla de selección
src/ui/lobby.js               pantalla online (crear o unirse a una sala)
src/ui/stats.js, rewards.js   ficha del título y pantalla de estadísticas; panel de premio del resultado
src/ui/chests.js, fighters.js, daily.js, arcadeScreen.js, modal.js, road.js, shop.js, wheel.js, hero.js
                              cofres (dibujo, huecos, apertura), Luchadores, Hoy, Arcade, ventana de aviso y toast,
                              Trofeos (camino y temporada), Tienda y ruleta
src/net/                      modo online (ver online.md): rng.js (azar con semilla), checksum.js (hash del estado),
                              inputCodec.js (mandos en 2 bytes), lockstep.js (sesión sincronizada; usa cualquier transporte { send, onMessage }),
                              signaling.js (cliente de las salas), config.js (versión de protocolo y URL del Worker),
                              peer.js (WebRTC: canales ctl e inp), online.js (flujo de una partida: sala → conexión → combate)
worker/                       Cloudflare Worker + Durable Object de las salas (no se publica en Pages)
tools/                        pruebas: determinismo (harness.js, sim.mjs, determinismo.html), lockstep (fakeNet.js, red-sim.mjs, red-local.html) y salas (worker-test.mjs)
```

## Ideas clave

- **Unidades lógicas**: la vista mide siempre 540 de alto; el ancho depende de la pantalla. El origen del mundo está en el centro del suelo: `y = 0` es el suelo y hacia arriba es negativo. El origen de un luchador son sus pies.
- **Paso fijo**: `Match.advance(dt)` acumula tiempo real y ejecuta un `tick()` por cada 1/60 s. Cada tick lee los mandos y da los pasos `step(1/60)` que toquen según `timeScale` (cámara lenta del K.O.); `hitstop` congela la simulación unos fotogramas en cada impacto.
- **Determinismo**: con la misma semilla (`seed`) y los mismos mandos por tick, dos combates son idénticos. Todo azar que afecte a la partida sale de `world.rng`; `rand()` y `Math.random` solo para efectos, cámara e IA. Nada de trigonometría en posiciones ni cajas de golpe. La simulación no lee efectos, cámara, poses ni tamaño de pantalla. El orden de los luchadores se alterna cada tick.
- **Mandos**: `tick(inputs)` recibe los de los dos y los retiene en `latch` hasta que el luchador los lee; sin argumento consulta los controladores (no durante el hitstop).
- **Fases de `Match`**: `intro` → `countdown` (3, 2, 1, ¡PELEA!) → `fight` → `ko` → `over` (con remates, `finishHim` → `finisher` antes de `over`). Los luchadores solo leen su controlador en `fight` (y el ganador en `finishHim`).
- **Controladores**: cualquier objeto con `poll(fighter, world)` que devuelva `{x, jump, punch, kick, special}` (x de -1 a 1; el resto, pulsaciones de un solo paso). Teclado, táctil e IA usan la misma interfaz; `MergedController` combina varios.
- **Mundo**: `Match` es el `world` que reciben luchadores, especiales y entidades. Ofrece `opponentOf(f)`, `spawn(entidad)`, `tryHit(att, def, box, spec)`, `fx`, `camera`, `entities`, `phase`. Una entidad es `{update(dt, world), draw(ctx), dead, owner, dangerous, x, vx}`.
- **Hooks de `Match`** hacia la interfaz: `onBanner(texto, tipo)`, `onDamage(lado)`, `onEnd(resultado)`. Con `silent: true` no suena (combate de demostración de fondo en los menús).
- **Animación por poses**: `Fighter.animName()` da el nombre de la pose según el estado; `poses.js` devuelve la pose objetivo y `animate()` interpola hacia ella. El renderer apoya en el suelo el pie más bajo y dibuja brazo trasero, piernas, torso, cabeza y brazo delantero. Los brazos y piernas se estiran "de goma" (`asF`, `lsF`…) para que los golpes sobrepasen la cabeza.
- **Online**: `main.js` crea un `OnlineGame` y llama siempre a `online.update(dt)`; mientras el combate en pantalla sea el suyo, no llama a `match.advance(dt)`. `OnlineGame` no toca el DOM: avisa con `status`, `code`, `screen`, `change` y `end`.
- **Flujo de pantallas** (`main.js`): `title` (inicio; desde ahí `stats`, `fighters`, `daily`, `arcade`, `road` o `shop`) → `select` → `vs` (presentación) → `fight` → `result`. `flowToken` invalida temporizadores, hooks y presentaciones de combates anteriores. Durante `vs` el combate no avanza en ningún modo: `Intro` corre en el bucle de pantalla con su reloj y sus marionetas, es solo imagen (no toca el combate ni su azar) y al acabar llama a `startCountdown()` o `ready()`.

## Progreso (`src/progreso.js`)

- Clave `hf.progreso` de `localStorage`, JSON con `v` (versión, ahora 3; las anteriores se migran solas): `monedas`, `monedasTotal`, `local` y `online` (`partidas`, `victorias`, `derrotas`, `empates`, `abandonos`, `remates`, `perfectas`; `local.porNivel` por dificultad), `racha.local|online` (`actual`, `mejor`), `personajes` (id → `partidas`, `victorias`, `mxp` de maestría), `dia` (`fecha`, `primeraVictoria`, `anuncios` vistos hoy por punto, `retos`, `cambios`, `locura`) y `anuncios.vistos`. Desde v2: `semilla` (azar propio: ciclo de cofres y retos), `nivel`, `xp`, `fichas` (solo de bloqueados), `objetivo` (bloqueado al que van fichas de los cofres), `desbloqueados`, `compras` (`'id:atuendo'`), `equipado`, `cofres` (`huecos` ×4 con `tipo` y `abre` en ms, `ciclo`, `gratis`, `remates`) y `arcade` (`mejor`, `completado`, `partidas`).
- Los demás módulos cambian el progreso con `progreso.mutate(fn)` (guarda al final). Tras `recordMatch`, `main.js` llama a `coleccion.afterMatch` (XP, maestría, cofre) y `diario.afterMatch` (retos, Locura), que añaden campos al premio para el panel; todo cae dentro de la misma instantánea, así que la corrección online lo deshace entero.
- Atuendos, accesorios y entradas: `coleccion.withOutfit(cfg)` devuelve una copia con los colores de `body`, un `extra` más en `head.art` y otra `entrance` (misma `id` y estadísticas). Solo para tu lado en local (combate, selección, colección); online no.
- v3 añade `trofeos`, `trofeosMax`, `camino` (tramos cobrados), `temporada` (`id`, `puntos`, `cobrados`; se pone a cero al cambiar de temporada), `accesorio` y `entrada` (id → puesto) y, en `dia`, `ruleta` y `tienda`. Los accesorios y entradas comprados se apuntan en `compras` como `acc:<id>` y `ent:<id>` (de la cuenta, valen para todos).
- v4 añade `arcade.vueltaMax` (vuelta de la ascensión más alta completada, sin tope; la migración pone 1 a quien ya había completado el arcade) e `inicio` (id del luchador elegido para el inicio; '' = automático). `arcade.escalera` (sin subir de versión) guarda la escalera a medias o `null`: `me`, `rivales`, `idx`, `continues`, `vuelta` y `caido` (se marca al empezar cada combate y lo quita ganar, empatar o continuar).
- Trofeos y pase: el camino va por los trofeos del servidor (`progreso.setTrofeos`, que se llama con `GET /yo` y con cada `/resultado`; `trofeosMax` no baja). `escalera.applyPase` corre dentro de `coleccion.afterMatch` (misma instantánea) y solo da puntos del pase en online y arcade; JUGAR es entrenamiento y no da pase ni trofeos. Escenario de los combates locales y contra el bot: `escalera.arenaStage()` (solo arenas abiertas); la demostración del menú y online con persona, como antes. La temporada usa la hora del servidor (`season()`, UTC); los eventos, el día local (`todayEvent()`).
- Al cargar, `normalize` rellena lo que falte con los valores por defecto y sanea números; un formato nuevo sube `VERSION` y añade su función a `MIGRATIONS`. Si `localStorage` falla, todo sigue en memoria (`isPersistent()`); un guardado de una versión futura no se sobrescribe.
- `main.js` registra cada combate propio al mostrar el resultado (`recordResult`): local solo contra la CPU, online siempre (bot incluido); no cuentan `?remate` ni `?entrada`. Salir de un combate empezado (menú de pausa, «Salir», cerrar la página) cuenta como derrota por abandono, sin monedas (`recordQuit`). Si el resultado online cambia después (el anfitrión corrige al invitado), se restaura la instantánea previa y se registra de nuevo.
- El marcador de la serie de revanchas vive en `main.js` (`series`), no se guarda: local, mismos luchadores y dificultad; online, la misma partida (`OnlineGame`/`BotGame`). Se reinicia al volver al título.
- Nada de esto entra en la simulación ni en el protocolo online. Anuncios: `src/ads.js` (`AD_POINTS` con su tope diario, `canShowAd`, `showAd`, `setAdProvider`); los vistos se cuentan en el progreso.
