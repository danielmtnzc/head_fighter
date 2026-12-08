-- Denuncias de nombres de usuario. Una por denunciante y nombre denunciado.
CREATE TABLE denuncias (
  denunciado TEXT NOT NULL,
  nombre TEXT NOT NULL, -- el que tenía al denunciarlo
  denunciante TEXT NOT NULL,
  creada INTEGER NOT NULL,
  PRIMARY KEY (denunciado, nombre, denunciante)
) WITHOUT ROWID;
CREATE INDEX denuncias_denunciante ON denuncias (denunciante);
