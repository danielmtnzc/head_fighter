# Plan de enganche y monetización

Plan del 2026-12-02 para que el juego enganche y pueda monetizarse más adelante con anuncios **con recompensa** (nunca intrusivos). Sustituye al «Orden propuesto» de `mejoras.md`, que sigue guardando el análisis previo, las restricciones y lo que hay que debatir en la fase 4. Lo ya construido se documenta en las demás secciones; aquí solo el plan y su estado.

## Visión

«Piques entre colegas en 90 segundos.» Cada combate da algo (monedas, racha, marcador de revancha) y siempre hay una meta a la vista (el cofre que se abre, el personaje que falta, la racha que no se quiere perder). Referencias: Clash Royale (cofres con tiempo, ciclo de recompensas), Brawl Stars (desbloqueo por progreso, eventos rotativos), juegos de lucha casuales (remates, entradas, atuendos).

Principios:
- **Justo en online**: nada que se compre o se desbloquee da ventaja en el combate. Las mejoras son de colección y estética; las estadísticas de los personajes no cambian. Así el pique entre jugadores sigue siendo de habilidad y la simulación online no cambia.
- **Anuncios solo si el jugador quiere**: siempre a cambio de algo, con un límite diario, y nunca entre combates ni al abrir la app.
- **Sin servidor hasta la fase 4**: todo se guarda en el dispositivo (`src/progreso.js`). Se puede perder (la web es la beta) y eso se acepta.

## Bucle de juego

```
combate ─► monedas + racha + marcador ─► (x2 con anuncio)
   ▲                 │
   │                 ▼
   │        cofre al ganar (fase 2) ─► fichas y monedas ─► desbloquear personaje (monedas) / comprar atuendo, entrada, remate
   │                                                         │
   └──── reto diario, Locura del día, arcade ◄────────────────┘ (motivo para la siguiente)
```

Ganchos de sesión: primera victoria del día (+50), racha con fuego en pantalla, «Salvar racha» tras perder una de 3 o más, marcador de la serie en la revancha («3-2: ¡empata!»).

## Economía

Una sola moneda (monedas, blanda). Sin moneda premium ni compras con dinero mientras sea web; en la app se decidirá (fase 4).

### Monedas por combate (hecho en la fase 1, `REWARDS` en `src/progreso.js`)

| Situación | Monedas |
|---|---|
| Victoria contra la CPU: fácil / normal / difícil | 5 / 10 / 20 |
| Derrota contra la CPU: fácil / normal / difícil | 2 / 3 / 5 |
| Victoria / derrota online (bot incluido) | 20 / 6 |
| Empate | la mitad de la victoria |
| Remate (solo al ganar) | +5 |
| Victoria perfecta (sin recibir daño) | +10 |
| Racha: por cada victoria seguida desde la 2.ª | +2 (máx. +10) |
| Primera victoria del día | +50 |
| Abandonar un combate | 0 (y cuenta como derrota) |
| Ver anuncio en el resultado | x2 lo de ese combate (5 al día) |

Curva: una sesión de 15 min (~8 combates) da ~150–250 monedas, ~300 con la primera victoria y algún anuncio. Objetivo: un atuendo cada 2–3 días y un personaje por semana jugando a diario.

### Precios (fase 2)

| Artículo | Precio |
|---|---|
| Atuendo (paleta del cuerpo: `shirt`, `shorts`, `shoes`, `gloves`, `detailColor`) | 600–1.500 |
| Marco del retrato y color del nombre | 300 |
| Entrada alternativa (de la biblioteca de `src/entrances/`) | 2.000 |
| Personaje bloqueado | 2.500, 30 fichas como objetivo o premio del camino |
| Efecto del especial (color, estela; mismo daño y cajas) | 1.200 |
| Remate alternativo (escena de otro tipo, misma combinación) | 3.000 |

### Cofres (fase 2)

Hecho en la fase 2a (`COFRES` en `src/coleccion.js`). Al ganar se gana un cofre si hay hueco libre (3 huecos; 4 al nivel 5). Se abren de uno en uno, en un sitio aparte (`cofres.curso`): al empezar a abrirlo deja su hueco libre (los de detrás avanzan: siempre van seguidos), y no se puede empezar otro hasta recogerlo. Con los huecos llenos no hay cofre: motivo para volver a abrirlos. Ciclo fijo de 20 cofres barajado por jugador (como Clash Royale) para que la mala suerte no dure.

