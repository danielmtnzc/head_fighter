# Plan de enganche social y personalización

**Estado (2026-12-07), en marcha:**

- Hecho: fase 0 en el juego (`src/analitica.js`, apagada mientras `src/firebaseConfig.js` sea `null`) y la parte de servidor de la fase 1 (`worker/src/api.js`, `firebase.js`, migración `0001_cuentas.sql`; pruebas `node tools/api-test.mjs`). El juego aún sin publicar.
- Hecho: fases 3, 4 y 5 (editor de luchador, también online, y bloqueo y combos; ver `personajes.md` y `combate.md`). Cambios respecto a lo planeado: se bloquea andando hacia atrás y la patada rompe la guardia (no hay agarre), y los remates del luchador propio son los 4 de los personajes ficticios, sin escenas nuevas. Sin probar entre dos móviles. `RULES` = 7.
- Hecho: proyecto de Firebase `head-fighter` (plan Spark) con app web, Google Analytics (ubicación España, sin compartir datos con Google) y acceso anónimo (sin limpieza automática). Configuración en `src/firebaseConfig.js`; comprobado en local que sin consentimiento no se descarga nada y que al aceptar se envía a Analytics.
- Hecho (2026-12-07): Worker publicado con la D1 `head-fighter` (Europa occidental) y las dos migraciones aplicadas. Cambios de esquema futuros: `npx wrangler d1 migrations apply head-fighter --remote` desde `worker/` y después `npm run deploy`.
- Hecho: fase 1 en el juego (`src/cuenta.js`, `src/ui/perfil.js`, Ajustes → CUENTA Y AMIGOS): perfil anónimo, nombre, código, amigos, copia del progreso y borrado. El perfil solo se crea si el jugador lo pide. Probado con un Firebase simulado, no contra el real ni contra una D1.
- Hecho (2026-12-07): acceso con Google activado en Authentication (proyecto en la cuenta danimc1079; dominio `danielmtnzc.github.io` autorizado) y código de acceso con Google y Apple. Vincular una cuenta anónima conserva usuario y datos; si el acceso ya tenía perfil, se pasan los amigos y el jugador elige el progreso (código y trofeos anónimos se borran). Probado solo con Firebase simulado.
- Borrado completo: el Worker elimina también el usuario de Firebase (`worker/src/usuario.js`) con la cuenta de servicio `borrar-usuarios` (solo rol de administrador de Authentication). El secreto `FIREBASE_SERVICE_ACCOUNT` está puesto; probado en producción (2026-12-07) crear y borrar un perfil anónimo, con `usuario: true`.
- Falta de la fase 1: Apple. Necesita Apple Developer Program (de pago): Services ID con retorno `https://head-fighter.firebaseapp.com/__/auth/handler` y una clave; el usuario las pone en Authentication y después `apple: true` en `src/firebaseConfig.js`.
- Hecho: fase 2 (trofeos, liga semanal y cara a cara; pantalla AMIGOS Y LIGA y botón LIGA en el inicio). Probada en local, no contra la D1 real. 

**Por dónde seguir** (rama `social`):

1. Apple (ver arriba), cuando el usuario tenga la cuenta de desarrollador. No bloquea publicar.
2. Publicar el juego desde `social` (la web publicada sigue en una versión anterior).
3. Probar con dos móviles: perfil, código de amigo, partida online, liga, luchador propio, bloqueo y combos. En producción solo se ha comprobado que la API responde 401 sin sesión válida y que las salas aceptan conexiones.
4. Después: fase 6 (ranking y disputas).

- Hecho (2026-12-08): nombre de usuario libre (`src/nombreUsuario.js`, `PUT /nombre {nombre}`), filtrado en el servidor, con el primer nombre y una corrección libres y después un cambio cada 30 días (migraciones `0003` y `0004`, aplicadas y Worker publicado el 2026-12-08). Se muestra a los rivales online y se puede denunciar (ver `interfaz.md`). Los términos de aevloop.com prohíben los nombres ofensivos.

Por revisar: los bots puntúan y se presentan como personas, lo que contradice las reglas contra el engaño de `plan-enganche.md`. El Worker no tiene los secretos TURN (son opcionales).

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

