-- Reubica los reclamos del seed original (CABA) a la zona del nuevo centro del mapa
-- (-38.8805, -62.07503). Seguro de re-ejecutar: solo actualiza filas cuyo título coincide con el seed.

UPDATE reclamos SET lat = -38.8808000, lon = -62.0754300, direccion = 'Av. San Martín y Roque Sáenz Peña'
WHERE titulo = 'Farola apagada en intersección';

UPDATE reclamos SET lat = -38.8798000, lon = -62.0739300, direccion = 'Av. San Martín 800'
WHERE titulo = 'Parpadeo constante en alumbrado';

UPDATE reclamos SET lat = -38.8823000, lon = -62.0769300, direccion = 'Plaza Rocha'
WHERE titulo = 'Papelera desbordada';

UPDATE reclamos SET lat = -38.8793000, lon = -62.0729300, direccion = 'Av. Colón 450'
WHERE titulo = 'Residuos acumulados en vereda';

UPDATE reclamos SET lat = -38.8828000, lon = -62.0749300, direccion = 'Av. Caseros 1200'
WHERE titulo = 'Baldosa rota en vereda';

UPDATE reclamos SET lat = -38.8813000, lon = -62.0734300, direccion = 'Av. Rivadavia 300'
WHERE titulo = 'Bache profundo en calzada';

UPDATE reclamos SET lat = -38.8803000, lon = -62.0764300, direccion = 'Av. Antártida Argentina y Costanera'
WHERE titulo = 'Rama que invade vereda';

UPDATE reclamos SET lat = -38.8818000, lon = -62.0744300, direccion = 'Plaza Independencia'
WHERE titulo = 'Falta mantenimiento en cantero';

UPDATE reclamos SET lat = -38.8788000, lon = -62.0759300, direccion = 'Av. Belgrano y San Martín'
WHERE titulo = 'Señalética caída';

UPDATE reclamos SET lat = -38.8833000, lon = -62.0764300, direccion = 'Calle Sarmiento 200'
WHERE titulo = 'Obra sin señalización';

UPDATE reclamos SET lat = -38.8806000, lon = -62.0724300, direccion = 'Av. Mitre 600'
WHERE titulo = 'Lámpara con cable expuesto';

UPDATE reclamos SET lat = -38.8816000, lon = -62.0779300, direccion = 'Av. España 150'
WHERE titulo = 'Contenedor roto';

UPDATE reclamos SET lat = -38.8786000, lon = -62.0747300, direccion = 'Av. Alsina 900'
WHERE titulo = 'Drenaje obstruido';

UPDATE reclamos SET lat = -38.8820000, lon = -62.0731300, direccion = 'Parque Saavedra'
WHERE titulo = 'Poda necesaria en plaza';

UPDATE reclamos SET lat = -38.8800000, lon = -62.0774300, direccion = 'Costanera y Av. 12 de Octubre'
WHERE titulo = 'Poste con elemento suelto';
