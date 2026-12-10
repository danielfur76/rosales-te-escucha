/* eslint-disable @typescript-eslint/no-require-imports */
/* Genera ROSALES_TE_ESCUCHA_FUNCIONALIDADES.pdf. Requiere: npm i -D pdfkit */
const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");

const OUT = path.join(__dirname, "..", "ROSALES_TE_ESCUCHA_FUNCIONALIDADES.pdf");
const doc = new PDFDocument({ size: "A4", margins: { top: 56, bottom: 64, left: 56, right: 56 }, bufferPages: true });
const stream = fs.createWriteStream(OUT);
doc.pipe(stream);

const M = doc.page.margins.left;
const W = doc.page.width - doc.page.margins.left - doc.page.margins.right;
const AZUL = "#3692BD";
const MAGENTA = "#FF1379";
const DARK = "#263238";
const GRAY = "#5a6b75";
const LIGHT = "#eef5fa";

function ensure(space = 40) {
  if (doc.y + space > doc.page.height - doc.page.margins.bottom) doc.addPage();
}

function p(text, opts = {}) {
  ensure(24);
  doc.font("Helvetica").fontSize(opts.size || 10).fillColor(opts.color || DARK).text(text, M, undefined, {
    width: W,
    lineGap: 2,
    ...opts,
  });
  doc.moveDown(opts.after || 0.45);
}

function bullet(text, bold) {
  ensure(18);
  const y = doc.y;
  doc.font("Helvetica").fontSize(10).fillColor(MAGENTA).text("•", M, y);
  doc.fillColor(DARK).text(text, M + 14, y, { width: W - 14, lineGap: 1 });
  doc.moveDown(0.2);
}

function h1(text) {
  ensure(50);
  doc.moveDown(0.6);
  doc.font("Helvetica-Bold").fontSize(16).fillColor(AZUL).text(text, M, undefined, { width: W });
  doc.moveDown(0.15);
  doc.moveTo(M, doc.y).lineTo(M + W, doc.y).lineWidth(1).strokeColor(AZUL).stroke();
  doc.moveDown(0.4);
  doc.fillColor(DARK);
}

function h2(text) {
  ensure(34);
  doc.moveDown(0.45);
  doc.font("Helvetica-Bold").fontSize(12).fillColor(DARK).text(text, M, undefined, { width: W });
  doc.moveDown(0.15);
}

// ===== PORTADA =====
doc.rect(0, 0, doc.page.width, 200).fill(AZUL);
doc.font("Helvetica-Bold").fontSize(30).fillColor("#ffffff").text("ROSALES TE ESCUCHA", M, 70, { width: W, align: "center" });
doc.font("Helvetica").fontSize(13).fillColor("#ffffff").text("Participación ciudadana geolocalizada", M, 110, { width: W, align: "center" });
doc.font("Helvetica").fontSize(11).fillColor("#dff0f8").text("Municipio de Coronel Rosales", M, 135, { width: W, align: "center" });

doc.moveDown(5);
doc.font("Helvetica-Bold").fontSize(16).fillColor(DARK).text("Funcionalidades de la aplicación", M, undefined, { width: W, align: "center" });
doc.moveDown(0.5);
doc.font("Helvetica").fontSize(10).fillColor(GRAY).text("Documento descriptivo de todas las capacidades del sistema", { width: W, align: "center" });
doc.font("Helvetica").fontSize(10).fillColor(GRAY).text(`rosales-te-escucha.vercel.app · ${new Date().toLocaleDateString("es-AR", { dateStyle: "long" })}`, { width: W, align: "center" });

// ===== QUÉ ES =====
h1("1. ¿Qué es Rosales Te Escucha?");
p("Es una aplicación web (PWA) que permite a los vecinos del distrito de Coronel Rosales reportar problemas urbanos directamente sobre un mapa: baches, luminarias rotas, basura, animales sueltos, estacionamiento indebido, entre otros. Cada reclamo queda geolocalizado con fotos, recibe un código de seguimiento público, y el municipio gestiona su resolución desde un panel administrativo.");
p("La app funciona desde cualquier navegador — sin necesidad de instalar nada — y también puede instalarse como aplicación en el celular o la computadora (PWA). No requiere registro ni cuenta de usuario para reclamar.");

