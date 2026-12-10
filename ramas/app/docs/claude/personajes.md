# Personajes

Cada personaje es un objeto de configuración en `src/characters/defs/<id>.js`. El motor lo interpreta; añadir un personaje no requiere tocar el motor.

## Luchador propio (editor)

**Oculto por ahora:** `LUCHADOR_PROPIO = false` en `src/characters/custom.js`; solo se juega con los predefinidos. Quita el botón del editor, deja `PLANTILLA` igual a `ROSTER`, no regala piezas en los cofres y el online rechaza esa posición. El código y la ficha guardada se conservan: para recuperarlo, ponerlo a `true`. Lo que sigue describe el modo activado.

Cada jugador compone el suyo con piezas de `src/characters/piezas.js`; `custom.js` convierte la ficha (solo ids) en una configuración normal con `id: 'propio'`. Reglas:

- `MIO` es siempre el mismo objeto y es el último de `PLANTILLA` (`ROSTER` + 1): selección, online, arcade y estadísticas usan `PLANTILLA`; colección, tienda, cofres de fichas y rivales usan `ROSTER`.
- Solo se vende aspecto (`precio`; se guarda en `compras` como `pz:<grupo>-<id>`, y los cofres de plata, oro y épico pueden regalarlo). Estilos (4), ultis (7), remates (4) y entradas (5) son gratis y reutilizan los tipos de especial y las escenas de los personajes ficticios.
- Todo lo que llega de fuera pasa por `limpiarFicha`.
- Pantalla `src/ui/editor.js` (desde Luchadores o tocando tu luchador en el inicio). Se guarda en `progreso.luchador` (v5).

## Añadir un amigo

El proceso habitual (caricatura a partir de la foto) está en docs/claude/monigotes.md. Alternativa con foto recortada:

1. Guardar su foto en `assets/heads/` (PNG o WebP, recortada a la cara, mejor cuadrada y con fondo transparente).
2. Copiar `src/characters/defs/_plantilla.js` con otro nombre y rellenarlo.
3. Importarlo en `src/characters/roster.js` y añadirlo a `ROSTER`. Aparece solo en la selección, el HUD y la presentación (con la entrada genérica mientras no tenga la suya).

Textos en otros idiomas: el def se escribe en español y no se traduce dentro (forma parte del hash del online). Sus textos (tagline, especial, frase, onomatopeya, remate) se traducen en `src/i18n/en/personajes.js` con claves `pj.<id>.*`. Ver docs/claude/idiomas.md.

## Campos

- `id`, `name`, `tagline`, `color` (color principal para interfaz y efectos).
- `groups`: grupos (equipos) a los que pertenece, uno o varios de `lps`, `quinta` y `minaya`, p. ej. `['lps', 'quinta']`. Sin el campo, aparece en todos. Se definen en `src/characters/groups.js` (nombre y color).
- `head`:
  - foto: `{ type: 'image', src, shape: 'oval'|'circle', size, zoom, offsetX, offsetY, mirror }`. Se recorta en óvalo con ajuste "cover" (mantiene proporciones). `offsetX/Y` van en radios de cabeza. `mirror: false` evita voltear la foto al mirar a la izquierda. Si la imagen falla o aún carga, se usa `head.art`.
  - dibujada: `{ type: 'drawn', size, art }` con `art = { skin, hair, hairColor, hairColor2, brows, eye, wide, extra: [...], extraColor, beardColor, mustacheColor }`. `hair`: `short`, `spikes`, `flame`, `pigtails`, `bald`, `quiff` (tupé con sienes degradadas), `crop` (corto con sienes degradadas), `fringe` (texturizado con flequillo), `bangs` (tupido y recto sobre la frente, lados rapados), `curtain` (media melena corta con raya), `buzz` (rapado), `pomp` (tupé redondo peinado hacia atrás, sienes degradadas), `shaved` (casi calvo: sombra de pelo y entradas muy marcadas), `military` (corte militar: rapado, plano arriba, sienes al cero), `curly` (rizos revueltos con volumen), `wavy` (melena ondulada y revuelta, más ancha que la cabeza), `long` (melena larga y lisa con raya en medio), `mop` (pelo abundante y revuelto con flequillo en puntas), `ringlets` (corto por los lados, rizos arriba caídos sobre la frente), `balayage` (melena muy larga y ondulada, raya a un lado, raíz `hairColor` y puntas `hairColor2`), `tousled` (corto por los lados, mechones en punta con flequillo y un rizo suelto). `extra`: `headband`, `beard`, `mustache`, `glasses`, `hexGlasses` (metálicas finas de seis lados; `frameColor`), `lashes`, `cheeks`, `freckles`, `thickBrows`, `earring`, `dimples`, `stubble` (barba de pocos días; `stubbleColor` para marcarla más), `goatee` (`goateeColor`), `thinMustache`, `mole`, `lids` (párpados caídos), `hoop` (aro pequeño), `studs` (pendiente triangular dorado), `drillCap` (gorra de sargento), `earbud` (auricular), `sweatband` (cinta ancha de punto en la frente con mechones por encima; `bandColor`; `bandColors` = lista de franjas). Para caricaturas: `face: 'long'` (cara alargada), `nose: 'long'`, `lipColor` (labios pintados), `smile: 'teeth'|'flat'|'wide'` (`wide` = sonrisa ancha cerrada), `brow: 'soft'`, `eyeSize`.
  - Las cabezas dibujadas cambian de expresión (`idle`, `attack`, `hurt`, `ko`, `win`); las fotos no, pero sí se inclinan, parpadean en blanco al recibir y llevan estrellitas en el K.O.
