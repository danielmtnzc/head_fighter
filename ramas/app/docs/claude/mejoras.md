# Mejoras pendientes

Análisis de qué añadir para que el juego enganche, hecho el 2026-11-30 leyendo el código y la documentación (no jugando partidas). Pensado para retomarlo desde otro chat: es autocontenido. Es una lista de ideas y de orden propuesto, no de decisiones tomadas; lo ya hecho se documenta en las demás secciones.

## Punto de partida (2026-11-30)

- 19 personajes, cada uno con especial, entrada y remate propios; 6 escenarios sorteados; modo local contra la CPU (3 dificultades) y online (código, enlace, «Buscar partida» con bot de relleno). Publicado en https://danielmtnzc.github.io/head_fighter/ (rama `main`).
- **No se guarda nada** en el dispositivo (no hay `localStorage`): ni victorias, ni rachas, ni preferencias. (Resuelto en la fase 1: `src/progreso.js`.)
- **Un jugador no tiene meta**: solo combates sueltos. Cada combate es un único asalto.
- **Poca profundidad de combate**: solo puño, patada, salto y especial. No hay bloqueo, carrera ni combos. Tras un golpe el rival es invulnerable `hitstun + 0,14 s` (`combat.js`, `fighter.js`), así que **no se pueden encadenar golpes**; los especiales con `invuln: 0` son la excepción.
- Sin música ni vibración. Sin cuentas, perfiles ni ranking. Sin canal para que los amigos manden fallos o ideas.
- Hecho el 2026-11-30: imagen de vista previa del enlace (`assets/og.png`, ver `comandos.md`) y publicación de `online` en `main`.

## Mejoras propuestas

### Motivos para volver

| Mejora | Por qué engancha | Esfuerzo |
|---|---|---|
| Modo arcade: 8 rivales seguidos, dificultad creciente y jefe final | Da una meta jugando solo | Medio |
| Desbloqueables: escenarios, aspectos alternativos, remates | Premia cada partida | Medio, más el arte |
| Estadísticas en el móvil: victorias, rachas, personaje favorito | «Una más» para no romper la racha | Bajo |
| Marcador contra el mismo rival (3-2) en las revanchas | El pique entre amigos | Bajo |
| Compartir el resultado como imagen | Trae a otros a jugar | Bajo o medio |
| Retos diarios («gana con Pipo sin saltar») | Obliga a probar personajes | Medio |

### Combate

- Bloqueo (mantener hacia atrás) y un agarre o golpe que lo rompa.
- Combos cortos (puño, puño, patada) y contador en pantalla; exige revisar la invulnerabilidad tras el golpe.
- Carrera con doble toque.
- Combates al mejor de 3, con asaltos más cortos.
- Objetos que caen (jamón, botijo) como modo opcional.

### Sensaciones

Música, vibración en Android (iPhone no la permite en web) y frases de pique entre personajes concretos.

### Más adelante

Perfiles, ranking y ligas para una app pública. Probablemente lo que más enganche, pero antes hay que resolver lo anotado en `online.md`: la IP visible entre jugadores sin TURN y que el anfitrión decida el resultado sin control.

## A debatir al llegar a la fase 4 (app pública)

No son decisiones tomadas: es lo que salió al hablarlo el 2026-12-02, para retomarlo cuando toque. Contexto: la web es la beta; la app irá a las tiendas para cualquiera, así que debe escalar. Las estadísticas de la web no se migran a la app.

- **Base de datos y cuentas.** Opciones: Supabase (Postgres, SQL para clasificaciones, temporadas e historial, coste predecible; autenticación suficiente pero con más pasos en Flutter; el plan gratuito pausa el proyecto tras una semana sin actividad y no hace copias), Firebase (mejor autenticación y encaje con Flutter, plan gratuito sin pausa, App Check; Firestore cobra por lectura y no suma ni agrupa en la consulta) o Cloudflare D1 (SQL en el mismo proveedor, pero las cuentas habría que montarlas). Inclinación provisional: Supabase para los datos; si la autenticación da problemas en Flutter, Firebase Auth solo para eso. Revisar precios al decidir. Depende de la decisión sobre Flutter.
  - Variante mixta: Firebase Auth para el inicio de sesión y Supabase para los datos. Supabase admite Firebase como proveedor de autenticación externo (el token de Firebase se valida en Supabase y su identificador de usuario manda en las reglas RLS). Pros: el mejor inicio de sesión en Flutter con SQL para la liga, y se puede cambiar de base de datos sin perder cuentas. Contras: dos proveedores, más piezas que pueden fallar, el `worker/` también tendría que validar el token de Firebase. Solo compensa si la autenticación de Supabase da problemas reales en Flutter: probarla primero. Coste verificado el 2026-12-02 en la documentación de Supabase: los usuarios externos (Firebase incluido, disponible de forma general desde enero de 2025) cuentan aparte de los propios, con 50.000 usuarios activos al mes gratis en el plan Free y 100.000 en Pro, y 0,00325 $ por usuario por encima; cada usuario cuenta una vez por ciclo y la cuota es de toda la organización. Sin verificar: lo que cobra Firebase Auth por su lado.
