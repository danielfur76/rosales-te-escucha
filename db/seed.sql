-- ROSALES TE ESCUCHA — seed inicial
-- 21 categorías (incluye Estacionamiento indebido con subtipo), localidades del distrito
-- y reclamos de ejemplo distribuidos por sector.

INSERT INTO localidades (nombre)
VALUES
  ('Punta Alta'),
  ('Pehuen Co'),
  ('Villa del Mar'),
  ('Villa Arias'),
  ('Bajo Hondo'),
  ('Calderón'),
  ('Puerto Belgrano'),
  ('Otra localidad')
ON CONFLICT (nombre) DO NOTHING;

INSERT INTO categorias (nombre, color, icono, subtipo_requerido)
VALUES
  ('Animales sueltos', '#dc2626', 'paw-print', FALSE),
  ('Vehículos abandonados', '#475569', 'car', FALSE),
  ('Baches y calles deterioradas', '#92400e', 'construction', FALSE),
  ('Semáforos y tránsito', '#ca8a04', 'traffic-cone', FALSE),
  ('Alumbrado público', '#f59e0b', 'lightbulb', FALSE),
  ('Agua potable', '#0ea5e9', 'droplets', FALSE),
  ('Cloacas', '#7c3aed', 'waves', FALSE),
  ('Desagües pluviales e inundaciones', '#0891b2', 'cloud-rain', FALSE),
  ('Residuos y limpieza urbana', '#16a34a', 'trash-2', FALSE),
  ('Arbolado público', '#059669', 'trees', FALSE),
  ('Bienestar animal', '#db2777', 'heart', FALSE),
  ('Accesibilidad', '#2563eb', 'accessibility', FALSE),
  ('Veredas y espacios peatonales', '#4338ca', 'footprints', FALSE),
  ('Terrenos baldíos', '#92400e', 'map-pin', FALSE),
  ('Ruidos molestos', '#9333ea', 'volume-x', FALSE),
  ('Plazas y espacios verdes', '#65a30d', 'trees', FALSE),
  ('Transporte público', '#0d9488', 'bus', FALSE),
  ('Riesgos en la vía pública', '#b91c1c', 'alert-triangle', FALSE),
  ('Playas y espacios costeros', '#0284c7', 'waves', FALSE),
  ('Estacionamiento indebido', '#ea580c', 'car-front', TRUE),
  ('Otros reclamos', '#64748b', 'alert-circle', FALSE)
ON CONFLICT (nombre) DO UPDATE
SET color = EXCLUDED.color,
    icono = EXCLUDED.icono,
    subtipo_requerido = EXCLUDED.subtipo_requerido;

