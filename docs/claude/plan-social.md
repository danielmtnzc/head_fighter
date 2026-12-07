# Plan de enganche social y personalización

**Estado (2026-12-07), en marcha:**

- Hecho: fase 0 en el juego (`src/analitica.js`, apagada mientras `src/firebaseConfig.js` sea `null`) y la parte de servidor de la fase 1 (`worker/src/api.js`, `firebase.js`, migración `0001_cuentas.sql`; pruebas `node tools/api-test.mjs`). Nada publicado.
- Hecho: fases 3, 4 y 5 (editor de luchador, también online, y bloqueo y combos; ver `personajes.md` y `combate.md`). Cambios respecto a lo planeado: se bloquea andando hacia atrás y la patada rompe la guardia (no hay agarre), y los remates del luchador propio son los 4 de los personajes ficticios, sin escenas nuevas. Sin probar entre dos móviles. `RULES` = 7.
- Hecho: proyecto de Firebase `head-fighter` (plan Spark) con app web, Google Analytics (ubicación España, sin compartir datos con Google) y acceso anónimo (sin limpieza automática). Configuración en `src/firebaseConfig.js`; comprobado en local que sin consentimiento no se descarga nada y que al aceptar se envía a Analytics.
- Falta para el servidor (se hará desde otro PC): en `worker/`, `npm ci` y `npx wrangler login` con la cuenta de Cloudflare que ya publica las salas; `npx wrangler d1 create head-fighter`; descomentar el bloque D1 de `wrangler.toml` con su id y poner `FIREBASE_PROJECT_ID = "head-fighter"` en `[vars]`; `npx wrangler d1 migrations apply head-fighter --remote`; `npm run deploy`. Las pruebas de salas (`tools/worker-test.mjs`) pasaron el 2026-12-07.
- Hecho: fase 1 en el juego (`src/cuenta.js`, `src/ui/perfil.js`, Ajustes → CUENTA Y AMIGOS): perfil anónimo, nombre, código, amigos, copia del progreso y borrado. El perfil solo se crea si el jugador lo pide. Probado con un Firebase simulado, no contra el real ni contra una D1.
- Falta de la fase 1: desplegar el Worker con la D1 (ejecutar antes `tools/worker-test.mjs`) y activar Google en Authentication (añadir el dominio publicado a los autorizados y poner `google: true` en `src/firebaseConfig.js`). Apple, pendiente. No publicar el juego antes que el Worker: la pantalla diría que el servidor no está disponible.

Se construye encima de `plan-enganche.md`: sustituye su fase 4 en perfiles, ranking y liga, cambia cómo se ganan los trofeos y desarrolla su fase 3 (bloqueo y combos).

Fuera de este plan: grupos de amigos a medida de pago y luchadores creados con foto. Los 19 personajes actuales siguen fijos.

## Organización

| Dónde | Qué |
|---|---|
| Móvil | Monedas, cofres, desbloqueos, camino, luchador propio y copia de lo último visto de la liga |
| Firebase | Cuentas (anónima; opcional Google o Apple) y analítica |
| Worker (Cloudflare) | Une partidas, verifica la sesión de Firebase y es el único que escribe resultados |
| D1 (Cloudflare) | Jugadores, amigos, parejas, partidas y copia del progreso |

Sin Supabase.

## Trofeos (decidido: opción A)

- Se ganan solo en partidas online entre personas (sala con código o cola) y los suma el servidor: +30 al ganar, −20 al perder, mínimo 0, empate 0.
- Puntúan 5 partidas por pareja y semana (el mismo tope que la liga).
- Son los que ven los demás y los del ranking. Todos empiezan en 0.
- CPU, arcade y bots no dan trofeos.

Hoy los trofeos locales (`src/escalera.js`) mueven el camino de premios, las arenas y el nivel del bot. **Propuesta pendiente de decidir:** ese contador pasa a llamarse «puntos de camino», se queda en el móvil, da lo mismo que ahora en CPU, arcade, online y bots, y no baja al perder. Los eventos que multiplican trofeos pasan a multiplicar puntos de camino.

## Tablas de D1

- `jugadores(uid, codigo, nombre, trofeos, liga_semana, liga_puntos, creado)`: `liga_semana` evita poner todo a cero cada lunes.
- `amigos(uid, amigo)`.
- `parejas(a, b, semana, jugadas_semana, victorias_a, victorias_b)`, con `a < b`.
- `partidas(id, a, b, modo, inf_a, inf_b, estado, creada)`: se borran pasado un tiempo.
- `progreso(uid, json ≤32 KB, actualizado)`.

Límites del plan gratuito de D1: 100.000 filas escritas y 5 millones leídas al día, 5 GB. Estimación: unas 11 escrituras por partida online, unas 9.000 partidas diarias.

Reglas: escribir solo al empezar y acabar una partida online; copiar el progreso solo si cambió, al salir; el top 100 se calcula cada pocos minutos y se sirve a todos; CPU y bots no escriben resultados.

## Fases

| Fase | Qué | Tamaño |
|---|---|---|
| 0 | Firebase y analítica | S |
| 1 | Cuentas y amigos | M |
| 2 | Resultados en servidor: trofeos, liga y cara a cara | L |
| 3 | Editor: aspecto | M |
| 4 | Editor: estilo, ulti, remates y online | L |
| 5 | Bloqueo y combos (rama propia) | L |
| 6 | Ranking top 100 y disputas | M |

### 0 · Firebase y analítica

