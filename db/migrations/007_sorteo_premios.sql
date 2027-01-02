-- Sorteo del orden de elección de premios del torneo activo: `{ orden: [ids], incluirBajas }`, o `{}` si no hay sorteo.
-- Se reinicia con el torneo («Nuevo torneo»): los ids de jugador vuelven a empezar y el orden anterior no debe aplicarse a otros.
ALTER TABLE torneo ADD COLUMN sorteo_premios jsonb NOT NULL DEFAULT '{}';
