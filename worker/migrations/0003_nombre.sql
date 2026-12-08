-- Nombre de usuario escrito por el jugador: cuántas veces lo ha cambiado y cuándo fue la última.
ALTER TABLE jugadores ADD COLUMN nombre_cambios INTEGER NOT NULL DEFAULT 0;
ALTER TABLE jugadores ADD COLUMN nombre_desde INTEGER NOT NULL DEFAULT 0;