| Cofre | En el ciclo | Apertura | Monedas | Fichas | Extra |
|---|---|---|---|---|---|
| Madera | 12/20 | 15 min | 20–40 | 3 | — |
| Plata | 6/20 | 1 h | 50–90 | 8 | — |
| Oro | 1/20 | 3 h | 120–200 | 20 | 10 % atuendo |
| Épico | 1/20 | 8 h | 300–500 | 50 | atuendo seguro |

Fuera de los huecos: cofre gratis cada 4 h y «cofre de remates» (10 remates = un oro). Salvo el objetivo, todo lo que sale es de lo que ya tienes. El **objetivo** es un bloqueado que el jugador marca en Luchadores (`progreso.objetivo`): recibe 1/4 de las fichas de cada cofre (`PARTE_OBJETIVO`) y a las 30 se desbloquea. Las demás fichas (también las de la ruleta y la tienda) son de luchadores desbloqueados y suben su maestría, los atuendos son para ellos y los retos de grupo solo salen si tienes a alguien de ese grupo (`unlockedRoster()`).

### Nivel y maestría (hecho en la fase 2a)

- Nivel de cuenta por XP (ganar 20, empatar 12, perder 8, reto 30; del nivel n al n+1 hacen falta `60 + 40·n`). Cada nivel da 100 monedas; el 5 abre el 4.º hueco de cofre. (Se descartó `100·n^1.3`: pedía cientos de victorias para el nivel 10.)
- Maestría por personaje (1–10, `mxp`): 8 por combate, +6 al ganar, +4 con remate y 10 por cada ficha suya. Premios: 3 marco de plata, 5 atuendo Neón, 7 marco de oro, 10 atuendo Dorado. Solo estética. Entrada alternativa y efecto del especial quedan para más adelante.

### Atuendos (decisión del 2026-12-02)

Primero, **paletas genéricas del cuerpo** válidas para cualquier personaje (Ninja 600, Pijama 700, Playero 800, La Roja 1.000, Neón 1.500 o maestría 5, Dorado solo con maestría 10). Motivos: escalan con la plantilla, no exigen dibujo por personaje ni el visto bueno de cada amigo (no tocan su cara) y son baratas de probar. Los atuendos son **solo locales**: tú los ves en tu móvil; el rival online no (pendiente, exige cambiar el protocolo). Accesorios (hecho): los `extra` que ya dibuja `heads.js` (gafas, cinta, cinta de punto, gorra, auricular, aro) a 400–1.200, comprados una vez para todos; exclusivos del camino y de cada temporada. Entradas alternativas (hecho): Rayo, Llamas, Grúa, Recreativa, Baño portátil y Foco, las que no dependen del personaje, a 1.000–2.000. Después: atuendos temáticos por personaje.

## Desbloqueo de personajes

Decisión: **8 iniciales, el resto se desbloquea**, con tres vías para probarlos (lo que más engancha sin frustrar):
- **Rotación diaria** de 3 personajes gratis (sorteo con la fecha como semilla, igual en todos los móviles, sin servidor).
- **Probar 1 combate** cualquier bloqueado viendo un anuncio.
- Desbloqueo definitivo con monedas, con las fichas del objetivo o con los premios de personaje del camino.

En online se elige entre los propios; el rival puede llevar cualquiera (el protocolo solo envía el índice). Decidido para la beta: todo desbloqueado (`BETA_TODO_ABIERTO` activo en `src/coleccion.js`) para que cada uno pueda jugar con su cara. El sistema de bloqueo, rotación y «Probar» está hecho y se prueba con `?bloqueo=1`; para la app basta con apagar el interruptor.

## Modos de partida y eventos

| Modo | Reglas | Online | Fase |
|---|---|---|---|
| Combate | El actual | Sí | — |
| Arcade (hecho) | 8 rivales al azar (fácil ×2, normal ×3, difícil ×3) y El Buitre; 2 continuaciones con anuncio; primera victoria final: cofre épico + 200, después oro + 50 | No | 2b |
| Locura del día (hecha, local) | Una regla loca distinta cada día (misma para todos, sale de la fecha) y cofre de oro con 3 victorias | Local; online pendiente (fase 3) | 2c / 3 |
| Retos diarios (hechos) | 3 de 11 posibles («gana 2 con alguien de Minaya», «remata a un rival», «supera 3 rivales del arcade»…); cambiar uno con anuncio | Cuentan los dos | 2c |
| Mejor de 3 | Asaltos más cortos | Sí (cambia reglas) | 3 |

