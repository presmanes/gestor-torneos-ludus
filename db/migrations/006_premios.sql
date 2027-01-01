-- Premios del torneo activo: qué premios están activos, elecciones del organizador y votaciones (0–10), tal como las guarda el motor.
-- Se reinician con el torneo («Nuevo torneo»): los ids de jugador vuelven a empezar y las votaciones antiguas no deben aplicarse a otros.
ALTER TABLE torneo ADD COLUMN premios jsonb NOT NULL DEFAULT '{}';
