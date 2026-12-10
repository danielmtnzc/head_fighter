# Plan social: ligas, trofeos y ranking

Solo lo pendiente y los datos necesarios para hacerlo. Ya están hechos: analítica, cuentas, trofeos, nombre de usuario, editor de luchador, bloqueo y combos. Ligas privadas, temporada y trofeos nuevos están programados y publicados (cómo, en `plan-ligas.md`).

## Ligas privadas (decidido el 2026-12-08, programado)

Sustituyen a los amigos y a la liga semanal entre amigos, que se eliminan junto con los datos actuales de la base.

- Un jugador puede estar en varias ligas, que se entran con un código. Cada liga es la clasificación de sus miembros.
- Solo puntúan las partidas online (bots incluidos).
- Cupo: puntúan las 10 primeras partidas online de cada día, se ganen o se pierdan. Victoria 3, empate 1, derrota 0.
- Duelo directo: ganar a alguien que comparte liga contigo vale 5 en vez de 3, solo en las ligas que compartís. En tus otras ligas esa victoria vale 3.
- Salvo ese extra, los puntos de la semana son los mismos en todas las ligas del jugador.
- Temporada de 4 semanas (suma de las semanas): ganador de la jornada cada semana y campeón al final.
- Liga creada a mitad de temporada: cuenta desde la semana en que se crea, todos a cero, y termina con las demás. Con menos de 2 semanas no se nombra campeón. Quien entra tarde suma lo que hizo desde que la liga empezó esa temporada.
- El servidor tendrá que guardar los puntos por semana (hoy solo guarda la semana en curso).
- Límites: 50 miembros por liga y 4 ligas por jugador. El 10 diario del cupo se ajustará con datos de uso.

## Temporada, trofeos y modos (decidido el 2026-12-08, programado)

- La temporada va por **puntos** y dura **4 semanas (28 días)**, desde un lunes. El camino va por **trofeos** y no se reinicia.
- La liga y el pase de temporada **terminan a la vez**, el lunes a las 00:00 UTC. Las fechas las marca el servidor, no el móvil.
  - Hecho: pase y liga cuentan con `src/calendario.js` (UTC, desde el lunes 5 de enero de 2026). El pase usa la hora del servidor de `src/reloj.js`: cada respuesta de la API lleva `ahora` y el desfase se guarda en `ajustes.reloj`, así que sin conexión sigue con el último conocido (0 si nunca hubo).
- ONLINE da y quita trofeos y da puntos de liga, contra personas y contra bots.
- Trofeos: ganar da siempre +30. Perder quita 5 con menos de 150 trofeos, 10 de 150 a 299 y 15 desde 300.
- El modo JUGAR pasa a ser de **entrenamiento**: no da trofeos, puntos de liga ni puntos de temporada. Se usan los personajes del jugador más **2 invitados del día**, los mismos para todos; solo valen ahí y llevan un botón «Conseguir».
- El arcade da puntos de temporada y sus premios (monedas, cofres, personajes), pero no trofeos ni puntos de liga.

## Cómo funciona el servidor publicado (anterior a las ligas)

