# Interfaz, controles y escenario

## Pantallas (DOM en `index.html`, estilos en `css/style.css`)

- `#screen-title` (inicio, clase `hub`): pantalla limpia sobre el combate de demostración, que se ve entero (solo se oscurecen la franja de arriba y la de abajo). Todo va en capas con `position: absolute`, con el centro libre:
  - Cabecera, a la izquierda (`.hub-top`): ficha del jugador (`#btn-stats.wallet`: insignia hexagonal con el nivel, barra de XP, racha con llama desde 2 e icono de gráfica; abre las estadísticas; `renderWallet` en `src/ui/stats.js`) y trofeos (`#btn-road.road-chip`: copa, trofeos, arena más alta y aviso con los premios por cobrar; `renderRoadChip`).
  - Cabecera, a la derecha (`.corner`): monedas (`#btn-coins.coin-pill`, con «+» verde; abre la tienda; lo rellena `renderWallet`), pantalla completa y sonido (iconos SVG; sin sonido, raya roja).
  - Logotipo pequeño arriba en el centro. En pantallas poco apaisadas (≤ 16:10, tableta) baja bajo la cabecera y crece algo.
  - Losetas laterales (`.hub-rail`, `.rail-btn`: loseta de color con relieve, icono y nombre debajo; aviso rojo `.dot`). A la izquierda, LUCHADORES (azul) y TIENDA (rosa); a la derecha, HOY (amarillo; aviso si hay algo por cobrar o tirada de ruleta) y COFRES (morado, `#btn-chests`).
  - COFRES (`ChestRow.summary` en `src/ui/chests.js`) muestra el mejor cofre y su estado: «¡ABRIR!» con aviso y meneo si hay alguno listo (el regalo cuenta), el tiempo del que se abre o «llenos/huecos».
  - Al tocar COFRES sube la hoja de cofres (`#chest-sheet.sheet`), con el regalo cada 4 h y 3 huecos (el 4.º desde el nivel 5). Es la misma `ChestRow`, que repinta solo si cambia un temporizador. Se cierra con ✕, tocando fuera o al cambiar de pantalla (`show`).
  - En el centro, tu luchador grande (`#btn-hero.hub-hero`, `Hero` en `src/ui/hero.js`), delante de la demostración, que sigue de fondo con sus dos luchadores a los lados.
    - Quién sale: `pickHero` elige el puesto a mano en Luchadores (`progreso.inicio`). Si no hay ninguno, el que más combates lleva o, sin combates, el marcado en tu lado de la selección. Para cambiar el criterio basta con tocar esa función.
    - Cómo se dibuja: con su atuendo y accesorio, en reposo, y cada 7–11 s celebra 1,4 s. Es un canvas propio de 252×288 dibujado a 2x, con un solo luchador por fotograma; el foco de su color es CSS estático.
    - Los pies quedan detrás de JUGAR. Al tocarlo celebra y abre su ficha en Luchadores.
  - Abajo, los modos: JUGAR en el centro (grande, «CONTRA LA CPU», late y lo cruza un destello CSS), con ARCADE (rojo, corona) y ONLINE (cian) a los lados, más bajos.
- Estilo común: los botones grandes tienen relieve (labio inferior, brillo arriba y sombra interior). Al pulsarlos bajan, y con ratón se iluminan al pasar por encima. Cada pantalla entra con un fundido de 0,22 s (`.screen`, solo opacidad: así no cambia el contenedor de lo que va con `position: fixed`). Las pantallas secundarias (selección, online, estadísticas, Luchadores, HOY, arcade, Trofeos, Tienda) comparten:
  - fondo con viñeta y rayas suaves (CSS estático);
  - cabecera `.st-head` con raya inferior, «◀ VOLVER» y título con trazos dorados;
  - monedas en píldora;
  - controles segmentados para las pestañas de Trofeos y la dificultad (`.rd-tabs`, `.diff`);
  - tarjetas con un brillo arriba.
  
  Bloque «Pantallas secundarias» al final de `css/style.css`. En el canvas no se ha añadido nada.
