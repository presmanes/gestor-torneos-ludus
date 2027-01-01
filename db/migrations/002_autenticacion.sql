-- Cuenta del organizador y sesiones de `express-session` (almacén `connect-pg-simple`, tabla `sesion`).
-- No se usa el table.sql del paquete: trae `WITH (OIDS=FALSE)`, que PostgreSQL 12+ no admite.

CREATE TABLE organizador (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario   text        NOT NULL UNIQUE CHECK (usuario <> '' AND usuario = lower(usuario)),
  hash      text        NOT NULL,          -- bcrypt; nunca la contraseña
  creado_en timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sesion (
  sid    varchar      NOT NULL PRIMARY KEY,
  sess   json         NOT NULL,
  expire timestamp(6) NOT NULL
);
CREATE INDEX sesion_expire ON sesion (expire);
