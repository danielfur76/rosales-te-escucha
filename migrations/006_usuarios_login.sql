-- 006: login individual por operador
ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS password_hash TEXT;