- El usuario crea el proyecto de Firebase y acepta sus condiciones.
- Aviso y consentimiento antes de activar la analítica; interruptor en ajustes.
- Eventos: abrir el juego y fin de combate por modo.
- Archivos: `src/analitica.js`, `src/firebaseConfig.js`, `main.js`, aviso de privacidad. El SDK de Firebase es la primera dependencia del juego.
- Comprobación: los eventos llegan a la consola. Éxito: tener la retención a 1 y 7 días.

### 1 · Cuentas y amigos

- Cuenta anónima al crear el perfil; «Guardar con Google o Apple» opcional (si hay Google en iPhone, Apple 4.8 pide una opción equivalente). Borrar cuenta (Apple 5.1.1(v)). Nombre elegido de una lista. Código de amigo de 8 caracteres. Pantalla Perfil. Copia del progreso.
- El Worker verifica el token de Firebase con las claves públicas de Google. Comprobar que Firebase no borre las cuentas anónimas antiguas.
- Archivos: `src/cuenta.js`, `src/ui/perfil.js`, `worker/src/api.js`, `worker/src/firebase.js`, `worker/migrations/0001_cuentas.sql`, `wrangler.toml`.
- La copia lleva la marca de la que sustituye (`PUT /progreso?marca=&base=&previo=`): si otro dispositivo escribió entre medias, 409 y el jugador elige. `GET /yo` no crea cuentas.
- Endpoints (bajo `/api`): `POST /yo`, `PUT /nombre`, `DELETE /cuenta`, `GET|PUT /progreso`, `GET|POST /amigos`, `DELETE /amigos/:codigo`. Añadir un código crea la amistad en los dos sentidos, con un máximo de 100. `POST /codigo` cambia tu código. Borrar la cuenta son dos pasos: `DELETE /cuenta` y, en el juego, borrar también el usuario de Firebase (si no, la cuenta se vuelve a crear).
- Comprobación: dos navegadores se añaden por código; entrar con Google en otro y recuperar. `tools/worker-test.mjs`.
- Éxito: al menos el 40 % de las cuentas activas con un amigo.

### 2 · Trofeos, liga y cara a cara

- `hola` lleva el token; `Room` y `Cola` crean la partida. Subir `PROTO`.
- Cada móvil informa el resultado. Solo puntúa si coinciden; si discrepan, queda en disputa; con un solo informe, a los 5 minutos cuenta como abandono del otro (alarma del `Room`).
- Liga semanal con tus amigos (victoria 3, empate 1) y marcador cara a cara.
- Separar trofeos de puntos de camino en `escalera.js`, `progreso.js`, pantallas de inicio y Trofeos.
- Bots: se muestran como CPU y avisan de que no dan trofeos (propuesta pendiente de decidir).
- Archivos: `worker/src/index.js`, `cola.js`, `comun.js`, `liga.js`, `src/net/signaling.js`, `matchmaking.js`, `online.js`, `bot.js`, `src/ui/liga.js`.
- Endpoints: `POST /resultado`, `GET /liga`, `GET /cara/:uid`.
- Éxito: sube la retención a 7 días respecto a la fase 0.

### 3 · Editor: aspecto

- Cara, pelo, accesorios, ropa y colores con las piezas de `heads.js` y `fighterRenderer.js`, con ids estables y paleta.
- Ficha: `{ v, cara, pelo, colorPelo, piel, acc, ropa, colores, estilo, ulti, entrada, remate, nombre }`.
- Piezas desbloqueables con cofres y tienda (`pz:<id>`). Solo se vende aspecto.
- Archivos: `src/characters/piezas/`, `src/characters/custom.js`, `src/ui/editor.js`, `src/coleccion.js`, `src/progreso.js`.
- Solo local. Éxito: al menos el 30 % de los jugadores crea un luchador.

### 4 · Editor completo y online

- 4 estilos equilibrados sin repartir stats; 6 a 8 ultis existentes con nombre y aspecto genéricos; entradas genéricas y 3 o 4 remates genéricos con combinaciones sin choques (`combate.md`). Estilo y ulti gratis.
- Online viaja la lista de ids, validada contra el catálogo. Aspecto, entrada y remate son solo imagen; estilo y ulti entran en el hash. Subir `RULES` y `PROTO`.
- Todo son datos, sin descargar código (Apple 2.5.2).
- Comprobación: `tools/sim.mjs` y `tools/red-sim.mjs`.

### 5 · Bloqueo y combos

- Bloquear manteniendo atrás (el agarre lo rompe), combos cortos, IA que bloquea y botón táctil si hace falta.
- Archivos: `src/characters/fighter.js`, `src/combat/combat.js`, `moves.js`, `src/ai/ai.js`, `src/input/touch.js`. Subir `RULES`.
- Éxito: combate medio entre 60 y 90 s y pesa más la habilidad.

### 6 · Ranking y disputas

- Top 100 por trofeos, con mínimo 10 partidas.
- En disputa, los dos suben sus mandos y se repite el combate con `tools/replay.mjs` (el plan gratuito del Worker no tiene CPU para hacerlo).
- Partidas de la cola solo por relé TURN, para no exponer la IP.
- Archivos: `worker/src/ranking.js`, `tools/replay.mjs`, `src/net/peer.js`, `lockstep.js`, pantalla Trofeos.
- Éxito: disputas por debajo del 1 %.

## Antes de publicar

Empaquetar como app para las tiendas (no está en estas fases), política de privacidad, edad mínima, permiso por escrito de los 19 amigos y revisar remates con drogas y mutilaciones.
