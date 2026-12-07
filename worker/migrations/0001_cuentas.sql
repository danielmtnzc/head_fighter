-- Cuentas, amigos y copia del progreso. Plan: docs/claude/plan-social.md (fase 1).
-- uid = identificador de Firebase; nunca se enseña a otros jugadores (se usa el código).
CREATE TABLE jugadores (
  uid TEXT PRIMARY KEY,
  codigo TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  trofeos INTEGER NOT NULL DEFAULT 0,
  creado INTEGER NOT NULL
) WITHOUT ROWID;

-- la amistad se guarda en los dos sentidos
CREATE TABLE amigos (
  uid TEXT NOT NULL,
  amigo TEXT NOT NULL,
  PRIMARY KEY (uid, amigo)
) WITHOUT ROWID;
CREATE INDEX amigos_amigo ON amigos (amigo); -- para borrar una cuenta de las listas ajenas

CREATE TABLE progreso (
  uid TEXT PRIMARY KEY,
  json TEXT NOT NULL,
  actualizado INTEGER NOT NULL
) WITHOUT ROWID;