- `worker/src/liga.js`: +30 ganar, −20 perder, mínimo 0. Liga semanal entre amigos: ganar 3, empatar 1; empieza cada lunes (UTC).
- Topes: 15 victorias o empates al día (al llegar, tampoco resta) y 5 partidas puntuables por pareja y semana. El cara a cara cuenta siempre.
- Con dos cuentas puntúa si los dos informan lo mismo; con un informe, a los 5 minutos; si discrepan no puntúa. Contra el bot se cree al móvil; dejado a medias es derrota a los 10 minutos.
- El juego da de alta el combate al empezar (`src/partidas.js`); en salas el Worker comprueba el token de asiento.
- Hecho en el juego: el camino va por los trofeos del servidor, JUGAR es entrenamiento con 2 invitados del día y el arcade solo da pase (15, jefe 40; online 10; jugar 3). Los eventos del calendario multiplican puntos del pase (finde: online y arcade ×1,5). El nivel del bot sale de los trofeos.
- El perfil solo se crea si el jugador lo pide (`GET /yo` no crea cuentas).
- API bajo `/api`: `POST /yo`, `PUT /nombre`, `POST /codigo`, `DELETE /cuenta`, `GET|PUT /progreso`, `GET|POST /amigos`, `DELETE /amigos/:codigo` (máximo 100 amigos), `POST /denuncia`. La copia del progreso usa `?marca=&base=&previo=` y responde 409 si otro dispositivo escribió entre medias.
- D1 `head-fighter` (Europa occidental): tablas en `worker/migrations/`. Cambios de esquema: `npx wrangler d1 migrations apply head-fighter --remote` desde `worker/` y después `npm run deploy`.
- Plan gratuito de D1: 100.000 filas escritas y 5 millones leídas al día, 5 GB. Unas 11 escrituras por partida online. Escribir solo al empezar y acabar; copiar el progreso solo si cambió.
- Firebase `head-fighter` (plan Spark, cuenta danimc1079): anónimo (sin limpieza automática; ya no se crean nuevos), Google, correo y contraseña (sin el enlace de acceso sin contraseña) y analítica con consentimiento. Plantillas de correo (verificación, restablecer contraseña, cambio de correo): idioma español, remitente «Head Fighter» desde `noreply@head-fighter.firebaseapp.com`, respuesta a `aevloop.dev@gmail.com` y la página de acción por defecto de Firebase. Correo de asistencia del proyecto (lo ve la pantalla de acceso de Google): `aevloop.dev@gmail.com`, nunca el personal. Solo se puede elegir el de la cuenta con la que se entra en la consola; `aevloop.dev` es propietaria del proyecto para poder cambiarlo.

## Pendiente

### Copas (fase posterior a las ligas)

- Una copa eliminatoria por liga cada fin de semana, con plazo por ronda. Necesita avisos al móvil.
- Sin decidir: duelos en directo (recomendado) o reto de puntuación asíncrono.
- Los torneos especiales usan reglas rotativas incluidas en la app (gravedad baja, energía doble…), no habilidades nuevas.
- Copa mensual y más formatos solo si la semanal se juega. Sin cuotas de entrada ni premios con dinero.

### Ranking y disputas

- Top 100 por trofeos, con mínimo 10 partidas, calculado cada pocos minutos.
- En disputa, los dos suben sus mandos y se repite el combate con `tools/replay.mjs` (el plan gratuito del Worker no tiene CPU para hacerlo).
- Partidas de la cola solo por relé TURN, para no exponer la IP (el Worker aún no tiene los secretos TURN).
- Archivos: `worker/src/ranking.js`, `tools/replay.mjs`, `src/net/peer.js`, `lockstep.js`, pantalla Trofeos. Éxito: disputas por debajo del 1 %.

### Cuentas y pruebas

- Acceso con Apple: necesita Apple Developer Program, un Services ID con retorno `https://head-fighter.firebaseapp.com/__/auth/handler` y una clave en Authentication; después `apple: true` en `src/firebaseConfig.js`.
- Probar con dos móviles y contra el Firebase y la D1 reales: perfil, Google, código de amigo, online, liga, luchador propio, bloqueo y combos.

## Antes de publicar

- Permiso por escrito de los amigos.
- Páginas legales en `aevloop.com/{privacy,terms,delete-data}/head-fighter` (repositorio `aevloop`), enlazadas desde Privacidad. Si cambia lo que se guarda o se envía, actualizarlas. Actualizadas el 2026-12-09 para las ligas (sin amigos); están en el repositorio `aevloop` sin confirmar ni publicar. Ponen 14 años como edad mínima.
- Correo (decisión del usuario): `aevloop.dev@gmail.com` en el juego y las páginas.
- Bots (decisión del usuario): simulan ser jugadores y puntúan; avisado en privacidad y términos, sin chat ni afirmar que son personas. Contradice las reglas contra el engaño de `plan-enganche.md`.
- Remates: el usuario los quiere como están. Riesgo de rechazo en Apple (1.4.3): `badTrip`, `kingCloud` y `openBar`.

Fuera de este plan: grupos de amigos de pago y luchadores creados con foto.