- `body`: `{ shirt, shorts, skin, gloves, shoes, detail, detailColor, scale, build, width, legs }`. `build` es la complexión (`src/characters/builds.js`; tipos en docs/claude/monigotes.md) y `width` un ajuste fino opcional de la anchura del torso. `detail`: `crew` (sudadera lisa de cuello redondo), `stripe`, `bolt`, `star`, `flame`, `heart`, `beca` (camisa, corbata y beca de graduación o solapas de traje; `tieColor` = corbata), `cross` (americana abierta con colgante de cruz), `straps` (jersey y tirantes de mochila), `blazer` (americana abierta y camisa blanca sin corbata; `detailColor` = solapas), `hoodie` (sudadera con capucha: forro del cuello y cordones en `detailColor`, bolsillo canguro), `tattoos` (sin camiseta: poner `shirt` igual que `skin`; pectorales, abdominales y tatuajes), `basket` (camiseta de baloncesto sin mangas; ribetes en `detailColor` y dorsal opcional `number`), `overalls` (agricultor: camisa de cuadros con `shirt` y peto vaquero en `detailColor`), `trap` (chaqueta acolchada abierta y cadenón en `detailColor`; camiseta interior `innerColor`), `ringChain` (jersey de cuello redondo con cadena y aro en `detailColor`), `vest` (chaleco acolchado en `detailColor` sobre camisa abierta), `legGone: true` (le falta la pierna de atrás: muñón y salta a la pata coja; lo usa el remate de Doble V), `trackJacket` (chaqueta de chándal con cadena en `detailColor` y riñonera; con `tracksuit: '#color'` las mangas y perneras van largas y con tres franjas de ese color), `labcoat` (bata sobre pijama en `detailColor` y fonendo; `shirt` blanco), `pharmacyCoat` (bata de farmacia con cruz verde sobre camisa en `detailColor` y corbata `tieColor`; `shirt` blanco), `football` (camiseta de fútbol: franjas y cuello en `detailColor`, dorsal opcional `number`). `socks` y `sockTrim`: medias y su vuelta. `kneeBrace`: rodillera de ese color en la pierna delantera. `necklace` (dos cadenas, una con estrella, en `detailColor`). `sleeveless: true` quita las mangas. `tattoos: '#color'` pinta tatuajes en brazos y piernas con esa tinta (en un ayudante, `tattoos: null` los quita). `legs` alarga las piernas sin agrandar la cabeza (la caja de colisión no cambia).
- `stats`: `{ health, speed, jump, power, weight }`. `health` en puntos (150 es lo normal; en combate se multiplica por `HEALTH_SCALE` de `config.js`, así que 150 son 300 de vida real); el resto son multiplicadores (1 = normal). `power` escala el daño de puñetazo y patada, no el del especial. `weight` reduce el retroceso recibido.
- `special`: `{ name, description, type, damage, cooldown, params, fx, ai }`. Ver docs/claude/especiales.md.
- `finisher`: `{ type, name, combo }`, su remate final. `combo` son los tres botones que hay que pulsar (`jump`, `punch`, `kick`, `special`) y debe ser distinta de la de todos los demás (tabla en docs/claude/combate.md). `type` es una escena de `src/combat/finishers/` (ver docs/claude/combate.md); un personaje nuevo debe tener la suya.
- `entrance`: su entrada al combate, clave de `ENTRANCES` (`src/entrances/index.js`); sin el campo o con uno desconocido, la genérica (`spotlight`). Un personaje nuevo debe tener la suya. Es solo imagen (no cuenta en el hash online). Actuales:

