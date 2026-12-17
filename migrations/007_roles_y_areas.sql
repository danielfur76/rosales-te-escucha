-- 007 · Roles por usuario y permisos por área
-- usuarios.rol: 'operario' | 'jefe' | 'admin'
-- categorias.area: área responsable sugerida para los reclamos de esa categoría
-- reclamos.area: área actual del reclamo (editable — derivación)
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS rol TEXT NOT NULL DEFAULT 'operario';
ALTER TABLE categorias ADD COLUMN IF NOT EXISTS area TEXT NOT NULL DEFAULT '';
ALTER TABLE reclamos ADD COLUMN IF NOT EXISTS area TEXT;

-- Backfill: los reclamos existentes heredan el área de su categoría (si tiene)
UPDATE reclamos r
SET area = c.area
FROM categorias c
WHERE r.categoria_id = c.id
  AND c.area <> ''
  AND r.area IS NULL;
