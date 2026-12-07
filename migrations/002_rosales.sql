-- ROSALES TE ESCUCHA — migración 002
-- Nuevos estados del ciclo de vida, localidades, subtipos (estacionamiento),
-- fotos múltiples, novedades internas y respuesta pública.

-- ============ 1) Estados ============
ALTER TYPE estado_reclamo RENAME TO estado_reclamo_old;

CREATE TYPE estado_reclamo AS ENUM (
  'recibido',
  'en_evaluacion',
  'derivado',
  'en_proceso',
  'resuelto',
  'no_corresponde'
);

ALTER TABLE reclamos ALTER COLUMN estado DROP DEFAULT;
ALTER TABLE reclamos ALTER COLUMN estado TYPE estado_reclamo USING (
  CASE estado::text
    WHEN 'pendiente' THEN 'recibido'
    WHEN 'verificado' THEN 'en_evaluacion'
    WHEN 'en_curso' THEN 'en_proceso'
    WHEN 'resuelto' THEN 'resuelto'
  END::estado_reclamo
);
ALTER TABLE reclamos ALTER COLUMN estado SET DEFAULT 'recibido';

ALTER TABLE historial_estados ALTER COLUMN estado TYPE estado_reclamo USING (
  CASE estado::text
    WHEN 'pendiente' THEN 'recibido'
    WHEN 'verificado' THEN 'en_evaluacion'
    WHEN 'en_curso' THEN 'en_proceso'
    WHEN 'resuelto' THEN 'resuelto'
  END::estado_reclamo
);

DROP TYPE estado_reclamo_old;

-- ============ 2) Localidades ============
CREATE TABLE IF NOT EXISTS localidades (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE,
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE reclamos
  ADD COLUMN IF NOT EXISTS localidad_id INTEGER REFERENCES localidades(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS barrio TEXT,
  ADD COLUMN IF NOT EXISTS subtipo TEXT,
  ADD COLUMN IF NOT EXISTS respuesta_publica TEXT;

CREATE INDEX IF NOT EXISTS reclamos_localidad_idx ON reclamos(localidad_id);
CREATE INDEX IF NOT EXISTS reclamos_subtipo_idx ON reclamos(subtipo);

-- ============ 3) Categorías con subtipo ============
ALTER TABLE categorias
  ADD COLUMN IF NOT EXISTS subtipo_requerido BOOLEAN NOT NULL DEFAULT FALSE;

-- ============ 4) Fotos múltiples ============
CREATE TABLE IF NOT EXISTS reclamo_fotos (
  id BIGSERIAL PRIMARY KEY,
  reclamo_id UUID NOT NULL REFERENCES reclamos(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  orden SMALLINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS reclamo_fotos_reclamo_idx ON reclamo_fotos(reclamo_id, orden);

-- ============ 5) Novedades internas del panel ============
CREATE TABLE IF NOT EXISTS novedades (
  id BIGSERIAL PRIMARY KEY,
  reclamo_id UUID NOT NULL REFERENCES reclamos(id) ON DELETE CASCADE,
  texto TEXT NOT NULL,
  autor TEXT NOT NULL DEFAULT 'admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS novedades_reclamo_idx ON novedades(reclamo_id, created_at DESC);