// ===== PARA EL VECINO =====
h1("2. Para el vecino (parte pública)");

h2("Mapa de reclamos");
bullet("Mapa interactivo (OpenStreetMap) con todos los reclamos del distrito visibles como puntos de colores según categoría.");
bullet("Agrupación automática (clusters) cuando hay muchos reclamos juntos; el número muestra la cantidad.");
bullet("Filtros por categoría, estado del reclamo y localidad — al elegir una localidad el mapa vuela automáticamente a esa zona.");
bullet("Al tocar un reclamo se abre su ficha completa: categoría, estado, prioridad, descripción, localidad, barrio, dirección, fotos y adhesiones.");

h2("Crear un reclamo");
bullet("Se marca el punto sobre el mapa con un toque/clic, y el pin puede arrastrarse para ajustar la posición.");
bullet("Botón 'Usar mi GPS': toma la ubicación del dispositivo directamente.");
bullet("Buscador de calles y lugares: escribe una dirección y salta al punto — solo sugiere resultados dentro del distrito.");
bullet("Validación de distrito: no se pueden crear reclamos fuera del Municipio de Coronel Rosales.");

h2("Autocompletado inteligente");
bullet("Localidad: se detecta automáticamente según el punto marcado (Punta Alta, Pehuen Co, Villa del Mar, Villa Arias, Bajo Hondo, Calderón, Puerto Belgrano). El vecino puede corregirla si es necesario.");
bullet("Dirección y barrio: se completan solos mediante geocodificación inversa a partir de la coordenada. Siempre editables por el vecino.");

h2("Categorías y fotos");
bullet("20 categorías de problemas urbanos con íconos de color: alumbrado, baches, cloacas, agua potable, arbolado, basura, animales sueltos, accesibilidad, desagües, seguridad, entre otras.");
bullet("La categoría 'Estacionamiento indebido' pide el tipo de infracción (rampa, senda peatonal, ochava, frente a garaje, etc.) con el texto legal correspondiente.");
bullet("Fotos: hasta 4 por reclamo. Cámara integrada para capturar en el momento o adjuntar archivos. Se comprimen automáticamente a WebP antes de subir.");

h2("Duplicados y adhesiones");
bullet("Al publicar, la app detecta reclamos cercanos similares y ofrece adherirse al existente en vez de crear uno duplicado.");
bullet("Botón 'Confirmar que sigue igual / Sumar adhesión': los vecinos refuerzan un reclamo existente; más adhesiones = mayor prioridad automática.");

h2("Seguimiento público");
bullet("Cada reclamo genera un código único (REC-AAAA-NNNN) para consultar su estado en la página de seguimiento.");
bullet("El vecino ve el historial completo: recibido → en evaluación → derivado → en proceso → resuelto (o 'no corresponde' con la respuesta del municipio).");
bullet("Respuesta pública del municipio visible en la ficha del reclamo.");

h2("Protección anti-spam");
bullet("Máximo 5 reclamos por hora por dispositivo.");
bullet("Campo honeypot invisible que detecta bots automáticos.");
bullet("Todo ello invisible para el vecino — no hay captchas molestos.");

// ===== PARA EL MUNICIPIO =====
h1("3. Para el municipio (panel administrativo)");
p("Acceso protegido con contraseña en rosales-te-escucha.vercel.app/admin", { color: GRAY });

h2("Gestión de reclamos");
bullet("Tabla completa con filtros: categoría, estado, localidad y búsqueda de texto.");
bullet("Cambio de estado de cada reclamo con respuesta pública opcional para el vecino.");
bullet("Panel de detalle lateral con toda la información: fotos ampliadas, historial de estados y adhesiones.");
bullet("Novedades internas: comentarios de gestión que solo ve el equipo municipal (fechas, avances, observaciones).");