WITH c AS (
  SELECT id, nombre FROM categorias
), l AS (
  SELECT id, nombre FROM localidades
), v AS (
  SELECT * FROM (VALUES
    -- Punta Alta / zona centro (coordenadas dispersas para simular ubicaciones realistas)
    ('Animales sueltos', 'Caballos sueltos en la calle', 'Hay una tropilla de caballos sueltos que circula por las cuadras y asusta a los vecinos.', 'recibido', 4, -38.8830000, -62.0790000, 'Calle 500 y 8', 'Punta Alta', 'Centro', NULL),
    ('Vehículos abandonados', 'Auto abandonado hace meses', 'Un vehículo lleva más de tres meses sin moverse frente a una vivienda.', 'en_evaluacion', 2, -38.8820000, -62.0770000, 'Av. de acceso Punta Alta 1200', 'Punta Alta', NULL, NULL),
    ('Baches y calles deterioradas', 'Bache profundo en intersección', 'El bache afecta el paso de vehículos y es difícil de esquivar.', 'en_proceso', 6, -38.8790000, -62.0740000, 'Esquina Av. Rivadavia y San Martín', 'Punta Alta', 'Centro', NULL),
    ('Semáforos y tránsito', 'Semáforo sin funcionar', 'El semáforo de la esquina está apagado y genera confusión en el tránsito.', 'derivado', 3, -38.8800000, -62.0750000, 'Av. San Martín y Belgrano', 'Punta Alta', 'Centro', NULL),
    ('Alumbrado público', 'Farola apagada en intersección', 'La luminaria no enciende desde hace varios días y la cuadra queda sin iluminación.', 'recibido', 1, -38.8840000, -62.0770000, 'Av. Mitre y Sarmiento', 'Punta Alta', NULL, NULL),
    ('Estacionamiento indebido', 'Auto sobre rampa para personas con discapacidad', 'Vehículo estacionado sobre la rampa de acceso peatonal en la esquina.', 'recibido', 5, -38.8815000, -62.0775000, 'Av. principal y calle lateral', 'Punta Alta', 'Centro', 'Vehículo sobre rampa para personas con discapacidad'),
    ('Estacionamiento indebido', 'Vehículo sobre vereda en ochava', 'Auto estacionado sobre la vereda en la ochava de una esquina comercial.', 'en_evaluacion', 2, -38.8795000, -62.0745000, 'Calle Belgrano y 12', 'Punta Alta', NULL, 'Vehículo estacionado sobre vereda'),
    -- Punta Alta (coordenadas dispersas para simular ubicaciones realistas)
    ('Desagües pluviales e inundaciones', 'Inundación en esquina', 'Cuando llueve se inunda la esquina y no drena el desagüe pluvial.', 'en_proceso', 8, -38.8780000, -62.0750000, 'Av. San Martín y Roque Sáenz Peña', 'Punta Alta', 'Centro', NULL),
    ('Residuos y limpieza urbana', 'Papelera desbordada', 'La papelera acumula bolsas y residuos fuera del contenedor.', 'resuelto', 2, -38.8825000, -62.0740000, 'Plaza Independencia', 'Punta Alta', 'Centro', NULL),
    ('Arbolado público', 'Rama que invade vereda', 'La rama baja obliga a peatones a salir a la calzada.', 'en_evaluacion', 3, -38.8805000, -62.0760000, 'Av. Colón 450', 'Punta Alta', NULL, NULL),
    ('Accesibilidad', 'Baldosa rota impide paso', 'Una baldosa suelta en la vereda dificulta el paso de personas con movilidad reducida.', 'recibido', 1, -38.8770000, -62.0735000, 'Av. San Martín 800', 'Punta Alta', NULL, NULL),
    ('Agua potable', 'Pérdida de agua en la calzada', 'Hay una pérdida constante de agua potable que forma charcos en la calle.', 'derivado', 4, -38.8835000, -62.0775000, 'Calle Sarmiento y Belgrano', 'Punta Alta', NULL, NULL),
    -- Pehuen Co (coordenadas reales: -38.9971, -61.5546)
    ('Playas y espacios costeros', 'Ducha de playa sin agua', 'La ducha de la playa está sin funcionamiento desde hace semanas.', 'en_proceso', 3, -38.9971000, -61.5546000, 'Pehuen Co, sector balneario', 'Pehuen Co', NULL, NULL),
    ('Animales sueltos', 'Perros sueltos en la playa', 'Hay perros sueltos en la playa fuera de horario permitido.', 'recibido', 1, -38.9980000, -61.5555000, 'Pehuen Co, balneario sur', 'Pehuen Co', NULL, NULL),
    -- Villa del Mar (coordenadas reales: -38.85244, -62.11655)
    ('Vehículos abandonados', 'Vehículo abandonado en la calle', 'Un vehículo lleva semanas abandonado en la vía pública.', 'en_evaluacion', 1, -38.8524400, -62.1165500, 'Av. principal de Villa del Mar', 'Villa del Mar', NULL, NULL),
    ('Ruidos molestos', 'Ruidos molestos nocturnos', 'Escandallos y música alta después de medianoche en zona residencial.', 'derivado', 2, -38.8519400, -62.1161500, 'Calle 10 y 25', 'Villa del Mar', NULL, NULL),
    -- Villa General Arias (coordenadas reales: -38.8069, -62.095)
    ('Terrenos baldíos', 'Terreno baldío con escombro', 'Terreno baldío con escombros y pasto alto que genera focos de alimañas.', 'recibido', 2, -38.8069000, -62.0950000, 'Calle lateral Villa Arias', 'Villa Arias', NULL, NULL),
    ('Transporte público', 'Parada de colectivo sin techo', 'La parada de colectivo está sin techo y los pasajeros se mojan con la lluvia.', 'recibido', 1, -38.8074000, -62.0955000, 'Av. de acceso Villa Arias', 'Villa Arias', NULL, NULL),
    -- Bajo Hondo (coordenadas reales: -38.7667, -61.9)
    ('Cloacas', 'Mal olor en desagüe', 'Desagüe de cloaca con mal olor permanente en la zona.', 'derivado', 3, -38.7667000, -61.9000000, 'Bajo Hondo, zona baja', 'Bajo Hondo', NULL, NULL),
    -- Calderón (coordenadas reales: -38.7231, -62.0603)
    ('Riesgos en la vía pública', 'Poste con elemento suelto', 'Una estructura metálica suelta en un poste podría representar riesgo.', 'no_corresponde', 0, -38.7231000, -62.0603000, 'Calderón, calle rural', 'Calderón', NULL, NULL),
    -- Otros
    ('Otros reclamos', 'Iluminación de plaza', 'La iluminación de la plaza no funciona durante la noche.', 'en_proceso', 2, -38.8785000, -62.0765000, 'Plaza del barrio', 'Punta Alta', NULL, NULL)
  ) AS x(cat, titulo, descripcion, estado, adhesiones_count, lat, lon, direccion, loc, barrio, subtipo)
)
INSERT INTO reclamos (categoria_id, titulo, descripcion, estado, prioridad, lat, lon, direccion, adhesiones_count, localidad_id, barrio, subtipo)
SELECT c.id, v.titulo, v.descripcion, v.estado::estado_reclamo,
       CASE WHEN v.adhesiones_count >= 7 THEN 4 WHEN v.adhesiones_count >= 3 THEN 3 WHEN v.adhesiones_count >= 1 THEN 2 ELSE 1 END,
       v.lat, v.lon, v.direccion, v.adhesiones_count, l.id, v.barrio, v.subtipo