**Jefe del arcade (decisión): El Buitre**, el que da nombre a La Quinta. Personaje ficticio (no es ningún amigo, así que no hace falta su permiso) hecho a partir de Tanque: más grande, 230 de vida, pegada 1,25, de negro y oro, con gafas y corona en la escalera. Solo existe en el arcade (`BOSS` en `src/arcade.js`).

**Ascensión del arcade (hecha, solo local).**
- **Vueltas:** al completar el arcade se abre la vuelta 2, y cada vuelta superada abre la siguiente, sin fin (el número se corta en 999 solo por sanidad del guardado). La vuelta 1 es el arcade de siempre, con su épico la primera vez.
- **Guardado:** el récord va en `arcade.vueltaMax` (progreso v4).
- **Elegir vuelta:** se puede empezar en cualquiera de las abiertas. En la pantalla del arcade: ⏮ a la 1, ◀ ▶ de una en una y ⏭ a la más alta. Al ganar al jefe se sigue con la siguiente.
- **Sin cambios en el motor:** se endurece con copias de la configuración de los rivales (misma id) y con `mods` de `Match` que ya existen. No cambian ni `RULES` ni el hash de `sim.mjs`.
- **Dónde están los valores:** `dureza()`, `locuraDe()` y `premioVuelta()` de `src/arcade.js`. k = vuelta − 1.

**Curva y muro.** Hasta la 10 la dureza crece en línea recta; desde la 11 se multiplica cada vuelta.

| Tramo (lo dice la pantalla) | Vueltas | Cómo crece |
|---|---|---|
| ASUMIBLE | 2–5 | Lineal: vida +10 % por vuelta (jefe +15 %), pegada +6 % (jefe +8 %) |
| DURA | 6–10 | La misma subida lineal |
| EL MURO | 11–15 | Sobre lo de la 10, ×1,18 de vida y ×1,12 de pegada por vuelta |
| IMPOSIBLE | 16 en adelante | Sigue multiplicando hasta los topes |

- **Topes**, para que nada se desborde: vida ×12 (jefe ×15) y pegada ×6 (jefe ×7). Se alcanzan hacia las vueltas 22–23; desde ahí la dureza ya no sube, aunque la vuelta siga contando para el récord.
- **IA:** la CPU va en difícil desde la vuelta 2. La IA solo tiene 3 niveles y no se fuerza más allá, así que no se rompe.
- **Muro evidente y no un bug:** a partir de la 16 un rival aguanta 7 veces más y pega casi 4 veces más fuerte. Se ve en la pantalla (tramo en rojo y los multiplicadores).

| | V2 | V4 | V7 | V10 | V12 | V15 | V18 | V20 |
|---|---|---|---|---|---|---|---|---|
| Vida de los rivales | ×1,1 | ×1,3 | ×1,6 | ×1,9 | ×2,65 | ×4,35 | ×7,1 | ×9,9 |
| Pegada de los rivales | ×1,06 | ×1,18 | ×1,36 | ×1,54 | ×1,93 | ×2,71 | ×3,8 | ×4,8 |
| Vida / pegada del jefe | ×1,15 / ×1,08 | ×1,45 / ×1,24 | ×1,9 / ×1,48 | ×2,35 / ×1,72 | ×3,3 / ×2,2 | ×5,4 / ×3 | ×8,8 / ×4,3 | ×12,3 / ×5,3 |
| Trofeos al ganar | ×1,1 | ×1,3 | ×1,6 | ×1,9 | ×2 | ×2 | ×2 | ×2 |
| Locura de esa vuelta | — | — | — | — | Suelo de hielo | Lluvia de jamones | Turbo | — |

La pegada extra solo cuenta en los golpes básicos; los especiales no suben. Las derrotas siguen restando 10 trofeos.

**Premios por vencer al jefe:**
- Primera vez en esa vuelta: cofre de oro en las vueltas 2–3 y épico desde la 4, más 100 + 50·k monedas, con tope de 600 desde la 11.
- Vuelta repetida: cofre de oro y 50 + 15·k monedas, con tope de 200.
- Trofeos: +10 % por vuelta, con tope ×2 desde la 11.
- El épico solo sale la primera vez de cada vuelta. El muro corta en la práctica hacia la vuelta 15–18: unos 12–15 épicos en total.

