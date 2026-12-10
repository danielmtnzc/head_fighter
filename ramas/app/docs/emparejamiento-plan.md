# Plan: «Buscar partida» con bot de reserva

Aprobado. Fases 1 a 4 hechas y probadas en local; en la 5, hecha la revisión de seguridad; Worker (con COLA_LIMIT, 30 búsquedas/min por IP) y juego publicados y probados desde un PC; falta probar con móviles. Al terminar, lo vigente pasa a `docs/claude/online.md`.

## Decidido

- Botón BUSCAR PARTIDA (cola entre desconocidos). Las salas con código no cambian.
- Sin rival en 8-15 s, bot que parezca una persona. Dificultad al azar.
- Sin nombres. El luchador se elige después de encontrar rival. Sin TURN (se verá si hay app móvil).

## Servidor

- Durable Object único `Cola` (`/cola`, WebSocket con hibernación, estado solo en el adjunto de cada conexión).
- Cliente → `buscar{v, roster}` · `cancelar` · texto `ping` cada 4 s. Cola → `rival{sala}` · `bot` · `error{code:'version'|'origen'|'abuso'}`; después cierra.
- Se empareja al que más lleve esperando con el mismo `v:roster`, plazo sin vencer y señales hace menos de 10 s. Cada búsqueda acaba en `rival` o en `bot`, nunca en los dos.
- `sala` es un id de 22 caracteres; la partida va por `/partida/<id>` con rol `emparejado` (quien llega primero es el anfitrión). No sube `PROTO`.
- Límites: `CONNECT_LIMIT`, 4 mensajes de 256 bytes por conexión, 200 esperando (el siguiente recibe `bot`).

## Cliente

- `src/net/matchmaking.js`: `buscar({onRival, onBot})` → `{cancelar()}`. A los 20 s sin respuesta, o si se cae, bot. Pestaña oculta: cancela, y al volver busca de nuevo.
- `signaling.js`: `joinMatch(id)`. `online.js`: opción `matchmade`; si no llega `hola` en 10 s, o hay fallo o salida antes del primer combate, `on.fallback({side, pick, rivalPick, ready})` sin mostrar error. Después, reglas normales.
- `src/net/bot.js`: `BotGame` con la misma interfaz pública que `OnlineGame`, sin red.
  - Nivel de IA: 0 35 %, 1 45 %, 2 20 %. Retraso propio 3 fotogramas; IA 6-12 y paradas de 0,3-0,8 s (≈5 % por segundo). `ai.js` no cambia.
  - Selección: cambia 1-3 veces, listo a los 3-9 s; a los 60 s sin que tú marques, se va.
  - Resultado: decide a 1,5-4 s; revancha 70 % si ganó, 55 % si perdió (×0,8 por revancha jugada), 15 % cambiar luchadores; si no, se va. A los 20 s sin hacer nada, se va.
  - 30 s con la pestaña oculta: derrota. Antes de la selección, «¡Rival encontrado!» 1-3 s.
- `main.js`: `startSearch`, `cancelSearch`, `startMatchmade`, `startBot`; `?bot=1` y `?debug=sinp2p` para probar.
- Lobby: tarjeta BUSCAR PARTIDA, vista «Buscando rival… 0:07» con CANCELAR.
- Con versión antigua se juega contra bot y el menú online avisa «recarga la página».

## Fases

1. Cola y salas emparejadas (`tools/worker-test.mjs`).
2. Cliente de la cola y partidas entre personas.
3. `BotGame` con `?bot=1`.
4. Paso automático a bot.
5. Revisión de seguridad, publicar el Worker (antes del `git push`), probar con móviles y documentar.
