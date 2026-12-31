-- Esquema mínimo para el torneo activo (docs/arquitectura.md §5, reducido: sin tabla `jugador` persistente ni `mesa`).
-- Las mesas viven dentro de `ronda.datos` hasta cerrar cómo se codifica el abandono.

CREATE TABLE torneo (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre    text        NOT NULL DEFAULT '',
  activo    boolean     NOT NULL DEFAULT false,
  next_id   integer     NOT NULL DEFAULT 1,
  creado_en timestamptz NOT NULL DEFAULT now()
);
-- Como mucho un torneo activo.
CREATE UNIQUE INDEX torneo_un_activo ON torneo (activo) WHERE activo;

CREATE TABLE participante (
  torneo_id   bigint  NOT NULL REFERENCES torneo (id) ON DELETE CASCADE,
  id          text    NOT NULL,           -- id del motor («p1», «p2»…)
  orden       integer NOT NULL,           -- orden de alta, para listar igual que el motor
  nombre      text    NOT NULL,
  nombre_norm text    NOT NULL,           -- criterio de «ya existe»
  club        text    NOT NULL DEFAULT '',
  nacion      text    NOT NULL DEFAULT '',
  baja        boolean NOT NULL DEFAULT false,
  lista       jsonb,
  PRIMARY KEY (torneo_id, id),
  UNIQUE (torneo_id, nombre_norm)
);

CREATE TABLE ronda (
  torneo_id bigint   NOT NULL REFERENCES torneo (id) ON DELETE CASCADE,
  numero    smallint NOT NULL CHECK (numero BETWEEN 1 AND 15),
  datos     jsonb    NOT NULL,
  PRIMARY KEY (torneo_id, numero)
);