**Locuras por vuelta**, cada 3 vueltas (3, 6, 9, 12…), por turno: Cabezones XXL → Gravedad lunar → Especial infinito → Suelo de hielo → Lluvia de jamones → Turbo.
- Solo entran las simétricas.
- Se quedan fuera Espejo y Ruleta (cambian de luchador) y Muerte súbita (con la pegada extra sería un golpe y fuera).
- Especial infinito y los jamones (que curan en proporción a la vida de cada uno) dan un respiro, porque los especiales no suben con la pegada.
- Se ven en el selector como una etiqueta de color.

Criterio general:
- Repetir una vuelta da poco más que el arcade normal.
- Las 2 continuaciones con anuncio se mantienen en todas las vueltas.
- Las vueltas 2–10 se pueden ganar en difícil; el muro llega desde la 11.

Locuras hechas (`mods` de `Match`, ver `combate.md`): Gravedad lunar, Turbo (x1,3), Especial infinito, Muerte súbita (un tercio de vida) y Espejo (los dos con el mismo). También hechas: Suelo de hielo, Lluvia de jamones (curan o cargan energía), Cabezones XXL (solo imagen) y Luchadores al azar (en cada combate). Si cambian la simulación deben salir de `world.rng` y de opciones de `Match`; online solo cuando el modificador viaje en la propuesta `empezar`, subiendo `RULES` y pasando `tools/sim.mjs` y `tools/red-sim.mjs`.

## Puntos de anuncio

Todos con recompensa, con tope diario por punto (`AD_POINTS` en `src/ads.js`) y un tope total de 30 al día.

| Punto | Dónde | Recompensa | Tope/día | Fase |
|---|---|---|---|---|
| `doblar` | Resultado | x2 monedas del combate | 5 | 1 (hecho) |
| `racha` | Resultado, al perder una racha de 3+ | Recupera la racha | 1 | 1 (hecho) |
| `acelerar` | Huecos de cofre | −30 min al que se está abriendo (no hay anuncio que abra un cofre entero) | 3 | 2a (hecho) |
| `probar` | Selección, personaje bloqueado | 1 combate con él | 3 | 2a (hecho; sin uso en la beta) |
| `continuar` | Arcade, al perder | Sigue contra el mismo rival | 2 | 2b (hecho) |
| `reto` | Hoy | Cambia un reto (3 por carta) | 9 | 2c (hecho) |
| `ruleta` | HOY | Tiradas extra de la ruleta (la primera es gratis) | 3 | 2c (hecho) |
| `tienda` | Tienda | 40 monedas | 3 | 2c (hecho) |

Nunca: anuncios al abrir, entre combates, en mitad de una partida online o sin que se pulse un botón que diga «anuncio».

## Rediseño de la interfaz

Detalle de lo construido en `interfaz.md`.

| Pantalla | Hecho (fases 1–2d y rediseño) | Pendiente |
|---|---|---|
| Inicio (`screen-title`) | Limpio, con la demostración de fondo: cabecera mínima (nivel y XP, trofeos, monedas, ajustes), logotipo pequeño, losetas a los lados (LUCHADORES y TIENDA; HOY y COFRES con aviso) y abajo ARCADE · JUGAR · ONLINE. Los huecos de cofre van en una hoja que sube desde abajo. En el centro, tu luchador grande (el elegido en Luchadores o el más usado) delante de la demostración | — |
| Resultado | Dos tarjetas laterales (no tapan al ganador): monedas, desglose, XP, cofre, nivel, maestría, retos; racha, «x2» y «Salvar racha»; marcador de la serie; botones del arcade | Cofre que vuela al hueco |
| Estadísticas | Resumen, local por dificultad, online, tus luchadores | Pestaña Perfil (fase 4) |
| Luchadores | Colección con candados, maestría, fichas, compra, atuendos, accesorios, entradas y «PONER EN EL INICIO» | Accesorios dibujados nuevos |
| Hoy | Evento de hoy, ruleta, Locura del día, 3 retos, cofre de remates | — |
| Arcade | Escalera con El Buitre; ascensión sin fin (curva con muro desde la 11, Locura cada 3 vueltas) con selector de vuelta, récord y «VUELTA n+1 ▶» | Final con escena propia del jefe |
| Selección | Candados, «GRATIS» y «Probar» (con `?bloqueo=1`), cinta de la Locura | — |
| Tienda | Ofertas del día (rotan con la fecha) y monedas gratis con anuncio | Más tipos de oferta |
| Trofeos | Camino con arenas y pase de temporada | — |

