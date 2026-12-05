# Interfaz, controles y escenario

## Pantallas (DOM en `index.html`, estilos en `css/style.css`)

- `#screen-title`: logotipo y, uno al lado del otro (`.title-actions`), JUGAR (amarillo) y ONLINE (cian, con globo), con un combate de demostración IA contra IA de fondo.
- `#screen-select`: dificultad de la CPU y luchador de cada lado. Ocupa toda la pantalla (tarjetas a todo el ancho, botones de 4,4–5 rem para el dedo). El selector de modo (`.modes`, 2 jugadores) está oculto con `hidden` hasta que haya juego online; su código sigue ahí. La construye `src/ui/select.js` a partir de `ROSTER`. En cada lado, las pestañas de grupo (LPS / La Quinta del Buitre / Minaya) filtran los luchadores visibles sin cambiar el elegido; las insignias muestran los grupos del personaje (también en su rótulo de entrada). Solo en local, las dos filas empiezan con «?» (aleatorio, visible en todos los grupos), marcado en ambos lados cada vez que se entra desde el título con JUGAR: se sortea al pulsar «¡A PELEAR!», sin repetir personaje con el otro lado; la revancha repite luchadores y «Cambiar luchadores» conserva lo marcado (`random` en `select.js`; leer `choice` sortea de nuevo).
- Presentación antes de la cuenta atrás (en el canvas, `src/entrances/`, estado `vs`): entra el de la izquierda (2,5 s, `SEG` en `base.js`: el número acaba hacia 1,6 s y el resto deja ver el rótulo) con su gag y su rótulo (nombre, frase, grupos), luego el de la derecha y un cara a cara con «VS» (0,6 s) que acaba en el encuadre de la cuenta atrás. Se salta con una tecla o un toque (pasados 0,3 s). En la revancha con los mismos luchadores no se ve. HUD y controles táctiles, ocultos. Online, quien acaba antes ve «Esperando a tu rival…», y al ocultar la app la presentación termina. Las tipografías de los rótulos se piden en `index.html` y se precargan a los 1,5 s.
- `#screen-result`: ganador, revancha, cambiar luchadores, menú.
- `#screen-pause`: tecla Esc o botón del HUD; también al ocultar la pestaña.
- `#rotate`: aviso de girar el móvil (solo táctil en vertical).

Todo se mide en `rem`; `1rem = min(2.6dvh, 1.5vw)`, así escala con cualquier pantalla horizontal: siempre hay al menos 38,4 rem de alto y 66,6 rem de ancho. Se diseña para el móvil en horizontal (1rem ≈ 9–10 px): los botones de menú no bajan de unos 4,4 rem de alto.

## HUD (`src/ui/hud.js`)

Retrato con expresión en vivo, nombre, barra de vida (la barra blanca "fantasma" baja con retraso y la barra tiembla al recibir), barra de energía que brilla y muestra el nombre del especial cuando está lista, temporizador y rótulos (`#banner`). Durante el resultado se oculta.

## Controles

Teclado (`src/input/keyboard.js`):
- Jugador 1: A/D mover, W o Espacio salto, J puño, K patada, L especial.
- Jugador 2: flechas izquierda/derecha, flecha arriba, Numpad 1/2/3 (alternativa para portátiles: `,` `.` `-`).

Táctil (`src/input/touch.js`, Pointer Events, un `pointerId` por dedo): joystick en la mitad izquierda que se centra donde se apoya el pulgar, y cuatro botones a la derecha. El botón especial se rellena con la carga y brilla cuando está listo. Los controles táctiles se muestran si el dispositivo es `pointer: coarse` o al primer toque; en táctil el suelo sube (75 % de la altura) para que no tapen a los luchadores. En modo 2 jugadores el segundo usa teclado.

## Escenarios (`src/stages/`)

Seis: La Azotea (atardecer), El Estadio, La Playa, La Discoteca, La Feria y La Sierra Nevada. Un escenario exporta `id`, `name`, `drawBackground(ctx, view, cam, t)` (espacio de pantalla, capas con paralaje) y `drawFloor(ctx)` (espacio de mundo, con sus postes de límite). Son procedurales y solo imagen (sin el azar del combate; `t` puede ser negativo); las piezas comunes están en `common.js`. Para añadir otro, crear el archivo con la misma interfaz y ponerlo en `STAGES` (`index.js`). Los límites de la arena están en `STAGE` (`config.js`).

Cada combate sortea escenario, revancha incluida: en local y contra el bot, `randomStage()` (nunca el del combate anterior); online contra una persona, `stageFor(semilla)`, para que los dos vean el mismo. `?fondo=<id>` fuerza uno.

Zoom en iOS (`src/input/noZoom.js`): Safari ignora `user-scalable=no`, así que se cancelan los toques fuera de los botones de menú, el segundo toque rápido sobre ellos (lanzando el `click` a mano) y el pellizco. Un elemento nuevo que dependa de `click` debe ser un `<button>`, y uno que se deslice necesita `touch-action` propio y una excepción ahí, como `.picks` (fila de retratos de tamaño fijo, 6rem, que se desliza en horizontal con el dedo o la rueda del ratón si no caben).

## Online

- Botón «Online» en el título → `screen-online` (`src/ui/lobby.js`): tres columnas, «Buscar partida» (la tarjeta entera es el botón), «Crear sala» y «Tengo un código» (campo, «Pegar» y «Unirse»). Buscar abre un duelo a toda la pantalla: tu luchador marcado (el del lado izquierdo en local) contra una ruleta de cabezas, el tiempo y «Cancelar»; al emparejar, la ruleta se para en «?» con un destello y sale «¡Rival encontrado!». En la sala se ve el código en casillas, con «Enviar código» (menú de compartir del móvil, con el enlace; si no hay, copia el mensaje) y «Copiar». «Pegar» acepta el código, el enlace o el mensaje entero y solo sale en webs seguras. Al volver al menú el campo queda siempre vacío; `?sala=ABCD` lo rellena.
- **Selección**: la misma pantalla que en local (`SelectScreen.setOnline`). Cada uno elige solo su lado (anfitrión izquierda, invitado derecha), ve en directo lo que marca el otro y pulsa «¡Listo!» (se puede cancelar). Al terminar se restaura la elección local.
- **Combate**: el HUD marca «TÚ». No hay pausa: el botón ✕ (o Escape) pregunta si se quiere salir, con el combate en marcha; salir es perder. Si el combate se para (el rival ha salido de la app, o la conexión falla más de 1 s) `#wait` lo dice en grande y en el centro, con la cuenta de 30 s; `#net` queda para avisos menores y los datos de depuración.
- **Resultado**: «Revancha» (hacen falta los dos; mismos luchadores), «Cambiar luchadores» (arrastra a los dos a la selección) y «Menú». Si el rival se ha ido solo queda «Menú».
- Salir de la app o perder la conexión más de 30 s es derrota por abandono. Si los dos llegan a las salas pero no entre sí, no gana nadie.
- Con `?debug=1` se muestran ida y vuelta, retraso, esperas y sincronía.