h2("Mapa administrativo");
bullet("Markers coloreados por estado del reclamo (recibido, en evaluación, derivado, en proceso, resuelto, no corresponde).");
bullet("Mapa de calor: visualización de zonas donde se concentran los problemas — la herramienta clave para detectar áreas críticas y planificar cuadrillas. Los reclamos con más adhesiones pesan más en el mapa.");

h2("Estadísticas en tiempo real");
bullet("Reclamos por estado, totales resueltos y abiertos, suma de adhesiones vecinales.");
bullet("Tiempo promedio y mediana de resolución en días — métrica de gestión.");
bullet("Reclamos por localidad y categoría más reportada.");
bullet("Reiterados: reclamos que concentran adhesiones de varios vecinos.");

h2("Exportación");
bullet("Exportación a CSV (Excel) de reclamos filtrados.");
bullet("Exportación a GeoJSON para llevar a sistemas GIS o QGIS.");

// ===== CICLO DE VIDA =====
h1("4. Ciclo de vida de un reclamo");
p("1. El vecino marca el punto en el mapa → se autodetecta localidad, dirección y barrio.");
p("2. Completa categoría, título, descripción y fotos → la app verifica duplicados cercanos.");
p("3. Se publica con código REC-AAAA-NNNN → estado 'recibido'.");
p("4. Otros vecinos pueden adherirse → la prioridad sube automáticamente.");
p("5. El municipio avanza el estado (evaluación → derivado → en proceso) con novedades internas.");
p("6. Al resolverse, queda 'resuelto' — o 'no corresponde' con explicación pública.");
p("7. El vecino consulta el seguimiento con el código o ve el estado en el mapa.");

// ===== TECNOLOGÍA =====
h1("5. Aspectos técnicos");
bullet("Aplicación web progresiva (PWA): funciona en cualquier dispositivo, instalable, con página de sin-conexión.");
bullet("Diseño con la identidad visual del Municipio de Coronel Rosales (azul institucional #3692BD, magenta #FF1379).");
bullet("Base de datos PostgreSQL + PostGIS (búsquedas geográficas nativas: por zona visible, por proximidad).");
bullet("Geocodificación con OpenStreetMap/Nominatim restringida al distrito.");
bullet("Sin costo de infraestructura: hosting Vercel + base Neon en planes gratuitos.");

// ===== PRÓXIMAS MEJORAS =====
h1("6. Mejoras propuestas (próximas etapas)");
bullet("Usuarios por área municipal: cada área (Obras Públicas, Saneamiento, Tránsito, Espacios Verdes) gestiona solo sus categorías, con auditoría de cambios.");
bullet("Notificación por email al vecino cuando su reclamo avanza + foto del trabajo terminado.");
bullet("Alertas de reclamos vencidos (SLA): marcados automáticamente cuando superan X días sin avance.");
bullet("Fusión de duplicados: unir reclamos del mismo problema en uno principal con adhesiones sumadas.");
bullet("Reporte mensual exportable: recibidos, resueltos, tiempo promedio — listo para rendición de cuentas.");
bullet("Orden de trabajo imprimible (PDF) para cuadrillas con foto, dirección y descripción.");
bullet("Dashboard público de transparencia: estadísticas del mes visibles para todos.");
bullet("Modo cartelera: dashboard rotativo para pantallas del municipio.");

// footer en cada página
const pages = doc.bufferedPageRange();
for (let i = pages.start; i < pages.start + pages.count; i++) {
  doc.switchToPage(i);
  doc.font("Helvetica").fontSize(8).fillColor(GRAY).text(
    "Rosales Te Escucha · Municipio de Coronel Rosales · rosales-te-escucha.vercel.app",
    M, doc.page.height - 40, { width: W, align: "center" }
  );
}

doc.end();
stream.on("finish", () => console.log(`PDF generado: ${OUT}`));
