# Head Fighter

Juego web 2D de peleas uno contra uno: estética de cabezones (cabeza enorme, cuerpo pequeño) y mecánicas de lucha arcade. Nació como web para un grupo de amigos (los personajes son ellos, con su foto como cabeza y un golpe especial propio), pero **el objetivo ahora es publicarlo como app abierta a todo el mundo y que pueda crecer mucho**: decidir pensando en jugadores desconocidos, privacidad, trampas y escala. HTML5 Canvas + JavaScript en módulos ES, sin dependencias ni build. El único backend es el servidor de salas del modo online (`worker/`, Cloudflare).

Idioma del proyecto: español (textos, comentarios y documentación).

Si el usuario pide «crear nuevo personaje», seguir docs/claude/monigotes.md: primero se le pregunta. Las fotos originales y la ficha de cada personaje van en `fotos/<id>/`, solo en local.

## Secciones

- docs/claude/comandos.md — cómo arrancar el juego, probarlo en el móvil y depurarlo.
- docs/claude/arquitectura.md — carpetas, bucle de juego, fases del combate y cómo se comunican los módulos.
- docs/claude/monigotes.md — guía para convertir la foto de un amigo en personaje: qué datos pedir, cómo dibujarlo, comprobaciones y preferencias del usuario. Leer siempre antes de crear o retocar un personaje, y actualizarla con sus correcciones.
- docs/claude/personajes.md — cómo añadir un personaje (foto, cuerpo, estadísticas) y todos los campos de su configuración.
- docs/claude/especiales.md — tipos de ataque especial, sus parámetros y cómo crear un tipo nuevo.
- docs/claude/combate.md — ataques básicos, impactos, invulnerabilidad, energía, IA y valores de equilibrio.
- docs/claude/interfaz.md — pantallas, HUD, controles táctiles y de teclado, escenario.
- docs/claude/online.md — modo online: piezas, protocolo, reglas al cambiar el juego, desconexiones, servidor publicado y pendientes.
- docs/claude/mejoras.md — análisis de qué añadir para que el juego enganche (ideas, fases propuestas, restricciones y preguntas para quienes lo prueben).
- docs/claude/plan-enganche.md — plan de progresión y monetización con anuncios con recompensa: bucle, economía, cofres, desbloqueos, modos, puntos de anuncio, rediseño y fases con su estado.
- docs/claude/plan-social.md — ligas privadas, trofeos, temporada, copas y ranking: lo pendiente y cómo funciona hoy el servidor.
- docs/claude/plan-ligas.md — cómo construir las ligas privadas, la temporada y los trofeos nuevos: datos, API, fases y su estado.
- docs/claude/plan-app.md — plan de la app Android e iPhone (Capacitor, AdMob, acceso con Google nativo) y su estado.
- docs/claude/idiomas.md — idiomas (español e inglés): cómo se traducen los textos, archivos por zona, selector, regla de no traducir los datos de personajes (hash del online) y cómo añadir un idioma.
- docs/claude/soluciones.md — registro de bugs difíciles ya resueltos.
- dudas.md — decisiones pendientes: grupos de amigos de pago, alta fiscal y qué falta para enganchar (amigos, liga, ranking).
- docs/online.md y docs/online-plan.md — investigación y plan previos del modo online (históricos; manda docs/claude/online.md).