## Datos guardados

Clave `hf.progreso` de `localStorage`, JSON con versión `v` (formato en `docs/claude/arquitectura.md` → «Progreso»). Cada versión nueva añade una función de migración; los campos que falten se rellenan con los valores por defecto, y si `localStorage` falla el juego sigue en memoria. La v2 (fase 2) añadió `nivel`, `xp`, `cofres`, `fichas`, `desbloqueados`, `compras`, `equipado`, `arcade` y, en `dia`, `retos` y `locura`.

## Fases

| Fase | Contenido | Hecho cuando |
|---|---|---|
| 1. Progreso (hecha, rama `progreso`) | `progreso.js` (guardado versionado), `ads.js` (proveedor simulado), estadísticas, rachas, marcador de la serie, monedas y su panel, «x2» y «Salvar racha» | Se ganan y guardan monedas y estadísticas al recargar, también con `localStorage` bloqueado; el abandono cuenta; online no cambia (`sim.mjs` y `red-sim.mjs` sin tocar) |
| 2a. Colección (hecha) | Hub de inicio, cofres, fichas, bloqueo con rotación y prueba (apagado en la beta), atuendos, nivel y maestría | Ciclo completo combate → cofre → desbloqueo con los precios de arriba. Pendiente: atuendos visibles para el rival online (cambio de protocolo, decidido dejarlo para más adelante) |
| 2b. Arcade (hecha) | 8 rivales, El Buitre, continuar con anuncio | Se puede acabar y da un cofre épico la primera vez |
| 2c. Diario (hecha) | Retos diarios, Locura del día (9 reglas, local), ruleta, tienda con ofertas del día, accesorios y entradas alternativas | Cambian a medianoche sin servidor; `sim.mjs` con el mismo hash |
| 2d. Escalera y temporadas (hecha) | Trofeos que suben y bajan, tramos con premios, pase de temporada y eventos con calendario, trofeos también en online y contra bots | Ver «Escalera de trofeos, temporadas y eventos» |
| 3. Combate (sin empezar) | Bloqueo, combos, mejor de 3, locuras online | Reglas nuevas con `RULES` subido y simulaciones en verde |
| 4. App pública | Perfiles, ranking, liga, SDK real de anuncios (AdMob o similar) en `ads.js` | Ver «A debatir al llegar a la fase 4» en `mejoras.md` |

Música y vibración pueden entrar en cualquier hueco.

## Siguientes pasos (tras la fase 2d)

1. Probar en móvil reales (cofres, Luchadores, Hoy, arcade, trofeos, tienda) y ajustar precios, tiempos y trofeos con lo que digan los amigos.
2. Fase 3, en su propia rama: es la única que cambia la simulación y el equilibrio de todos. Orden: mejor de 3 (en local por flujo, varias `Match` seguidas; online exige que la serie viaje en el protocolo) → bloqueo (mantener atrás, menos daño y empuje; un agarre lo rompe) → combos cortos (revisar la invulnerabilidad `hitstun + 0,14 s`) → locuras online (los `mods` en la propuesta `empezar`). Cada paso con `RULES` subido, `tools/sim.mjs` y `tools/red-sim.mjs`.
3. Pendientes de la fase 2: que el rival online vea tu atuendo, accesorio y entrada (cambio de protocolo, aplazado); accesorios dibujados nuevos (corona, gorro de Navidad) en `heads.js`; escena propia del final del arcade.

Decisiones tomadas el 2026-12-02: beta con todo abierto; economía de la tabla tal cual (el x2 también duplica el +50 diario); abandonar en local rompe la racha; atuendos genéricos primero y solo locales; jefe: El Buitre.

Decisiones abiertas: si la fase 3 se hace antes o después de oír a los amigos (mejoras.md recomendaba después); si las victorias del arcade y de la Locura deben contar para la racha (ahora sí).

## Bots que simulan jugadores (fase 4, a debatir)

Idea del autor: que «Buscar partida» dé sensación de mucha gente conectada mientras haya pocos jugadores, con bots creíbles. Hoy el bot de relleno (`cola.js`, espera de 8-15 s) es evidente. No es una decisión tomada ni asesoramiento legal; revisar las políticas de Apple y Google antes de publicar, y consultar a alguien con conocimiento legal si la app mueve dinero real.

