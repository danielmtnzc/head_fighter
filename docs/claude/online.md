# Modo online

Partidas 1 contra 1 con código o enlace (`?sala=ABCD`), selección de luchador y revancha. Sin cuentas ni ranking. Pantallas y comportamiento visible: `interfaz.md`; cómo probarlo y publicarlo: `comandos.md`.

## Piezas

| Archivo | Qué hace |
|---|---|
| `worker/src/index.js` | Worker + un Durable Object `Room` por código: sienta a dos, reenvía su señalización y entrega STUN/TURN. No sabe nada del juego. `cola.js` es la cola de «Buscar partida» (Durable Object único `Cola`) |
| `src/net/config.js` | `PROTO` y `WORKER_URL` (en localhost o red local, `ws://<host>:8787`; si no, el Worker publicado) |
| `src/net/signaling.js` | Cliente de la sala: código, token de asiento, pings y reconexión |
| `src/net/peer.js` | WebRTC: oferta/respuesta (la hace el anfitrión), canales `ctl` (fiable) e `inp` (sin orden ni reenvíos), ping, `restart()` |
| `src/net/lockstep.js` | Sesión sincronizada de un combate sobre cualquier transporte `{ send, onMessage }` |
| `src/net/inputCodec.js`, `rng.js`, `checksum.js` | Mandos en 2 bytes, azar con semilla, hash del estado |
| `src/net/online.js` | `OnlineGame`: fases `room → select → vs → fight → result`, mensajes y desconexiones. No toca el DOM |
| `src/ui/lobby.js` | Buscar partida, crear o unirse a una sala y compartir el enlace |
| `src/net/matchmaking.js` | Cliente de la cola: `findMatch` acaba en sala del rival o en «toca bot» |
| `src/net/bot.js` | `BotGame`: rival IA sin red con la misma interfaz que `OnlineGame` (tiempos y probabilidades, en sus constantes). Lo que main.js use de una partida online tienen que ofrecerlo los dos |

Los protocolos de mensajes están descritos en la cabecera de cada archivo (sala: `worker/src/index.js`; partida: `online.js`; señales WebRTC: `peer.js`; paquete de mandos: `lockstep.js`).

## Cómo funciona

1. El anfitrión genera un código de 4 letras (sin I ni O) y crea la sala; el invitado se une.
2. La sala manda `emparejados{ice, ronda}`; los dos negocian WebRTC a través de ella y desde ahí hablan directamente.
3. Se intercambian `hola` (versión y hash de `RULES` + `ROSTER`: distintos → «recargad la página») y el estado de selección.
4. El anfitrión (lado 0, izquierda) decide semilla, retraso y personajes. El invitado es el lado 1.
5. Lockstep: solo viajan los mandos. El leído en el fotograma F se aplica en F + `delay` (`delayFor(rtt)`, de 3 a 7); sin los dos mandos no se avanza. Cada paquete repite los no confirmados y lleva un hash cada 30 fotogramas.

## Buscar partida

1. `findMatch` entra en la cola (`/cola`, protocolo en `cola.js`). En 8-15 s contesta `rival{sala}` o `bot`; sin servidor, bot. Solo se emparejan juegos con la misma versión y `ROSTER`.
2. Los dos entran en `/partida/<id>` y siguen como en una sala con código (`OnlineGame.joinMatch`).
3. Antes del primer combate, si no se conecta en 10 s, el rival calla 10 s, sale de la app 30 s o se va: `on.fallback` y sigue `BotGame` con lo ya elegido, sin mostrar error. Después rigen las reglas de abajo.
4. Contra el bot se enseña «¡Rival encontrado!» 1-3 s. Con una versión antigua se juega contra bot y el menú online pide recargar.

El juego va a ser una app pública. Entre desconocidos, sin TURN cada uno puede ver la IP pública del otro, y el anfitrión decide el resultado sin control: resolver ambas cosas antes de perfiles o ranking.

## Reglas al cambiar el juego

