# Cómo crear los monigotes (guía viva)

Proceso para convertir la foto de un amigo en personaje. Los campos técnicos están en docs/claude/personajes.md, los superataques en docs/claude/especiales.md y los remates finales (cada personaje tiene su propia escena) en docs/claude/combate.md.

**Esta guía se perfecciona**: cuando el usuario pida un retoque que valga para más personajes, apuntarlo en «Preferencias del usuario». Los retoques de un solo personaje van solo en su ficha.

## 1. Datos que hacen falta

Cuando el usuario diga «crear nuevo personaje» (o algo parecido), lo primero es preguntarle en un solo mensaje, antes de tocar código, lo que no haya dicho ya:

1. Nombre o apodo y foto.
2. Equipo: LPS, La Quinta del Buitre, Minaya o varios.
3. Altura (p. ej. 1,80).
4. Peso (p. ej. 80 kg).
5. Complexión (p. ej. «medio»).
6. Ulti: nombre, qué saca o en qué se convierte y cómo golpea. **Si no sabe cuál poner, que responda `PENSAR`** (decírselo en la pregunta; ver «Superataque»).

Altura, peso y complexión pueden llegar juntos y en corto («1,80, 80kg y medio»): se traducen con las tablas de «Alturas», «Peso» y «Complexiones», y se le confirma el resultado («estatura media, peso medio, complexión normal»).

| Dato | Si falta |
|---|---|
| Foto de la cara | Mirar en `fotos/<id>/`; si no hay, pedirla: sin ella no se empieza |
| Nombre o apodo | Preguntar |
| Equipo | Preguntar |
| Ulti | Preguntar; con `PENSAR`, pensarla juntos |
| Altura | Preguntar |
| Peso | Preguntar |
| Complexión: delgado, normal, fuerte, un poco gordo o muy gordo (o intermedios) | Preguntar |
| Frase corta | Inventarla según el superataque y avisar |
| Frase del bocadillo al lanzar el superataque (`params.say`) | Inventarla según el superataque y avisar |
| Texto al impactar | Inventarlo (¡PREMIO!, ¡CHUPITO!, ¡CABEZAZO!) y avisar |
| Ropa | La de la foto |
| Color | Elegir uno distinto de los ya usados |

Preguntar todo lo que falte en un solo mensaje. No deducir altura, peso, complexión ni carácter de la foto. Si solo faltan nombre o equipo, se puede avanzar con valores provisionales y preguntar al final.

## Fotos originales

- Guardarlas en `fotos/<id>/` (`cara.jpg`, `cara-2.jpg`…), sin recortar ni reducir. Si llegan después más fotos, se añaden: no sobrescribir ni borrar las que haya.
- Si la foto llega adjunta con una ruta de archivo, copiarla. Si solo se ve en el chat y no hay archivo que copiar, decírselo al usuario y pedirle que la guarde en esa carpeta; comprobar que está antes de dar el personaje por terminado.
- Se quedan solo en local: `.gitignore` ignora `fotos/` y `server.js` no la sirve. Nunca `git add -f` sobre ellas.
- Para mejorar una caricatura, mirar primero sus fotos en `fotos/<id>/`; si no hay (personajes anteriores a esta carpeta), pedírselas de nuevo.

## Ficha del personaje

Cada personaje tiene en `fotos/<id>/` sus fotos y su `ficha.md`, ambas solo en local. La ficha recoge lo que dijo el usuario y todos los parámetros del personaje; el juego sigue usando `src/characters/defs/<id>.js`.

- Crearla al crear el personaje, y actualizarla cada vez que se cambie o retoque (si cambian los dos, que coincidan).
- Antes de mejorar una caricatura, leer la ficha y mirar las fotos.
- Dato que no se sepa: `sin dato` (no inventarlo).

Plantilla:

```markdown
# <NOMBRE> (`<id>`)

## Datos
- Equipo:
- Altura: <real> → <tipo>
- Peso: <real> → <tipo>
- Complexión: <lo que dijo> → `<build>`

## Aspecto
- Rasgos de la foto:
- Cabeza (`head`):
- Cuerpo y ropa (`body`):
- Color:

## Juego
- Frase:
- Estadísticas (`stats`):

## Ulti
- Nombre y qué hace:
- Tipo, daño y recarga:
- Bocadillo (`say`) y texto al impactar:

## Notas
- Inventado por Claude (pendiente de confirmar):
- Retoques pedidos:
```

## 2. Leer la foto

Elegir de 3 a 5 rasgos que hagan reconocible a la persona y exagerarlos un poco:

