-- Ligas privadas. Plan: docs/claude/plan-ligas.md.
-- ¡BORRA TODOS LOS DATOS! Hasta aquí solo había pruebas: se rehace el esquema sin amigos ni liga semanal.
DROP TABLE IF EXISTS amigos;
DROP TABLE IF EXISTS jugadores;
DROP TABLE IF EXISTS progreso;
DROP TABLE IF EXISTS partidas;
DROP TABLE IF EXISTS parejas;
DROP TABLE IF EXISTS denuncias;

-- uid = identificador de Firebase; nunca se enseña a otros jugadores
CREATE TABLE jugadores (
  uid TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  nombre_cambios INTEGER NOT NULL DEFAULT 0, -- veces que lo ha escrito
  nombre_desde INTEGER NOT NULL DEFAULT 0, -- cuándo fue la última
  trofeos INTEGER NOT NULL DEFAULT 0,
  trofeos_max INTEGER NOT NULL DEFAULT 0,
  dia INTEGER NOT NULL DEFAULT 0, -- día de los dos contadores siguientes
  ganadas_dia INTEGER NOT NULL DEFAULT 0, -- victorias y empates que han sumado
  jugadas_dia INTEGER NOT NULL DEFAULT 0, -- partidas puntuadas: el cupo de la liga
  ultima TEXT, -- sello de la última partida puntuada
  creado INTEGER NOT NULL
) WITHOUT ROWID;

CREATE TABLE progreso (
  uid TEXT PRIMARY KEY,
  json TEXT NOT NULL,
  actualizado INTEGER NOT NULL
) WITHOUT ROWID;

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

-- a < b: cuántas partidas llevan entre ellos hoy
CREATE TABLE parejas (
  a TEXT NOT NULL,
  b TEXT NOT NULL,
  dia INTEGER NOT NULL,
  jugadas INTEGER NOT NULL,
  PRIMARY KEY (a, b)
) WITHOUT ROWID;
CREATE INDEX parejas_b ON parejas (b);

-- Denuncias de nombres de usuario. Una por denunciante y nombre denunciado.
CREATE TABLE denuncias (
  denunciado TEXT NOT NULL,
  nombre TEXT NOT NULL, -- el que tenía al denunciarlo
  denunciante TEXT NOT NULL,
  creada INTEGER NOT NULL,
  PRIMARY KEY (denunciado, nombre, denunciante)
) WITHOUT ROWID;
CREATE INDEX denuncias_denunciante ON denuncias (denunciante);

CREATE TABLE ligas (
  id INTEGER PRIMARY KEY AUTOINCREMENT, -- sin reutilizar ids: nada ajeno se cuela en una liga nueva
  codigo TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  creador TEXT NOT NULL,
  desde INTEGER NOT NULL, -- semana en que se creó
  creada INTEGER NOT NULL,
  miembros INTEGER NOT NULL DEFAULT 0,
  alias_sig INTEGER NOT NULL DEFAULT 2 -- el alias del próximo miembro; el creador es el 1 y nunca se repiten
);

CREATE TABLE liga_miembros (
  liga INTEGER NOT NULL,
  uid TEXT NOT NULL,
  alias INTEGER NOT NULL, -- cómo se le señala dentro de la liga sin enseñar el uid
  entro INTEGER NOT NULL,
  PRIMARY KEY (liga, uid)
) WITHOUT ROWID;
CREATE INDEX liga_miembros_uid ON liga_miembros (uid);
CREATE UNIQUE INDEX liga_miembros_alias ON liga_miembros (liga, alias);

CREATE TABLE liga_vetos (
  liga INTEGER NOT NULL,
  uid TEXT NOT NULL,
  PRIMARY KEY (liga, uid)
) WITHOUT ROWID;
CREATE INDEX liga_vetos_uid ON liga_vetos (uid);

-- puntos de cada jugador y semana: los mismos en todas sus ligas
CREATE TABLE semanas (
  uid TEXT NOT NULL,
  semana INTEGER NOT NULL,
  puntos INTEGER NOT NULL,
  ganadas INTEGER NOT NULL,
  PRIMARY KEY (uid, semana)
) WITHOUT ROWID;

-- puntos de más por duelo directo: solo cuentan en esa liga
CREATE TABLE liga_extra (
  liga INTEGER NOT NULL,
  uid TEXT NOT NULL,
  semana INTEGER NOT NULL,
  puntos INTEGER NOT NULL,
  PRIMARY KEY (liga, uid, semana)
) WITHOUT ROWID;
CREATE INDEX liga_extra_uid ON liga_extra (uid);

-- campeones de temporadas cerradas
CREATE TABLE palmares (
  liga INTEGER NOT NULL,
  temporada INTEGER NOT NULL,
  uid TEXT NOT NULL,
  nombre TEXT NOT NULL,
  PRIMARY KEY (liga, temporada, uid)
) WITHOUT ROWID;
CREATE INDEX palmares_uid ON palmares (uid);
