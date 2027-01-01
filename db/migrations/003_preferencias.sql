-- Preferencias del torneo activo (nombre y fecha, ajustes de puntos y emparejamiento, clubes exentos y datos de la hoja).
-- `nombre` ya existe desde la 001. Los jsonb nacen vacíos: el código completa con los valores por defecto.

ALTER TABLE torneo
  ADD COLUMN fecha          date,
  ADD COLUMN ajustes        jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN clubes_exentos jsonb NOT NULL DEFAULT '[]',
  ADD COLUMN hoja           jsonb NOT NULL DEFAULT '{}';
