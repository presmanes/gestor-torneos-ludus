-- Número de rondas previstas del torneo activo (informativo: no limita el sorteo). Entre 1 y 15, como el máximo de rondas decidido.
ALTER TABLE torneo
  ADD COLUMN rondas_previstas smallint NOT NULL DEFAULT 3 CHECK (rondas_previstas BETWEEN 1 AND 15);
