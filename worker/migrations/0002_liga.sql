-- Resultados online, trofeos, liga semanal y cara a cara (fase 2).
ALTER TABLE jugadores ADD COLUMN liga_semana INTEGER NOT NULL DEFAULT 0; -- semana de `liga_puntos`
ALTER TABLE jugadores ADD COLUMN liga_puntos INTEGER NOT NULL DEFAULT 0;
ALTER TABLE jugadores ADD COLUMN dia INTEGER NOT NULL DEFAULT 0; -- día de `ganadas_dia`
ALTER TABLE jugadores ADD COLUMN ganadas_dia INTEGER NOT NULL DEFAULT 0; -- victorias y empates que han sumado

-- a = asiento 0 de la sala, b = asiento 1. Los id de sala llevan «:»; los del bot, no.
CREATE TABLE partidas (
  id TEXT PRIMARY KEY,
  a TEXT,
  b TEXT,
  inf_a TEXT, -- resultado que informa cada uno
  inf_b TEXT,
  estado TEXT NOT NULL DEFAULT 'abierta', -- abierta · hecha
  sello TEXT, -- quién la cerró: lo demás de esa transacción solo se aplica con él
  creada INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX partidas_a ON partidas (a);
CREATE INDEX partidas_b ON partidas (b);

-- a < b
CREATE TABLE parejas (
  a TEXT NOT NULL,
  b TEXT NOT NULL,
  semana INTEGER NOT NULL,
  jugadas INTEGER NOT NULL, -- esta semana
  victorias_a INTEGER NOT NULL DEFAULT 0, -- desde siempre
  victorias_b INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (a, b)
) WITHOUT ROWID;
CREATE INDEX parejas_b ON parejas (b);
