-- 003: email opcional del vecino + foto de resolución
ALTER TABLE reclamos
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS foto_resolucion_url TEXT;