## Trofeos y liga (hecho)

- Los suma solo el servidor (`worker/src/liga.js`): +30 ganar, −20 perder, mínimo 0. Liga semanal entre amigos: ganar 3, empatar 1; empieza cada lunes (UTC).
- Los rivales automáticos **cuentan como online** y se presentan como personas (decisión del usuario).
- Topes contra trampas: nadie suma más de 15 victorias o empates al día (al llegar, tampoco resta) y cada pareja puntúa 5 partidas por semana. El cara a cara cuenta siempre.
- Con dos cuentas puntúa si los dos informan lo mismo; con un informe, a los 5 minutos; si discrepan no puntúa. Contra el bot se cree al móvil; dejado a medias cuenta como derrota pasados 10 minutos.
- El juego da de alta el combate al empezar a pelear (`src/partidas.js`); en salas el Worker comprueba el token de asiento. No cambia el protocolo (`PROTO` sigue en 1).
- El contador local antiguo son los **puntos de camino** (en el código sigue siendo `trofeos`): mueven camino y arenas, no bajan al perder. El nivel del bot sale del historial online.

## Tablas de D1

Definidas en `worker/migrations/`: `jugadores`, `amigos`, `progreso`, `partidas` y `parejas`.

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

- Cuenta anónima al crear el perfil; «Guardar con Google o Apple» opcional (si hay Google en iPhone, Apple 4.8 pide una opción equivalente). Borrar cuenta (Apple 5.1.1(v)). Nombre de usuario (al azar al crear; después texto libre, ver arriba). Código de amigo de 8 caracteres. Pantalla Perfil. Copia del progreso.
- El Worker verifica el token de Firebase con las claves públicas de Google. Comprobar que Firebase no borre las cuentas anónimas antiguas.
- Archivos: `src/cuenta.js`, `src/ui/perfil.js`, `worker/src/api.js`, `worker/src/firebase.js`, `worker/migrations/0001_cuentas.sql`, `wrangler.toml`.
- La copia lleva la marca de la que sustituye (`PUT /progreso?marca=&base=&previo=`): si otro dispositivo escribió entre medias, 409 y el jugador elige. `GET /yo` no crea cuentas.
- Endpoints (bajo `/api`): `POST /yo`, `PUT /nombre`, `DELETE /cuenta`, `GET|PUT /progreso`, `GET|POST /amigos`, `DELETE /amigos/:codigo`. Añadir un código crea la amistad en los dos sentidos, con un máximo de 100. `POST /codigo` cambia tu código. Borrar la cuenta son dos pasos: `DELETE /cuenta` y, en el juego, borrar también el usuario de Firebase (si no, la cuenta se vuelve a crear).
- Comprobación: dos navegadores se añaden por código; entrar con Google en otro y recuperar. `tools/worker-test.mjs`.
- Éxito: al menos el 40 % de las cuentas activas con un amigo.

### 2 · Trofeos, liga y cara a cara

Hecho (ver arriba). Falta probarlo contra la D1 real y entre dos dispositivos. Éxito: sube la retención a 7 días respecto a la fase 0.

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

Empaquetar como app para las tiendas (no está en estas fases; las cuentas de Play Console y Apple ya existen) y permiso por escrito de los amigos.

- Páginas legales publicadas en `aevloop.com/{privacy,terms,delete-data}/head-fighter` (repositorio `aevloop`) y enlazadas desde la pantalla Privacidad. Si cambia lo que se guarda o se envía, actualizar las dos. Ponen 14 años como edad mínima.
- Correo (decisión del usuario): en el juego y las páginas, `aevloop.dev@gmail.com`; en Firebase se queda el del propietario, sin añadir otra cuenta.
- Bots (decisión del usuario): simulan ser jugadores y puntúan. Avisado en privacidad y términos; sin chat ni afirmar que son personas.
- Rama `sin-beta`: muestra con los personajes bloqueados (`?beta=1` los abre).
- Remates: el usuario los quiere como están. Riesgo de rechazo en Apple (1.4.3, drogas y alcohol en exceso): `badTrip`, `kingCloud` y `openBar`.
