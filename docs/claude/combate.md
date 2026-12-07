# Combate

## Ataques básicos (`src/combat/moves.js`)

Cada movimiento tiene `startup` → `active` → `recovery` (segundos), `lunge` (impulso hacia delante), `hitbox` relativa a los pies mirando a +x, y `hit`.

- Puñetazo: rápido (0,07 s de preparación), alcance corto, 6 de daño, retroceso horizontal.
- Patada: más lenta (0,15 s), más alcance, 10 de daño, levanta y desplaza más.
- Ambos se pueden usar en el aire; se cortan al aterrizar.
- Se puede andar mientras se pega, al 70 % de la velocidad (`ATTACK_WALK` en `fighter.js`); con el especial no.

## Bloqueo y combos (valores en `moves.js`)

- **Bloqueo:** andando hacia atrás en el suelo, sin atacar. Frena lo que venga de frente: puñetazo al 20 % del daño y especial al 45 %, con menos empuje, sin efectos de estado y sin poder dejar K.O. Un especial bloqueado da la misma invulnerabilidad que recibido. Tras bloquear, 0,16 s sin actuar (`Fighter.blockT`, pose `block`).
- La **patada** rompe la guardia (`breaksGuard`).
- **Combos:** un puñetazo que entra (no bloqueado) se enlaza con otro puñetazo o una patada al acabar su fase activa, hasta 3 golpes, con el daño al 100, 85 y 70 %. Solo el golpe enlazado atraviesa la invulnerabilidad del anterior; uno suelto no.
- La IA se cubre ante puñetazos y enlaza más cuanto mayor es su nivel.
- `guarding`, `blockT`, `action.chain` y `action.chains` entran en el hash online.
- Pruebas: `node tools/combate-test.mjs` (de media, un combate IA contra IA dura unos 66 s).

## Impactos (`src/combat/combat.js`)

`tryHit(world, att, def, box, spec)` comprueba el solape entre la caja de ataque y la caja del defensor (`BODY` en `config.js`). Si hay contacto: `def.takeHit` (daño, retroceso dividido por `weight`, estado `hurt`) y `world.onHit` (estallido, congelación, sacudida, texto cómic, sonido, energía).

- Un ataque básico solo golpea una vez (`action.hit`).
- Tras recibir un golpe hay invulnerabilidad: `spec.invuln`, o por defecto `hitstun + 0,14 s`.
- `spec`: `{ damage, knockback: {x, y}, hitstun, hitstop, shake, power (1-3), invuln?, dir?, text?, color?, special? }`.

## Energía del especial

De 0 a 100. Sube sola (`100 / cooldown` por segundo), al golpear con ataques básicos (daño × 0,9) y al recibir (daño × 0,5). Empieza en 40. El especial la gasta entera.

## Reglas locas (`mods` de `Match`, solo local)

La Locura del día (`src/diario.js`) pasa `mods` al crear el combate: `gravity` (fracción de la gravedad en el aire, se compensa tras `integrate`), `speed` (pasos por tick, como `timeScale`), `energy` (energía a 100 durante `fight`), `hp` (fracción de vida inicial), `ice` (en el suelo, cada paso solo se aplica esa fracción del cambio de velocidad: resbala) e `items` (lluvia de jamones que curan un 12 % y botijos que llenan la energía, `src/engine/lluvia.js`, con `world.rng`). `mirror` (mismo personaje en los dos lados), `bigHeads` (cabezas más grandes: solo imagen, la caja de golpe no depende de la cabeza) y `roulette` (luchadores al azar en cada combate) los resuelve `main.js`. Sin `mods` el código no cambia nada: online y `tools/sim.mjs` no los pasan, y el hash no se mueve. Para llevarlos a online habría que mandarlos en la propuesta `empezar` y subir `RULES`.

## Fin del combate

K.O. cuando la vida llega a 0: cámara lenta, enfoque al perdedor, rebote, y pose de victoria del ganador. Si el tiempo (`ROUND_TIME`, 99 s) se agota gana quien conserve mayor porcentaje de vida; si empatan, empate.

## Remates (`src/combat/finishers/`)

Si el ganador por K.O. tiene `finisher` en su configuración (`{ type, name, combo? }`; lo tienen todos) y el combate lo admite (`Match` con `finishers: true`: local, online y bot; la demostración de los menús no), el rival no cae: fase `finishHim`, 5 s (`FINISH_WINDOW`) mareado (`state: 'dazed'`) para meter la combinación con los botones (por defecto puño, patada, especial; no hay «abajo» en los mandos). Un botón equivocado la reinicia y los primeros 0,45 s se ignoran. Al acertar, fase `finisher`: la escena (`FINISHERS[type](match, lado)`, con `update(dt)` → true al acabar y `draw(ctx, view)`) sustituye al paso y dibujo normales, el hook `onCinematic` oculta marcadores y controles, y al terminar `over` con `result.finisher`. Si se acaba el tiempo, K.O. normal. La IA remata con probabilidad 30/60/85 % según nivel.

