# Combate

## Ataques básicos (`src/combat/moves.js`)

Cada movimiento tiene `startup` → `active` → `recovery` (segundos), `lunge` (impulso hacia delante), `hitbox` relativa a los pies mirando a +x, y `hit`.

- Puñetazo: rápido (0,07 s de preparación), alcance corto, 6 de daño, retroceso horizontal.
- Patada: más lenta (0,15 s), más alcance, 10 de daño, levanta y desplaza más.
- Ambos se pueden usar en el aire; se cortan al aterrizar.

## Impactos (`src/combat/combat.js`)

`tryHit(world, att, def, box, spec)` comprueba el solape entre la caja de ataque y la caja del defensor (`BODY` en `config.js`). Si hay contacto: `def.takeHit` (daño, retroceso dividido por `weight`, estado `hurt`) y `world.onHit` (estallido, congelación, sacudida, texto cómic, sonido, energía).

- Un ataque básico solo golpea una vez (`action.hit`).
- Tras recibir un golpe hay invulnerabilidad: `spec.invuln`, o por defecto `hitstun + 0,14 s`.
- `spec`: `{ damage, knockback: {x, y}, hitstun, hitstop, shake, power (1-3), invuln?, dir?, text?, color?, special? }`.

## Energía del especial

De 0 a 100. Sube sola (`100 / cooldown` por segundo), al golpear con ataques básicos (daño × 0,9) y al recibir (daño × 0,5). Empieza en 40. El especial la gasta entera.

## Fin del combate

K.O. cuando la vida llega a 0: cámara lenta, enfoque al perdedor, rebote, y pose de victoria del ganador. Si el tiempo (`ROUND_TIME`, 99 s) se agota gana quien conserve mayor porcentaje de vida; si empatan, empate.

## Remates (`src/combat/finishers/`)

Si el ganador por K.O. tiene `finisher` en su configuración (`{ type, name, combo? }`; lo tienen todos) y el combate es local (`Match` con `finishers: true`; online, bot y demostración no), el rival no cae: fase `finishHim`, 5 s (`FINISH_WINDOW`) mareado (`state: 'dazed'`) para meter la combinación con los botones (por defecto puño, patada, especial; no hay «abajo» en los mandos). Un botón equivocado la reinicia y los primeros 0,45 s se ignoran. Al acertar, fase `finisher`: la escena (`FINISHERS[type](match, lado)`, con `update(dt)` → true al acabar y `draw(ctx, view)`) sustituye al paso y dibujo normales, el hook `onCinematic` oculta marcadores y controles, y al terminar `over` con `result.finisher`. Si se acaba el tiempo, K.O. normal. La IA remata con probabilidad 30/60/85 % según nivel.

Antes de activarlos online: la ventana y la escena tienen que ser deterministas y estar en el hash, y hay que subir `PROTO`.

### Escenas

Cada personaje tiene la suya (un archivo por escena, registrada en `index.js`). Todas heredan de `Scene` (`scene.js`, con el guion común y las utilidades de dibujo en su cabecera): 0-0,8 s se colocan, 0,85-2,2 viñeta con la cara (`static shout`), actuación propia (`act(t)`) hasta `hitAt`, y en `winAt` pose de victoria y rótulo (`static title`); acaban 1,5 s después (unos 9 s en total). El rival se maneja con `mode` (pose) y `fate` (desplazado, girado, aplastado, teñido u oculto); el ganador, con `hold(pose, { prop, form })`; los acompañantes, con `extra()` (`behind` = detrás de los luchadores). Si cae fuera de las bandas de cine, bajar el zoom en `camera(t)`: encima del suelo caben unas 370 / zoom unidades.

| id | Escena (`type`) | Remate |
|---|---|---|
| rayo | `blackout` | El apagón |
| brasas | `barbecue` | La barbacoa |
| tanque | `meteor` | El meteorito |
| chispa | `thousandSlaps` | Las cien tortas |
| nani | `shootingGallery` | La caseta de feria |
| kalong | `openBar` | Barra libre |
| jd | `giantKnight` | Mini Peka gigante |
| pipo | `xray` | La radiografía |
| minimocho | `greenTsunami` | El tsunami verde |
| mogailes | `familyBrawl` | Los primos al completo |
| escu | `lastRound` | La última ronda |
| loison | `magicTrick` | El truco final |
| huesito | `humanTower` | La familia entera |
| zelaking | `kingCloud` | El rey de la nube |
| lisa | `bootCamp` | Cien burpees |
| chemi | `searchIt` | Lo he buscado |

## IA (`src/ai/ai.js`)

`AIController(level)` con 0 fácil, 1 normal, 2 difícil. Decide cada pocas décimas según la distancia (lejos, media, cuerpo a cuerpo) con probabilidades: acercarse, esperar, retroceder, saltar con patada aérea, puñetazo, patada. Usa el especial si está cargado y el rival está dentro de `special.ai`. Esquiva con salto las entidades `dangerous` que se le acercan. El nivel acorta los tiempos de decisión y sube la probabilidad de esquivar y de usar el especial.

## Equilibrio

La duración de los combates se regula con `HEALTH_SCALE` (`config.js`), que multiplica la vida de todos; así no hay que tocar daños ni personajes. Con `HEALTH_SCALE = 2` las simulaciones IA contra IA duran unos 72 s de media (con 1 duraban 35 s y entre humanos ~30 s). El daño se reparte aproximadamente 63 % golpes básicos y 37 % especiales. En esas simulaciones Tanque y Rayo ganan más que Brasas y Chispa; es orientativo, porque depende de cómo juega la IA cada especial.