- Todo lo que afecte a la partida tiene que ser determinista (`arquitectura.md`). Tras tocar la simulación: `node tools/sim.mjs` y `node tools/red-sim.mjs`.
- Si cambia un protocolo de forma incompatible, subir `PROTO` en `src/net/config.js` **y** en `worker/src/comun.js`, y volver a publicar el Worker. El hash de `ROSTER` no detecta cambios de reglas o de código de especiales y remates: ahí hay que subir `RULES` (`src/net/config.js`), que va dentro de ese hash y no obliga a publicar el Worker (compartido con la web de `main`; `PROTO` queda para cambios de protocolo).
- Los campos de personaje que son solo imagen (`VISUAL_ONLY` en `online.js`, hoy `entrance`) no entran en el hash. El combate empieza cuando los dos terminan o saltan su presentación (`ready()`).
- Lo que llega del otro dispositivo se valida antes de usarlo (`online.js`).
- La progresión (`progreso.js`, `coleccion.js`, `diario.js`) no entra en el protocolo: online se juega con `ROSTER[i]` tal cual, sin atuendos ni locuras (`Match` sin `mods`). Con bloqueo de personajes, cada uno solo puede marcar los suyos en la selección, pero el rival puede llevar cualquiera. Pendiente (plan-enganche.md): que el rival vea tu atuendo, que exige enviarlo en la selección y subir `PROTO`. Lo único que la progresión cambia en online es local a tu móvil: contra el bot, su nivel sale de tus trofeos (`escalera.botLevel`, se asigna a `BotGame.level` al crearlo) y el escenario de tus arenas; contra una persona el escenario sigue siendo `stageFor(semilla)`.
- El juego se publica con `git push`; el Worker, con `npm run deploy`. Son independientes.
- Invitaciones en la app: «Enviar código» manda `https://<worker>/s/ABCD` (`enlaceSala` en `src/net/config.js`). Android abre la app (`intent-filter` con `autoVerify` y `assetlinks.json` de `worker/src/invitacion.js`) y `src/main.js` entra en la sala; si no, se ve una página con el código. La huella de `FIRMAS` es la de depuración: al publicar en Google Play, añadir la de Play y quitar esa. El dominio está repetido en `AndroidManifest.xml`. La vista previa del enlace usa `worker/public/og.png`, copia de la de `main`.

## Desconexiones

- Sin recibir nada en 3 s se rehace la conexión cada 5 s (sin cortar un intento en marcha) y se manda `sigo` por la sala.
- 30 s fuera de la app o sin conexión: derrota por abandono. Quien no llega a la sala cierra con «Se ha perdido la conexión»; si llegan los dos pero no entre sí, no gana nadie.
- Salir a propósito (`adios`) es perder; cerrar por un fallo (`corte`) no. Un combate ya decidido no se pierde por un corte. Si los resultados difieren, manda el anfitrión.
- Hasta que los dos coinciden por primera vez, la sala guarda el asiento 5 min (el creador sale de la app para mandar el código); después, 60 s.

Con el ganador ya decidido (ventana de remate, escena o K.O.), si el rival lleva 8 s sin mandar nada se da el resultado y el combate termina solo; la sesión queda en `hold()`: no simula, pero sigue mandando los mandos que al rezagado le faltan.

## Servidor publicado

- `https://head-fighter-salas.headfighter.workers.dev` (responde «Head Fighter: salas»). Cuenta de Cloudflare del autor, plan gratuito.
- Solo acepta navegadores de las webs de `ALLOWED_ORIGINS` (`worker/wrangler.toml`), localhost y red local. Límites por IP y por conexión contra abusos; un ataque puede agotar el cupo diario, sin coste.
- Estado en el panel de Cloudflare (Workers & Pages → `head-fighter-salas`) o en directo con `npx wrangler tail`.
- **TURN sin activar** (solo STUN). El código ya pide credenciales si existen los secretos `TURN_KEY_ID` y `TURN_API_TOKEN` (`npx wrangler secret put …`; nunca en el repositorio). No se ha probado con TURN real.

## Interfaz

Pantallas en `interfaz.md`. Los nombres de usuario de los rivales sí se ven (viajan en el mensaje `hola` y se vuelven a filtrar al recibirlos; sin avatares), sin contador de jugadores conectados y sin unirse solo al escribir la cuarta letra (el usuario quiere revisar el código antes).

## Probado y pendiente

- Probado con dos móviles desde la web publicada, en wifi y datos (las cuatro combinaciones): todas conectan, ida y vuelta 9-115 ms, retraso 3-5, 150-340 esperas por combate, tirones casi imperceptibles. Si molestasen con datos, la mejora anotada es un fotograma más de retraso en conexiones lentas.
- «Buscar partida», probado en la web publicada con dos jugadores en un mismo PC (emparejan, pelean, abandono, paso a bot sin conexión y jugando solo). Falta probarlo con móviles.
- El rediseño de las pantallas online no se ha probado con dos jugadores conectados (llegada del rival a una sala, «¡A PELEAR!» y paso a la selección) ni la parada de la ruleta en silueta.
- `?debug=1` muestra ida y vuelta, retraso, fotograma, esperas y sincronía.
- Sin probar: cortar la red del móvil a mitad de combate en la web publicada, publicar el Worker durante una partida, y en iPhone que `pagehide` no salte al cambiar de app.

## Luchador propio

La posición `ROSTER.length` significa «mi luchador propio»: `yo` lleva su `ficha` (ids) y `empezar` las dos (`fichas`). El rival la pasa por `limpiarFicha` y construye la configuración con `buildCustom`. Estilos, ultis y remates de `piezas.js` entran en `rosterHash`.