Online: la ventana es parte de la simulación (`combo.done` entra en el hash). Durante la escena el hash solo mira fotograma, fase y resultado, así que su `update` no puede depender del azar, de la pantalla ni de `draw` en nada que cambie su duración (`t`, `freeze`, `slowmo`); al cambiar una duración, subir `RULES` (`net/config.js`).

### Escenas

Un archivo por escena, registrada en `index.js`. Regla del usuario: cada remate tiene que ser totalmente distinto (escenario, presentación, mecánica, desenlace, pose final, cartel y, si encaja, estilo gráfico); antes de crear o retocar uno, comprobar que no repite lo de otro de la tabla.

`Scene` (`scene.js`) es solo infraestructura: reloj, colocación, cámara (`camera(t)`), `hold` para el ganador, `mode`/`fate` para el rival, `extra()` para acompañantes y capas que cada escena sustituye (contrato completo en su cabecera). Duran unos 9-10 s. El cartel (`drawTitle`) debe haber desaparecido al acabar, porque la pantalla de resultado ocupa su sitio. Sin `shadowBlur` ni gradientes nuevos en cada fotograma (`cached()`), por el móvil. Si algo cae fuera de las bandas de cine, bajar el zoom: encima del suelo caben unas 370 / zoom unidades.

| id | Escena (`type`) | Ambiente y desenlace | Combo |
|---|---|---|---|
| rayo | `blackout` | Apagón a oscuras; el rival cae frito y tieso | PKE |
| brasas | `barbecue` | Programa de cocina; servido en plato con manzana | KEP |
| tanque | `meteor` | Radar y salto desde el espacio; enterrado hasta el cuello | EPK |
| chispa | `thousandSlaps` | Recreativa de los 90; CONTINUE? y GAME OVER | EKP |
| nani | `shootingGallery` | Feria de noche; a las estrellas y peluche de premio | PSK |
| kalong | `openBar` | Discoteca; se duerme roncando | PKS |
| jd | `villageBrawl` | Verbena del pueblo; nube de pelea, cabezazo y montón con JD sentado encima | SPK |
| pipo | `xray` | Hospital y radiografía; escayolado y con muletas | SKP |
| minimocho | `greenTsunami` | Telediario del tiempo; vuelve flotando con un pez | KSP |
| mogailes | `familyBrawl` | Tebeo en viñetas; manteo y foto polaroid | KPS |
| escu | `lastRound` | Bar El Carmen a tiza; sacudido boca abajo hasta pagar | ESP |
| loison | `badTrip` | Cartón en la lengua, mundo que se derrite y elefantes rosas; abrazado a una farola | EPS |
| huesito | `humanTower` | Lucha libre; cuenta de tres y cinturón | PSE |
| zelaking | `kingCloud` | Salón de los 70; se hincha, revienta y cae como una hoja | PES |
| lisa | `bootCamp` | Cinta de aeróbic de los 80; rebobinado y panza arriba | SPE |
| chemi | `searchIt` | Pantalla de móvil; atrapado en un vídeo viral | SEP |
| doblev | `penalty` | Estadio de noche; arranca la pierna entera y la chuta de balón, plano corto en cámara lenta, el portero acaba en la red | KSE |
| ara | `yellowSerum` | Laboratorio de tebeo; suero amarillo y el rival convertido en bichito recluta | PEK |
| romy | `military` | Patio de cuartel al atardecer; rival rapado, de recluta y barriendo | KPE |

**Combinación del remate** (`finisher.combo`): cada personaje tiene la suya, distinta de las demás; la tabla las abrevia con S = salto, P = puño, K = patada y E = especial. Hay 4 botones y 24 órdenes de tres botones distintos; `tools/sim.mjs` falla si dos personajes comparten una o si falta. Libres: `jump+kick+special`, `special+jump+kick`, `jump+special+kick`, `kick+special+jump` y `special+kick+jump`.

## IA (`src/ai/ai.js`)

`AIController(level)` con 0 fácil, 1 normal, 2 difícil. Decide cada pocas décimas según la distancia (lejos, media, cuerpo a cuerpo) con probabilidades: acercarse, esperar, retroceder, saltar con patada aérea, puñetazo, patada. Usa el especial si está cargado y el rival está dentro de `special.ai`. Esquiva con salto las entidades `dangerous` que se le acercan. El nivel acorta los tiempos de decisión y sube la probabilidad de esquivar y de usar el especial.

## Equilibrio

La duración de los combates se regula con `HEALTH_SCALE` (`config.js`), que multiplica la vida de todos; así no hay que tocar daños ni personajes. Con `HEALTH_SCALE = 1.7` (antes 2, bajado el 2026-12-02: a 2, dos CPU parejas tardaban 89 s de mediana de 99 s y el 68 % pasaba de 85 s) las simulaciones IA contra IA duran unos 75 s de mediana, solo el 14 % pasa de 85 s y no acaban por tiempo; con 1 duraban 35 s y entre humanos ~30 s (medidas antiguas). El daño se reparte aproximadamente 63 % golpes básicos y 37 % especiales. En esas simulaciones Tanque y Rayo ganan más que Brasas y Chispa; es orientativo, porque depende de cómo juega la IA cada especial.
