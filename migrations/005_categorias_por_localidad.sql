-- 005: categorías que no aplican en determinadas localidades
-- (ej: no hay cloacas en Pehuen Co → "Cloacas" excluye esa localidad)
ALTER TABLE categorias
  ADD COLUMN IF NOT EXISTS localidades_excluidas INT[] NOT NULL DEFAULT '{}';
