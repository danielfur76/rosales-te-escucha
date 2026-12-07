CREATE EXTENSION IF NOT EXISTS postgis;

DO $$
BEGIN
  CREATE TYPE estado_reclamo AS ENUM ('pendiente', 'verificado', 'en_curso', 'resuelto');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS categorias (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE,
  color TEXT NOT NULL DEFAULT '#2563eb',
  icono TEXT NOT NULL DEFAULT 'alert-circle',
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reclamos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo TEXT NOT NULL UNIQUE,
  categoria_id INTEGER NOT NULL REFERENCES categorias(id) ON DELETE RESTRICT,
  titulo TEXT NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  estado estado_reclamo NOT NULL DEFAULT 'pendiente',
  prioridad SMALLINT NOT NULL DEFAULT 1 CHECK (prioridad BETWEEN 1 AND 4),
  lat NUMERIC(10, 7) NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lon NUMERIC(10, 7) NOT NULL CHECK (lon BETWEEN -180 AND 180),
  geom geometry(Point, 4326) GENERATED ALWAYS AS (ST_SetSRID(ST_MakePoint(lon::float8, lat::float8), 4326)) STORED,
  ubicacion geography(Point, 4326) GENERATED ALWAYS AS (ST_SetSRID(ST_MakePoint(lon::float8, lat::float8), 4326)::geography) STORED,
  direccion TEXT,
  foto_url TEXT,
  adhesiones_count INTEGER NOT NULL DEFAULT 0 CHECK (adhesiones_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE SEQUENCE IF NOT EXISTS reclamo_codigo_seq START WITH 1;

ALTER TABLE reclamos ALTER COLUMN codigo SET DEFAULT (
  'REC-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(nextval('reclamo_codigo_seq')::TEXT, 5, '0')
);

CREATE INDEX IF NOT EXISTS reclamos_geom_gist_idx ON reclamos USING GIST (geom);
CREATE INDEX IF NOT EXISTS reclamos_ubicacion_gist_idx ON reclamos USING GIST (ubicacion);
CREATE INDEX IF NOT EXISTS reclamos_categoria_idx ON reclamos(categoria_id);
CREATE INDEX IF NOT EXISTS reclamos_estado_idx ON reclamos(estado);
CREATE INDEX IF NOT EXISTS reclamos_created_idx ON reclamos(created_at DESC);

CREATE TABLE IF NOT EXISTS historial_estados (
  id BIGSERIAL PRIMARY KEY,
  reclamo_id UUID NOT NULL REFERENCES reclamos(id) ON DELETE CASCADE,
  estado estado_reclamo NOT NULL,
  nota TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS historial_reclamo_idx ON historial_estados(reclamo_id, created_at DESC);

CREATE TABLE IF NOT EXISTS adhesiones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reclamo_id UUID NOT NULL REFERENCES reclamos(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  nombre TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (reclamo_id, session_id)
);

CREATE TABLE IF NOT EXISTS geocoding_cache (
  id BIGSERIAL PRIMARY KEY,
  query TEXT NOT NULL,
  query_key TEXT GENERATED ALWAYS AS (lower(trim(query))) STORED,
  lat NUMERIC(10, 7) NOT NULL,
  lon NUMERIC(10, 7) NOT NULL,
  display_name TEXT NOT NULL,
  rank INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (query_key, lat, lon)
);

CREATE OR REPLACE FUNCTION actualizar_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_reclamos_updated_at ON reclamos;
CREATE TRIGGER trg_reclamos_updated_at
BEFORE UPDATE ON reclamos
FOR EACH ROW EXECUTE FUNCTION actualizar_updated_at();