FROM v
JOIN c ON c.nombre = v.cat
LEFT JOIN l ON l.nombre = v.loc;

-- Respuesta pública para el reclamo "No corresponde"
UPDATE reclamos
SET respuesta_publica = 'Se verificó que se trata de un elemento de dominio privado / fuera del ámbito de competencia municipal. Se sugiere canalizar el reclamo por la vía correspondiente.'
WHERE titulo = 'Poste con elemento suelto'
  AND estado = 'no_corresponde';

INSERT INTO historial_estados (reclamo_id, estado, nota)
SELECT r.id, r.estado, 'Estado inicial del seed'
FROM reclamos r
WHERE NOT EXISTS (
  SELECT 1 FROM historial_estados h WHERE h.reclamo_id = r.id AND h.nota = 'Estado inicial del seed'
);

INSERT INTO historial_estados (reclamo_id, estado, nota)
SELECT r.id, 'resuelto', 'Reclamo atendido durante el seed'
FROM reclamos r
WHERE r.estado = 'resuelto'
  AND NOT EXISTS (
    SELECT 1 FROM historial_estados h
    WHERE h.reclamo_id = r.id AND h.estado = 'resuelto' AND h.nota = 'Reclamo atendido durante el seed'
  );

INSERT INTO adhesiones (reclamo_id, session_id, nombre)
SELECT r.id, 'seed-' || r.codigo || '-' || g::TEXT, 'Vecino ' || g::TEXT
FROM reclamos r
CROSS JOIN LATERAL generate_series(1, r.adhesiones_count) AS g
WHERE r.adhesiones_count > 0
  AND NOT EXISTS (
    SELECT 1 FROM adhesiones a
    WHERE a.reclamo_id = r.id AND a.session_id = 'seed-' || r.codigo || '-' || g::TEXT
  );

INSERT INTO novedades (reclamo_id, texto, autor)
SELECT r.id, 'Se constató el reclamo en zona. Se deriva al área correspondiente.', 'coord-seed'
FROM reclamos r
WHERE r.estado IN ('derivado', 'en_proceso')
  AND r.titulo = 'Inundación en esquina'
  AND NOT EXISTS (
    SELECT 1 FROM novedades n WHERE n.reclamo_id = r.id
  );