| Personaje: `entrance` | Qué se ve |
|---|---|
| rayo: `thunder` | un rayo cae en su sitio |
| brasas: `wildfire` | sale de una hilera de llamas |
| tanque: `crane` | lo suelta una grúa |
| chispa: `arcade` | aparece pixelada en una recreativa |
| nani: `fairground` | caseta de feria: carga la escopeta y gana premio |
| kalong: `moonwalk` | moonwalk en la discoteca y chupito |
| jd: `tractor` | llega en tractor, choca con un pedrusco, vuela y cae de pie; señal de peligro |
| pipo: `kneeSlide` | desliza con la rodilla de acero |
| minimocho: `portaloo` | cae un baño portátil, retumba y sale tan fresco; cerrojo de OCUPADO a LIBRE |
| mogailes: `palmas` | los primos le hacen corro con guitarra y se marca una pataíta |
| escu: `cheers` | sale del bar El Carmen y brinda |
| loison: `tasting` | de bata, cata un cartón «por control de calidad», flota en colores; rótulo de prospecto |
| huesito: `rowBoat` | llega en barca con sus primos remando y salta a la orilla |
| zelaking: `smokeKing` | humareda, aro de humo y corona |
| lisa: `burpeeDrop` | cae haciendo un burpee y pita |
| chemi: `scrolling` | mirando el móvil entre notificaciones |
| doblev: `surgery` | quirófano: taladro, lupa de la rodilla, rayos X y «¡ALTA MÉDICA!» |
| ara: `ambulance` | llega en ambulancia con bichitos, salta y los cuadra; informe de urgencias |
| romy: `bullRide` | llega sobre un toro revolucionado, sale volando y cae de pie; cartel de toros |

## Personajes actuales

Los amigos se hacen como caricatura dibujada a partir de su foto (`type: 'drawn'`), no con la foto recortada. `nani` (Ñañi), `kalong` (KalonG), `jd` (JD), `pipo` (Pipo), `minimocho` (MiniMocho), `mogailes` (Mogailes), `escu` (Escu), `loison` (Loison), `huesito` (Huesito), `zelaking` (Zelaking), `lisa` (Lisa), `chemi` (Chemi), `doblev` (Doble V), `ara` (Ari) y `romy` (Romy) son amigos reales; los demás son ficticios, de prueba, y de momento están en Minaya.

| id | Estilo | Especial (tipo) | Grupos |
|---|---|---|---|
| rayo | rápido, equilibrado | Trueno Exprés (`dash`) | lps |
| brasas | pegador a distancia | Bola de Brasa (`projectile`) | lps |
| tanque | lento, pesado, resistente | Terremoto (`explosion`) | quinta |
| chispa | veloz, salta mucho | Metralleta de Tortas (`multihit`) | quinta |
| nani | alto, equilibrado, a distancia | Disparo de escopeta de feria (`shotgun`) | quinta |
| kalong | pegador, media distancia | Chupito de Jager (`projectile` con `item`) | lps |
| jd | bajito, rápido y ligero | Cabezazo de Mini Peka (`dash` con `run` y `form`) | quinta |
| pipo | alto, equilibrado, cuerpo a cuerpo | Rodilla de acero (`dash` con `poses` y `form.body.steelKnee`) | lps |
| minimocho | ligero, media distancia | Pota de ucraniana (`spray`) | lps |
| mogailes | equilibrado, a distancia | Paliza de las 600 (`gang`) | lps |
| escu | gordo, resistente, a cualquier distancia | Ronda de pollos (`skyDrop`) | lps |
| loison | alto, delgado, a distancia; marea al rival | Cartones Mágicos (`cards`) | lps |
| huesito | alto, medio-fuerte, a cualquier distancia | ¡Perro Sanxe! (`pileOn`) | quinta |
| zelaking | medio, un poco gordo, corta-media distancia; deja al rival con un blancazo | La Calada del Rey (`smoke`) | quinta |
| lisa | pequeña, ligera y fuerte; media y larga distancia; castiga con burpees | ¡Veinte burpees! (`burpees`) | minaya |
| chemi | alto, fuerte y pesado; a cualquier distancia; marea al rival | ¡Búscalo! (`skyDrop`, móvil gigante) | minaya |
| doblev | súper alto, fuerte y pesado; media y larga distancia | Pierna de goma (`rubberLeg`) | quinta |
| ara | media, ligera y fuerte; a cualquier distancia | ¡Camilla de urgencias! (`stretcher`) | minaya |
| romy | súper alto y pesado; media y larga distancia | ¡La caballería! (`cavalry`) | minaya |
