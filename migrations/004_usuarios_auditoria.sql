-- 004: operadores por área, asignación de reclamos y auditoría
CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE,
  area TEXT NOT NULL DEFAULT '',
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE reclamos
  ADD COLUMN IF NOT EXISTS asignado_a INTEGER REFERENCES usuarios(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS auditoria (
  id BIGSERIAL PRIMARY KEY,
  reclamo_id UUID REFERENCES reclamos(id) ON DELETE CASCADE,
  accion TEXT NOT NULL,
  detalle TEXT,
  operador TEXT NOT NULL DEFAULT 'admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS auditoria_reclamo_idx ON auditoria(reclamo_id, created_at DESC);

-- Encuesta de satisfacción del vecino al resolverse el reclamo
ALTER TABLE reclamos
  ADD COLUMN IF NOT EXISTS satisfaccion SMALLINT CHECK (satisfaccion BETWEEN 1 AND 5),
  ADD COLUMN IF NOT EXISTS satisfaccion_comentario TEXT;