- Pelo: volumen, flequillo, sienes rapadas, color y mechones.
- Forma de la cara: alargada o redonda; mandíbula.
- Expresión habitual: sonrisa con dientes, boca cerrada, párpados caídos.
- Cejas, nariz, vello facial, lunares, hoyuelos.
- Accesorios y ropa: pendiente, colgante, traje, corbata.

Si la foto es pequeña o no se distingue un rasgo, no inventarlo; pedir otra si hace falta.

## 3. Dibujar

- Siempre caricatura (`type: 'drawn'`), nunca la foto recortada. El juego no usa la foto original (ver «Fotos originales»).
- Reutilizar primero lo que hay en `art`. Si un rasgo no existe, añadirlo a `src/characters/heads.js` como opción reutilizable, sin cambiar a los demás.
- El pelo es lo que más distingue: evitar que dos amigos compartan peinado idéntico. Usados: `quiff` (Ñañi), `military` (KalonG), `fringe` (JD), `curtain` (Pipo), `buzz` (MiniMocho), `bangs` (Mogailes), `pomp` (Escu), `shaved` (Loison), `curly` (Huesito), `wavy` con `sweatband` (Zelaking), `long` (Lisa), `mop` (Chemi), `ringlets` (Doble V), `balayage` (Ari), `tousled` (Romy).
- Coordenadas en radios de cabeza, mirando a la derecha en tres cuartos: una sola oreja, la de la izquierda.
- Altura: `body.legs` alarga o acorta piernas y `body.scale` agranda todo; valores en «Alturas».
- `head.size` cerca de 1; si el pelo sube mucho, comprobar que no se corta en los retratos.
- Piel: cogerla algo más clara que en la foto, porque el sombreado la oscurece.

Fallos ya vistos:
- Cejas inclinadas en reposo dan cara de malo: usar `brow: 'soft'` y `eyeSize` ~0.85.
- Barba y lunares deben ser sutiles; a tamaño de juego se marcan mucho.
- Un pendiente con cruz pequeña parece el símbolo ♀: simplificar los detalles diminutos.
- La frase debe caber en una línea (unos 30 caracteres).
- Los textos de impacto de más de 11 letras se encogen solos; mejor que sean cortos.


## Alturas

Todo personaje es de uno de estos cuatro tipos. Según la altura real: **pequeño** menos de 1,70 m; **medio** 1,70–1,82; **alto** 1,83–1,92; **súper alto** 1,93 o más. La altura en unidades es `(88 + 40 × head.size + (legs − 1) × 21) × scale`, sin contar el pelo.

| Tipo | Altura | Valores de partida (`body`) | Personajes |
|---|---|---|---|
| Pequeño | menos de 122 | `scale 0.92, legs 0.85` | JD (113), Chispa (120), Lisa (118) |
| Medio | 122–136 | `scale 1, legs 1` | Mogailes (128), Rayo (128), KalonG (128), Escu (128), Zelaking (128), Ari (128), MiniMocho (129), Brasas (131) |
| Alto | 137–148 | `scale 1.04, legs 1.45` | Ñañi (143), Pipo (143), Tanque (143), Loison (143), Huesito (143), Chemi (143) |
| Súper alto | más de 148 | `scale 1.08, legs 1.9` (159) | Doble V (159), Romy (168, `legs 2.3` por medir 2,10) |

En la vista previa de la selección, los que no caben se dibujan un poco más pequeños, de pie como el resto (`ROOM` en `src/ui/select.js`); al usuario no le gustaron agachados.

JD debe seguir siendo el más bajo. La caja de colisión es igual para todos: la altura es solo visual. Al crear un personaje o cambiarle la altura, actualizar esta tabla.

## Peso

El peso real fija `stats.weight` (cuánto retroceso aguanta). No cambia el dibujo: eso lo decide la complexión.

| Tipo | Peso real | `stats.weight` |
|---|---|---|
| Ligero | menos de 70 kg | 0.95 |
| Medio | 70–85 kg | 1 |
| Pesado | 86–100 kg | 1.1 |
| Muy pesado | más de 100 kg | 1.2 |

Todos los amigos siguen esta tabla (29-11-2026); solo apartarse de ella si el usuario lo pide.

## Complexiones

Se elige con `body.build`; los valores de cada tipo están en `src/characters/builds.js`. Es solo visual, como la altura. «Medio» equivale a normal.