- `#screen-road` «Trofeos» (`src/ui/road.js`), dos pestañas: CAMINO (fila deslizable de tramos con la línea dorada hasta tus trofeos; cobrados con ✓, el siguiente alcanzado con «¡COBRAR!»; récord y suelo arriba) y TEMPORADA (nombre y color del tema, días que quedan, nivel del pase 1–20 con barra y la cuadrícula de premios).
- `#screen-shop` «Tienda» (`src/ui/shop.js`): cuatro ofertas del día (atuendo −30 %, accesorio −25 %, cofre al momento, fichas) con etiqueta de descuento y «VENDIDO», más «40 monedas gratis» con anuncio; abajo del título, cuánto falta para las nuevas.
- Ruleta (`.wheel-open`, `src/ui/wheel.js`): rueda de 8 casillas con conic-gradient y puntero; la tirada gratis del día y otra con anuncio. Se abre desde la tarjeta RULETA de HOY. Tocar un cofre: empezar a abrirlo (de uno en uno), «abrir ya» o «−30 min» con anuncio, o abrirlo si está listo.
- Apertura de cofre (`.chest-open`, `openChest`): rayos girando, el cofre se menea, al tocarlo salta la tapa y salen tarjetas (monedas, fichas con la cabeza del personaje, «¡NUEVO!» si se desbloquea, atuendo). Los cofres se dibujan con CSS (`chestHTML(tipo, tamaño)`).
- `#screen-fighters` (`src/ui/fighters.js`): cuadrícula de cabezas (nivel de maestría, marco plata/oro, candado y «GRATIS HOY» con bloqueo) y ficha del elegido: vista previa con lo que lleva puesto, maestría y siguiente premio, compra si está bloqueado y tres filas: atuendos (de ese personaje), accesorios y entradas (de la cuenta: se compran una vez y se ponen a quien se quiera; los del camino y la temporada dicen de dónde salen). En la beta lo avisa en verde. Junto al nombre, «PONER EN EL INICIO» (`.fg-home`): al pulsarlo pasa a «EN EL INICIO» en cian y su cabeza de la cuadrícula lleva una casita. Pulsarlo otra vez vuelve al automático.
- `#screen-daily` «HOY» (`src/ui/daily.js`): arriba a la derecha, el evento de hoy y la tarjeta RULETA; tarjeta de la Locura del día (nombre, regla, 3 victorias = cofre de oro, botón que abre la selección con la cinta `.sel-locura`), tres retos con barra, cobro o «cambiar» con anuncio, y el cofre de remates (10 remates).
- `#screen-arcade` (`src/ui/arcadeScreen.js`): escalera de 9 cabezas (vencidos en gris con «K.O.», el actual grande y latiendo, El Buitre con corona), fila para cambiar de luchador antes del primer combate y «¡A PELEAR!». En el resultado del arcade: «SIGUIENTE ▶» / «¡A POR EL JEFE!», «REPETIR» si hay empate, «SEGUIR» con anuncio al perder (2 por escalera) y, al ganar al jefe, «¡CAMPEÓN!» y su cofre.
  - Ascensión (desde que se completa el arcade, vueltas sin fin): abajo, la píldora roja `.ar-asc`, «⏮ ◀ VUELTA n ▶ ⏭». Debajo, los multiplicadores de esa vuelta (vida, pegada, CPU, trofeos).
  - En la píldora también salen dos etiquetas: el tramo (ASUMIBLE en verde, DURA en amarillo, EL MURO en naranja, IMPOSIBLE en rojo) y, si la hay, la Locura de la vuelta con su color.
  - Antes del primer combate se elige la vuelta: ⏮ va a la 1, ◀ ▶ de una en una y ⏭ a la más alta abierta, que es la que sale por defecto. Después la píldora solo informa.
  - Arriba a la derecha: el récord («★ Récord: vuelta n») o el premio de la vuelta nueva.
  - Al ganar al jefe en una vuelta: «¡VUELTA n SUPERADA!» y el botón «VUELTA n+1 ▶», que empieza la siguiente con el mismo luchador.
