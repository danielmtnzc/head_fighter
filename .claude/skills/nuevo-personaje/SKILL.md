---
name: nuevo-personaje
description: Crear un personaje nuevo del juego a partir de un amigo. Usar cuando el usuario diga «crear nuevo personaje», «nuevo personaje», «añade a un amigo» o algo parecido.
---

1. Lee `docs/claude/monigotes.md`: es la guía y manda sobre este resumen.
2. Antes de tocar código, pregunta en un solo mensaje lo que el usuario no haya dicho:
   - nombre o apodo y foto;
   - equipo (LPS, La Quinta del Buitre, Minaya o varios);
   - altura, peso y complexión (vale en corto: «1,80, 80kg y medio»);
   - ulti; si no sabe cuál poner, que responda `PENSAR` y la pensáis juntos.
3. Guarda en `fotos/<id>/` las fotos y la `ficha.md` con todos los parámetros (solo local, nunca a git).
4. Sigue la guía: traducir medidas, dibujar, ulti, comprobar y actualizar las tablas.
