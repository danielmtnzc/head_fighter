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

Si el ganador por K.O. tiene `finisher` en su configuración (`{ type, name, combo? }`; lo tienen todos) y el combate lo admite (`Match` con `finishers: true`: local, online y bot; la demostración de los menús no), el rival no cae: fase `finishHim`, 5 s (`FINISH_WINDOW`) mareado (`state: 'dazed'`) para meter la combinación con los botones (por defecto puño, patada, especial; no hay «abajo» en los mandos). Un botón equivocado la reinicia y los primeros 0,45 s se ignoran. Al acertar, fase `finisher`: la escena (`FINISHERS[type](match, lado)`, con `update(dt)` → true al acabar y `draw(ctx, view)`) sustituye al paso y dibujo normales, el hook `onCinematic` oculta marcadores y controles, y al terminar `over` con `result.finisher`. Si se acaba el tiempo, K.O. normal. La IA remata con probabilidad 30/60/85 % según nivel.

Online: la ventana es parte de la simulación (`combo.done` entra en el hash). Durante la escena el hash solo mira fotograma, fase y resultado, así que su `update` no puede depender del azar, de la pantalla ni de `draw` en nada que cambie su duración (`t`, `freeze`, `slowmo`); al cambiar una duración, subir `RULES` (`net/config.js`).

### Escenas

Un archivo por escena, registrada en `index.js`. Regla del usuario: cada remate tiene que ser totalmente distinto (escenario, presentación, mecánica, desenlace, pose final, cartel y, si encaja, estilo gráfico); antes de crear o retocar uno, comprobar que no repite lo de otro de la tabla.

`Scene` (`scene.js`) es solo infraestructura: reloj, colocación, cámara (`camera(t)`), `hold` para el ganador, `mode`/`fate` para el rival, `extra()` para acompañantes y capas que cada escena sustituye (contrato completo en su cabecera). Duran unos 9-10 s. El cartel (`drawTitle`) debe haber desaparecido al acabar, porque la pantalla de resultado ocupa su sitio. Sin `shadowBlur` ni gradientes nuevos en cada fotograma (`cached()`), por el móvil. Si algo cae fuera de las bandas de cine, bajar el zoom: encima del suelo caben unas 370 / zoom unidades.

| id | Escena (`type`) | Ambiente y desenlace |
|---|---|---|
| rayo | `blackout` | Apagón a oscuras; el rival cae frito y tieso |
| brasas | `barbecue` | Programa de cocina; servido en plato con manzana |
| tanque | `meteor` | Radar y salto desde el espacio; enterrado hasta el cuello |
| chispa | `thousandSlaps` | Recreativa de los 90; CONTINUE? y GAME OVER |
| nani | `shootingGallery` | Feria de noche; a las estrellas y peluche de premio |
| kalong | `openBar` | Discoteca; se duerme roncando |
| jd | `giantKnight` | Película de serie B; estampado contra el objetivo |
| pipo | `xray` | Hospital y radiografía; escayolado y con muletas |
| minimocho | `greenTsunami` | Telediario del tiempo; vuelve flotando con un pez |
| mogailes | `familyBrawl` | Tebeo en viñetas; manteo y foto polaroid |
| escu | `lastRound` | Bar El Carmen a tiza; sacudido boca abajo hasta pagar |
| loison | `magicTrick` | Teatro de magia; serrado y convertido en conejo |
| huesito | `humanTower` | Lucha libre; cuenta de tres y cinturón |
| zelaking | `kingCloud` | Salón de los 70; se hincha, revienta y cae como una hoja |
| lisa | `bootCamp` | Cinta de aeróbic de los 80; rebobinado y panza arriba |
| chemi | `searchIt` | Pantalla de móvil; atrapado en un vídeo viral |
| doblev | `penalty` | Estadio de noche; el rival de portero acaba dentro de la red |
| ara | `yellowSerum` | Laboratorio de tebeo; suero amarillo y el rival convertido en bichito recluta |
| romy | `military` | Patio de cuartel al atardecer; rival rapado, de recluta y barriendo |

## IA (`src/ai/ai.js`)

`AIController(level)` con 0 fácil, 1 normal, 2 difícil. Decide cada pocas décimas según la distancia (lejos, media, cuerpo a cuerpo) con probabilidades: acercarse, esperar, retroceder, saltar con patada aérea, puñetazo, patada. Usa el especial si está cargado y el rival está dentro de `special.ai`. Esquiva con salto las entidades `dangerous` que se le acercan. El nivel acorta los tiempos de decisión y sube la probabilidad de esquivar y de usar el especial.

## Equilibrio

La duración de los combates se regula con `HEALTH_SCALE` (`config.js`), que multiplica la vida de todos; así no hay que tocar daños ni personajes. Con `HEALTH_SCALE = 2` las simulaciones IA contra IA duran unos 72 s de media (con 1 duraban 35 s y entre humanos ~30 s). El daño se reparte aproximadamente 63 % golpes básicos y 37 % especiales. En esas simulaciones Tanque y Rayo ganan más que Brasas y Chispa; es orientativo, porque depende de cómo juega la IA cada especial.