- Selección con bloqueo (`setLocks` en `select.js`): en tu lado, los bloqueados en gris con candado y los de la rotación con «GRATIS»; tocar uno bloqueado abre una ventana con «PROBAR 1 COMBATE» (anuncio) y «VER EN LUCHADORES». El «?» solo sortea entre los que puedes usar.
- Ventana de aviso y toast (`src/ui/modal.js`): `ask({ title, html, buttons })` y `toast(texto, 'gold'|'bad')`.
- `#screen-stats` («TUS NÚMEROS», `StatsScreen` en `src/ui/stats.js`): seis tarjetas (combates, victorias y %, racha y mejor, remates, perfectas, monedas ganadas), tablas «Contra la CPU» (por dificultad) y «Online», y los 6 luchadores más usados con su cabeza y % de victorias. Si el navegador no deja guardar, lo avisa abajo.
- `#screen-select`: dificultad de la CPU y luchador de cada lado. Ocupa toda la pantalla (tarjetas a todo el ancho, botones de 4,4–5 rem para el dedo). El selector de modo (`.modes`, 2 jugadores) está oculto con `hidden` hasta que haya juego online; su código sigue ahí. La construye `src/ui/select.js` a partir de `ROSTER`. En cada lado, las pestañas de grupo (LPS / La Quinta del Buitre / Minaya) filtran los luchadores visibles sin cambiar el elegido; las insignias muestran los grupos del personaje (también en su rótulo de entrada). Solo en local, las dos filas empiezan con «?» (aleatorio, visible en todos los grupos), marcado en ambos lados cada vez que se entra desde el título con JUGAR: se sortea al pulsar «¡A PELEAR!», sin repetir personaje con el otro lado; la revancha repite luchadores y «Cambiar luchadores» conserva lo marcado (`random` en `select.js`; leer `choice` sortea de nuevo).
- Presentación antes de la cuenta atrás (en el canvas, `src/entrances/`, estado `vs`): entra el de la izquierda (2,5 s, `SEG` en `base.js`: el número acaba hacia 1,6 s y el resto deja ver el rótulo) con su gag y su rótulo (nombre, frase, grupos), luego el de la derecha y un cara a cara con «VS» (0,6 s) que acaba en el encuadre de la cuenta atrás. Se salta con una tecla o un toque (pasados 0,3 s). En la revancha con los mismos luchadores no se ve. HUD y controles táctiles, ocultos. Online, quien acaba antes ve «Esperando a tu rival…», y al ocultar la app la presentación termina. Las tipografías de los rótulos se piden en `index.html` y se precargan a los 1,5 s.
- `#screen-result`: ganador, revancha, cambiar luchadores, menú. Bajo el título, el marcador de la serie de revanchas (`.res-series`, «TÚ 3–2 CPU/RIVAL»). El panel de premio (`.res-reward`, `RewardPanel` en `src/ui/rewards.js`) son dos tarjetas pegadas a los lados para no tapar al ganador, que la cámara centra: a la izquierda, monedas que suben y el desglose (también trofeos ganados o perdidos con el total, arena nueva, XP, cofre ganado o «huecos llenos», nivel, maestría y retos cumplidos); a la derecha, la llama de la racha (gris si se ha perdido) y los botones verdes/naranjas de anuncio con recompensa «x2 MONEDAS» y «SALVAR RACHA» (este solo al perder una racha de 3 o más), que se ocultan al agotar el tope diario. Sin premio (2 jugadores o modos de prueba) el panel no sale.
- Anuncio simulado (`.ad-sim`, lo crea `src/ads.js`): tarjeta a pantalla completa con marca inventada, cuenta atrás de 5 s y «¡RECOGER!»; cerrar antes con ✕ no da premio.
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

Cada combate sortea escenario, revancha incluida: en local y contra el bot, `escalera.arenaStage()` (solo tus arenas: La Azotea y El Estadio de inicio, el resto se abre con trofeos; nunca el del combate anterior); la demostración del menú, `randomStage()` entre todos; online contra una persona, `stageFor(semilla)`, para que los dos vean el mismo. `?fondo=<id>` fuerza uno.

Zoom en iOS (`src/input/noZoom.js`): Safari ignora `user-scalable=no`, así que se cancelan los toques fuera de los botones de menú, el segundo toque rápido sobre ellos (lanzando el `click` a mano) y el pellizco. Un elemento nuevo que dependa de `click` debe ser un `<button>`, y uno que se deslice necesita `touch-action` propio y una excepción ahí, como `.picks` (fila de retratos de tamaño fijo, 6rem, que se desliza en horizontal con el dedo o la rueda del ratón si no caben).

## Online

- Botón «Online» en el título → `screen-online` (`src/ui/lobby.js`): tres columnas, «Buscar partida» (la tarjeta entera es el botón), «Crear sala» y «Tengo un código» (campo, «Pegar» y «Unirse»). Buscar abre un duelo a toda la pantalla: tu luchador marcado (el del lado izquierdo en local) contra una ruleta de cabezas, el tiempo y «Cancelar»; al emparejar, la ruleta se para en «?» con un destello y sale «¡Rival encontrado!». En la sala se ve el código en casillas, con «Enviar código» (menú de compartir del móvil, con el enlace; si no hay, copia el mensaje) y «Copiar». «Pegar» acepta el código, el enlace o el mensaje entero y solo sale en webs seguras. Al volver al menú el campo queda siempre vacío; `?sala=ABCD` lo rellena.
- **Selección**: la misma pantalla que en local (`SelectScreen.setOnline`). Cada uno elige solo su lado (anfitrión izquierda, invitado derecha), ve en directo lo que marca el otro y pulsa «¡Listo!» (se puede cancelar). Al terminar se restaura la elección local.
- **Combate**: el HUD marca «TÚ». No hay pausa: el botón ✕ (o Escape) pregunta si se quiere salir, con el combate en marcha; salir es perder. Si el combate se para (el rival ha salido de la app, o la conexión falla más de 1 s) `#wait` lo dice en grande y en el centro, con la cuenta de 30 s; `#net` queda para avisos menores y los datos de depuración.
- **Resultado**: «Revancha» (hacen falta los dos; mismos luchadores), «Cambiar luchadores» (arrastra a los dos a la selección) y «Menú». Si el rival se ha ido solo queda «Menú».
- Salir de la app o perder la conexión más de 30 s es derrota por abandono. Si los dos llegan a las salas pero no entre sí, no gana nadie.
- Con `?debug=1` se muestran ida y vuelta, retraso, esperas y sincronía.