| Tipo | `build` | Personajes |
|---|---|---|
| Delgado | `delgado` | Rayo, Chispa, Loison |
| Medio-delgado | `medioDelgado` | MiniMocho, Mogailes |
| Normal | `normal` | Romy |
| Medio-fuerte | `medioFuerte` | JD |
| Fuerte | `fuerte` | Ñañi, Brasas, Huesito, Lisa, Chemi, Doble V, Ari |
| Medio-relleno | `medioRelleno` | KalonG, Pipo |
| Un poco gordo (gordito) | `pocoGordo` | Escu, Zelaking |
| Gordo | `gordo` | ninguno todavía |
| Muy gordo | `muyGordo` | Tanque |

La cabeza tapa buena parte del torso, así que las diferencias deben exagerarse para que se noten. Una transformación (`form.body`) hereda la complexión si no indica otra. Al crear un personaje o cambiarle la complexión, actualizar esta tabla.

## 4. Superataque

**Con el código `PENSAR`** (el usuario no sabe qué ulti poner), se piensa entre los dos:

1. Preguntarle por la persona: aficiones, anécdotas, frases que repite, trabajo, motes.
2. Proponer 3 ideas distintas, cada una con nombre, qué se ve, cómo golpea, cómo se esquiva y si reutiliza un tipo existente o necesita uno nuevo.
3. Ajustar con lo que diga y no programar hasta que elija una.

- Buscar primero un tipo existente y parametrizarlo: `projectile` con `item` para lanzar objetos (dibujarlos en `specials/items.js`), `dash` con `form` para transformarse, `shotgun` para disparar, `skyDrop` para que caiga algo del cielo (con `say` para un bocadillo), `cards` para lanzar una ráfaga de cartones que marean, `gang` (llegan corriendo) o `pileOn` (caen saltando) para que vengan amigos a ayudar, `cavalry` para cargar montado a caballo, `smoke` para dar una calada y echar humo, `burpees` para un grito que castiga al rival a hacer ejercicio.
- El objeto o la transformación tiene que verse antes del golpe (unos 0,5 s) y no tapar la cara.
- Personajes o marcas de terceros: diseño propio que haga el guiño, sin copiar su aspecto ni logotipos.
- Daño de 19 a 22 y recarga de 8 s como punto de partida; debe poder esquivarse.

## Combinación del remate

Cada personaje tiene su propia combinación de tres botones (`finisher.combo`), distinta de las demás. Al crear uno, escoger una de las libres de la tabla de docs/claude/combate.md; `node tools/sim.mjs` avisa si se repite.

## Entrada al combate

Cada personaje tiene su propia entrada (`src/entrances/`, campo `entrance`), relacionada con su ulti o su frase: puesta en escena, llegada, rótulo, tipografía y sonido distintos de las demás. Dura lo que `SEG` (2,5 s), es solo imagen y acaba con el personaje de pie en su sitio y sin objetos. Probarla con `?entrada=<id>`.

## 5. Comprobar

1. Las cinco expresiones en grande (`idle`, `attack`, `hurt`, `ko`, `win`) y el tamaño real en selección, entrada y combate.
2. El superataque de cerca, a media distancia y de lejos, y que la consola no dé errores. Que se pueda esquivar de verdad: un rival que se aparta en cuanto lo ve venir no debe recibir daño (los ataques que persiguen al rival hasta casi el impacto no se pueden esquivar). Si al hacerlo esquivable el personaje queda débil, compensar con sus estadísticas.
3. Equilibrio: 30 combates IA contra IA por rival (ver docs/claude/comandos.md); objetivo global del 45 al 58 % de victorias.
4. Añadir el personaje a la tabla de docs/claude/personajes.md.

Al terminar, decir al usuario qué se ha inventado (frase, textos, color) para que lo corrija.

## Inglés

Al terminar un personaje, añadir en `src/i18n/en/personajes.js` la traducción de su lema, especial, frase, onomatopeya y remate (`pj.<id>.*`). No traducir el nombre. Después, `node tools/i18n-check.mjs` debe dar «todo bien».

## Preferencias del usuario

- Caricatura adaptada al juego, no recortar la cara.
- Las fotos originales se conservan en `fotos/<id>/`, solo en local: nunca se suben.
- Frase de presentación relacionada con el superataque.
- Si dice qué texto «pondrá» el superataque, va tal cual al impactar (p. ej. ¡RODILLA DE ACERO!).
- Las entradas tienen toque personal, cuidadas y sin repetirse entre personajes. Deben tener sentido con la gracia del personaje (un coche no pintaba nada en la de Mogailes y sus primos).
- Cada personaje puede estar en LPS, en La Quinta del Buitre, en Minaya o en varios.