- **Arbitraje de resultados.** Hoy la partida va por WebRTC entre dos móviles y el anfitrión decide el ganador; el servidor no ve nada. Un ranking público necesita validarlo: servidor autoritativo (ejecuta la simulación) o verificación por repetición (cada jugador envía sus entradas y el servidor repite la partida, aprovechando que la simulación es determinista; hay que comprobar que corre en Workers). Es el trabajo más grande de la fase y no depende de la base de datos elegida.
- **Escalar el `worker/`.** Las salas ya escalan (un Durable Object por sala). Puntos débiles: la cola es un único Durable Object (dividirla por región o versión si hay picos), el TURN se paga por GB y es lo que más subirá la factura, y habrá que pasar al plan de pago de Workers.
- **Tiendas y público.** Apple exige «Iniciar sesión con Apple» si se ofrece Google; ambas tiendas exigen borrar la cuenta y sus datos desde la app; política de privacidad y RGPD; moderación si hay nombres visibles.
- **Fotos de los amigos.** Publicar sus caras en una tienda requiere su permiso por escrito; con personajes inventados o de terceros no haría falta. Condiciona qué se lanza.

## Orden propuesto

Las fases, la economía, los anuncios con recompensa y el rediseño están en `docs/claude/plan-enganche.md`, que manda sobre este apartado. Se mantienen la numeración (1 progreso, 2 metas en solitario, 3 combate, 4 app pública con perfiles y liga) y la regla: una fase cada vez, cada una en su rama, probada en `/ramas/<rama>/` antes de pasarla a `main`.

## Restricciones al implementarlo

- Todo lo que afecte a la simulación debe ser determinista (`arquitectura.md`) y, si cambia las reglas, subir `RULES` en `src/net/config.js` y pasar `node tools/sim.mjs` y `node tools/red-sim.mjs` (`online.md`).
- El modo arcade y las estadísticas son locales: no deben tocar el protocolo online. Las partidas online contra el bot cuentan como online.
- Lo guardado en el dispositivo debe tolerar datos viejos o ausentes (versionar el formato) y no romper el juego si el navegador bloquea `localStorage`.
- La web es la versión beta, donde se prueba hasta sacar la app. Las estadísticas guardadas en la web no se migrarán a la app: se pueden perder, así que basta `localStorage` sin servidor ni exportación.
- Solo español en textos y documentación. Prioridad del autor: que se pueda jugar online; perfiles, ranking y la decisión sobre Flutter, después.

## Comentarios recibidos

Lo que digan los amigos en persona (sin cuestionario). Pendiente: ir anotándolo aquí, con fecha y, si es un fallo, dispositivo.

## Grupos de pago y ranking entre amigos (analizado el 2026-12-07, sin decidir)

- **Grupo de pago hecho a mano (unos 20 €, código, personajes en la nube): no recomendado.** El trabajo por personaje no se paga, enseñar caras reales a desconocidos exige consentimiento y moderación, desbloquear con códigos choca con las normas de las tiendas y cobrar obliga a darse de alta.
- **Alternativa propuesta:** editor de personajes en el móvil, con la foto enviada solo al rival de una sala privada (por el canal WebRTC, sin guardarla en servidor); en «Buscar partida», solo personajes genéricos.
- **Lo que falta para enganchar:** cuenta mínima con código de amigo, trofeos en servidor, liga semanal entre amigos y marcador cara a cara. En un ranking solo cuentan partidas online entre personas (hoy la CPU difícil da +22 y dos amigos pueden regalarse trofeos).
