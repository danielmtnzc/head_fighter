# Plan de desarrollo: ligas privadas, temporada y trofeos

Estado: aprobado; **las 6 fases están hechas en local; falta desplegar** (pasos al final de la fase 5: migrar la D1 remota, que borra todo, y publicar el Worker, con el visto bueno del usuario; añadir antes el límite `LIGA_LIMIT`, ya en `wrangler.toml`) y publicar las páginas legales de `aevloop`. Las reglas del juego están en `plan-social.md`; aquí va cómo construirlas. Límites decididos: 50 miembros por liga y 5 ligas por jugador. Copas, ranking, disputas y Apple quedan fuera.

## Datos y calendario

- `src/calendario.js` nuevo, puro, usado por el juego y el Worker: semana y temporada desde el lunes 5-1-2026 en UTC (la temporada 12 empezó el 7-12-2026).
- `src/reloj.js` nuevo: desfase con el servidor (campo `ahora` en cada respuesta de la API), guardado para funcionar sin conexión. Sin conexión nunca usada, desfase 0. Los eventos diarios siguen en hora local.
- Base de datos desde cero (decisión del usuario: se puede borrar todo lo que hay, solo son sus pruebas). La migración `0005_ligas.sql` borra las tablas anteriores y crea:
  - `jugadores`: `trofeos_max`, `ultima` (id de la última partida puntuada) y el cupo del día (`jugadas_dia`).
  - `ligas` (id autoincremental, codigo, nombre, creador, desde, creada, miembros, alias_sig), `liga_miembros` (liga, uid, alias, entro), `liga_vetos` (liga, uid).
  - `semanas` (uid, semana, puntos, ganadas); se podan las de más de 8 semanas.
  - `liga_extra` (liga, uid, semana, puntos): los 2 puntos de más de cada duelo directo, solo en esa liga. Se poda igual y se borra con la liga o la cuenta.
  - `palmares` (liga, temporada, uid, nombre), rellenado en la primera lectura tras cerrar temporada, sin cron.
- Se elimina todo lo anterior de amigos y liga semanal: tabla `amigos`, `liga_semana`, `liga_puntos`, el cara a cara, el código de amigo, `/api/amigos`, `/api/codigo`, `/api/liga` y sus pantallas. `parejas` queda solo para el tope por pareja. Las salas online con código no cambian.

## Puntuación (`worker/src/liga.js`)

- Trofeos: +30 ganar; −5, −10 o −15 al perder según tramo; mínimo 0; empate 0.
- Se mantienen el tope de 15 victorias o empates al día, 3 partidas por pareja y día y el doble informe. Una partida bloqueada por un tope no gasta cupo.
- Cupo de 10 partidas por día (UTC), no acumulables: 3 victoria, 1 empate, iguales en todas las ligas.
- Duelo directo (nunca contra bot): +2 en `liga_extra` por cada liga compartida, solo si la partida entró en el cupo. La clasificación de una liga es `semanas` más su `liga_extra`.

## API (`worker/src/ligas.js`)

- `GET|POST /api/ligas`, `POST /api/ligas/unirse`, `GET|PUT /api/ligas/:codigo`, `DELETE /api/ligas/:codigo/yo`, `DELETE /api/ligas/:codigo/miembros/:alias`, `POST /api/ligas/:codigo/codigo`.
- Los alias de miembro no se reutilizan (`alias_sig`). Solo cuentan para el campeón anterior quienes estaban al empezar la temporada siguiente. Los topes de 50 y 5 van dentro del `INSERT`. Si sale el creador, hereda el más antiguo; si sale el último, se borra la liga.
- Borrar la cuenta borra también sus ligas, vetos y semanas.
- Código de liga de 8 caracteres, límite de intentos (`LIGA_LIMIT`), nombres revisados con `src/nombreUsuario.js`. Los miembros no ven el uid de los demás.
- Coste en D1 gratuito: unas 14 filas escritas por partida (unas 7.000 al día), más hasta 5 en un duelo directo y unas 300 leídas por consulta de una liga de 50.

## Fases

1. Calendario, migración, trofeos y puntos semanales. Pruebas en `tools/api-test.mjs`.
2. API de ligas y borrado de cuenta (restar `ligas.miembros`, traspasar o borrar sus ligas y los `liga_extra` huérfanos, en el mismo `batch`). El palmarés no puede quedarse sin datos por la poda de 8 semanas. Pruebas en `tools/api-test.mjs`. No desplegar todavía: el juego aún llama a `/amigos`, `/codigo` y `/liga`.
3. Reloj y temporada del pase (`escalera.js`, `cuenta.js`).
4. Modos: JUGAR como entrenamiento, 2 invitados del día, arcade sin trofeos, camino por trofeos del servidor (`escalera.js`, `coleccion.js`, `progreso.js`, `main.js`, `select.js`, `fighters.js`, `arcadeScreen.js`, `road.js`, `stats.js`, `tienda.js`).
5. Pantalla de ligas: se reutilizó `#screen-account` (`src/ui/perfil.js`, renombrada LIGAS Y PERFIL) en lugar de una pantalla nueva; se quitaron del juego los amigos y el código personal (`cuenta.js`, `ajustes.js`). Después, con el visto bueno del usuario (borra la D1 remota): `npx wrangler d1 migrations apply head-fighter --remote`, `npm run deploy` y prueba con dos móviles.
6. Privacidad en `index.html`, páginas legales de `aevloop` y documentación.

## Respuestas por defecto a los huecos

- El camino usa el mayor entre el contador local antiguo y `trofeos_max`; sin perfil no avanza y Online invita a crearlo.
- El online sigue dando puntos del pase. En pantalla: «puntos de liga» y «puntos del pase».
- JUGAR sigue dando monedas, XP, cofres y misiones.
- Los eventos que multiplicaban el camino pasan a multiplicar puntos del pase.
- Desempate: victorias, luego trofeos, y si no, título compartido. Campeón solo con 2 miembros con puntos o más.
- Los trofeos empiezan de cero. La inflación (+30 frente a −15) se revisa antes del ranking.
- Los invitados del día no se notan mientras `BETA_TODO_ABIERTO` esté activo.
