-- Histórico de torneos (solo zona de organizador). Cada registro es la copia desnormalizada (nombres en vez de ids) que
-- genera `archiveTournament` del motor, en `datos`; las demás columnas sirven para listar y filtrar sin abrir el jsonb.
CREATE TABLE historico (
  id          text        PRIMARY KEY,
  nombre      text        NOT NULL,
  fecha       date,
  anio        text        NOT NULL,
  organizador text        NOT NULL DEFAULT '',
  guardado_en timestamptz NOT NULL,
  datos       jsonb       NOT NULL
);
CREATE INDEX historico_anio ON historico (anio);

-- Registro del histórico al que corresponde el torneo activo: archivarlo otra vez lo actualiza en vez de duplicarlo.
-- Sin clave ajena a propósito: si se borra el registro, archivar de nuevo lo recrea con el mismo id.
ALTER TABLE torneo ADD COLUMN historico_id text;