**Mejoras para que parezca una partida con gente**
- Nombre, nivel, trofeos y personaje acordes a los del jugador, con rotación de personajes.
- Espera de duración variable.
- Comportamiento humano: fallos, dudas, ritmo cambiante.
- Resultados ajustados (a veces pierde; gana más o menos según la racha del jugador) para no frustrar ni aburrir.

**Reglas para no caer en engaño**
- Una frase en términos o política de privacidad: «algunas partidas pueden enfrentarte a oponentes controlados por el juego». No hace falta en la pantalla de búsqueda.
- Nada que afirme que es una persona («jugador real», «amigo», «en línea ahora»).
- Sin chat ni emotes que finjan conversación humana, ni solicitudes de amistad falsas.
- Sin bots en ranking, ligas ni premios: ahí solo personas.
- Sin usar al bot para empujar compras o anuncios (por ejemplo, que gane para vender una mejora).
- Vía intermedia si hay dudas: bots con nombre y personalidad propios («Rivales del barrio»), sin decir que son personas.

## Escalera de trofeos, temporadas y eventos (fase 2d, hecha)

Decidido el 2026-12-02 en lugar de fantasmas de jugadores reales (guardar y repartir partidas exigiría servidor y quedaría justo en el plan gratuito). Todo local, sin servidor. Hecho así (`src/escalera.js`, `src/tienda.js`, pantalla Trofeos):

| Pieza | Cómo |
|---|---|
| Trofeos | Online y bot ±30/20; CPU fácil/normal/difícil +8/15/22 y −4/8/12; arcade +15 por rival, +40 el jefe, −10. Empate 0. Abandono resta como derrota |
| Suelo | Al alcanzar una arena no se baja de su marca |
| Camino | 14 tramos de 50 a 2000: cofres (plata, oro, épico), monedas, 2 personajes (en la beta, 20 fichas y 300 monedas), 4 arenas (Playa 100, Discoteca 300, Feria 620, Sierra 1050; Azotea y Estadio de inicio) y 2 accesorios exclusivos (Cinta de oro 500, Gafas de oro 2000). Se cobran a mano |
| Arenas | Escenarios: en local y contra el bot solo salen los tuyos; con una persona, el que toca por la semilla |
| Temporada | 28 días desde el 5-1-2026, tema que rota (Botijo, Verbena, Jamón, Sierra). Pase de 20 niveles (50 puntos cada uno; ganar +10, jugar +3): monedas, plata en pares, oro en 5 y 10, épico en 15, y en el 20 la cinta de la temporada. El pase se reinicia, los trofeos no |
| Eventos | Calendario fijo: martes online (+50 % trofeos online), miércoles de arcade (x2 en arcade), finde loco (viernes a domingo, x2 en la Locura), Navidad 20-12 a 6-1 (x1,5 en todo y manda sobre los demás). Se ven en HOY |
| Bot | Nivel según trofeos: <150 fácil, <600 normal, si no difícil, ±1 al azar a veces |

- **Escalera:** un único contador de trofeos; sube al ganar y baja al perder, en local, arcade, online y contra bots. Cada tramo da cofres, personajes y arenas.
- **Temporadas sin reiniciar trofeos:** cada pocas semanas, un pase de recompensas con premios exclusivos y tema propio, según victorias o trofeos de la temporada. Los trofeos no se tocan.
- **Eventos:** Locuras y retos especiales con calendario fijo por fecha (como HOY), sin servidor.
- **Personas o bots:** «Buscar partida» ya empareja con una persona y, si no hay nadie en 8-15 s, pone un bot; solo hay que sumar los trofeos al resultado. El nivel del bot debe ajustarse a los trofeos del jugador.
- **Limitación:** los trofeos van en `localStorage` y se pueden editar. Vale mientras no haya ranking público; con ranking (fase 4) tendrán que vivir en servidor y validarse.
- Los bots siguen las reglas de «Bots que simulan jugadores».
- **Beta:** con `BETA_TODO_ABIERTO` (activo salvo `?bloqueo=1`) las 6 arenas salen desde el principio; el camino de trofeos sigue dando su premio al cobrarlo, pero sin bloquear escenarios. Con `?bloqueo=1` solo salen La Azotea y El Estadio hasta abrir las demás.
