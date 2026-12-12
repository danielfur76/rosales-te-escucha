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

function bullet(text) {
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
doc.font("Helvetica").fontSize(13).fillColor("#ffffff").text("Participación ciudadana", M, 110, { width: W, align: "center" });
doc.font("Helvetica").fontSize(11).fillColor("#dff0f8").text("Municipio de Coronel Rosales", M, 135, { width: W, align: "center" });

doc.moveDown(5);
doc.font("Helvetica-Bold").fontSize(16).fillColor(DARK).text("Funcionalidades de la aplicación", M, undefined, { width: W, align: "center" });
doc.moveDown(0.5);
doc.font("Helvetica").fontSize(10).fillColor(GRAY).text("Documento descriptivo de todas las capacidades del sistema", { width: W, align: "center" });
doc.font("Helvetica").fontSize(10).fillColor(GRAY).text(`rosales-te-escucha.vercel.app · ${new Date().toLocaleDateString("es-AR", { dateStyle: "long" })}`, { width: W, align: "center" });

// ===== QUÉ ES =====
h1("1. ¿Qué es Rosales Te Escucha?");
p("Es una aplicación web (PWA) que permite a los vecinos del distrito de Coronel Rosales reportar problemas urbanos directamente sobre un mapa: baches, luminarias rotas, basura, animales sueltos, estacionamiento indebido, entre otros. Cada reclamo queda geolocalizado con fotos, recibe un código de seguimiento público, y el municipio gestiona su resolución desde un panel administrativo.");
p("La app funciona desde cualquier navegador — sin necesidad de instalar nada — y también puede instalarse como aplicación en el celular o la computadora, tanto en Android como en iPhone. No requiere registro ni cuenta de usuario para reclamar.");

// ===== PARA EL VECINO =====
h1("2. Para el vecino (parte pública)");

h2("Bienvenida y ayuda");
bullet("Flyer de bienvenida al abrir la app: explica en 3 puntos qué se puede hacer (reclamar, adherirse, seguir) con botones para empezar a reclamar o explorar el mapa. Opción 'No mostrar de nuevo' que se guarda en el dispositivo.");
bullet("Botón '?' de ayuda permanente en el encabezado: tutorial en 7 pasos para hacer un reclamo.");
bullet("Botón 'Filtros': panel flotante para filtrar el mapa por categoría y estado, con indicador cuando hay filtros activos.");

h2("Mapa de reclamos");
bullet("Mapa interactivo (OpenStreetMap) con todos los reclamos del distrito visibles como puntos de colores según categoría.");
bullet("Agrupación automática (clusters) cuando hay muchos reclamos juntos; el número muestra la cantidad.");
bullet("Selector de localidad en el encabezado: al elegir una, el mapa vuela automáticamente a esa zona.");
bullet("Al tocar un reclamo se abre su ficha completa: categoría, estado, prioridad, descripción, localidad, barrio, dirección, fotos y adhesiones.");

h2("Formulario guiado por pasos");
bullet("Barra de progreso de 4 pasos (Ubicación → Categoría → Detalles → Publicar) que se completa sola: los pasos terminados se marcan con tilde verde, el actual queda resaltado.");
bullet("El formulario se desplaza automáticamente a la sección que falta completar, y cada sección muestra un círculo con el número de su paso.");
bullet("Ayuda contextual debajo de la barra: indica en lenguaje simple qué falta hacer en cada momento.");

h2("Ubicación del problema — 3 métodos");
bullet("En el mapa: un botón oculta el formulario, el vecino toca el punto directamente en el mapa y el formulario vuelve solo. El pin puede arrastrarse para ajustar.");
bullet("Dirección: buscador de calles y lugares que solo sugiere resultados dentro del distrito, con nombres cortos y legibles.");
bullet("Mi GPS: toma la ubicación del dispositivo directamente.");
bullet("Una vez marcado el punto, el sistema muestra la dirección detectada automáticamente.");
bullet("Validación de distrito: no se pueden crear reclamos fuera del Municipio de Coronel Rosales (controlado en pantalla y en el servidor).");

h2("Autocompletado inteligente");
bullet("Localidad: se detecta automáticamente según el punto marcado (Punta Alta, Pehuen Co, Villa del Mar, Villa Arias, Bajo Hondo, Calderón, Puerto Belgrano). El vecino puede corregirla si es necesario.");
bullet("Dirección y barrio: se completan solos mediante geocodificación inversa a partir de la coordenada.");
bullet("Título del reclamo: lo genera la aplicación automáticamente a partir de la categoría y la localidad (ej: 'Baches y calles deterioradas en Punta Alta').");

h2("Categorías, descripción y fotos");
bullet("Categorías de problemas urbanos configurables desde el panel de administración, con íconos de color: alumbrado, baches, cloacas, agua potable, arbolado, basura, animales sueltos, accesibilidad, desagües, estacionamiento indebido, entre otras.");
bullet("La categoría 'Estacionamiento indebido' pide el tipo de infracción (rampa, senda peatonal, ochava, frente a garaje, etc.) con el texto legal correspondiente.");
bullet("Descripción del problema como campo principal: con ejemplo guía y mínimo de caracteres para asegurar reclamos con información útil.");
bullet("Fotos: hasta 4 por reclamo con dos botones — 'Elegir archivo' o 'Sacar foto' con la cámara integrada. Se comprimen automáticamente a WebP antes de subir.");

h2("Duplicados y adhesiones");
bullet("Al publicar, la app detecta reclamos cercanos similares y ofrece adherirse al existente en vez de crear uno duplicado; al adherirse se abre directamente la ficha de ese reclamo.");
bullet("Botón 'Confirmar que sigue igual / Sumar adhesión': los vecinos refuerzan un reclamo existente; más adhesiones = mayor prioridad automática.");
bullet("Opción 'Crear de todos modos' cuando el problema es realmente distinto.");

h2("Seguimiento público");
bullet("Al publicar, un panel de éxito muestra el código único (REC-AAAA-NNNN) en grande con botón para copiarlo y acceso directo a la página de seguimiento.");
bullet("El vecino consulta el historial completo: recibido → en evaluación → derivado → en proceso → resuelto (o 'no corresponde' con la respuesta del municipio).");
bullet("Respuesta pública del municipio visible en la ficha del reclamo.");

h2("Protección anti-spam");
bullet("Máximo 5 reclamos por hora por dispositivo.");
bullet("Campo honeypot invisible que detecta bots automáticos.");
bullet("Todo ello invisible para el vecino — no hay captchas molestos.");

// ===== PARA EL MUNICIPIO =====
h1("3. Para el municipio (panel administrativo)");
p("Acceso en rosales-te-escucha.vercel.app/admin con página de login propia (contraseña configurable, sesión de 7 días, botón para cerrar sesión).", { color: GRAY });

h2("Gestión de reclamos");
bullet("Tabla completa con filtros: categoría, estado, localidad, búsqueda de texto y 'solo reiterados'.");
bullet("Cambio de estado de cada reclamo con respuesta pública opcional para el vecino.");
bullet("Panel de detalle lateral con toda la información: fotos ampliadas, historial de estados y adhesiones.");
bullet("Novedades internas: comentarios de gestión que solo ve el equipo municipal (fechas, avances, observaciones).");

h2("Módulo Catálogos");
bullet("Gestión de categorías: crear nuevas con nombre y color, editarlas, marcar si piden subtipo, y activarlas o desactivarlas. Al desactivar, la categoría desaparece del formulario público sin perder sus reclamos históricos.");
bullet("Gestión de localidades: crear, renombrar, activar o desactivar.");
bullet("Cada elemento muestra cuántos reclamos lo usan, para decidir con contexto.");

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
p("1. El vecino elige cómo ubicar el problema: mapa, dirección buscada o GPS → se autodetecta localidad, dirección y barrio.");
p("2. Elige la categoría y describe el problema; la app arma el título sola → verifica duplicados cercanos.");
p("3. Se publica con código REC-AAAA-NNNN → panel de éxito con el código listo para copiar y seguir.");
p("4. Otros vecinos pueden adherirse → la prioridad sube automáticamente.");
p("5. El municipio avanza el estado (evaluación → derivado → en proceso) con novedades internas.");
p("6. Al resolverse, queda 'resuelto' — o 'no corresponde' con explicación pública.");
p("7. El vecino consulta el seguimiento con el código o ve el estado en el mapa.");

// ===== TECNOLOGÍA =====
h1("5. Aspectos técnicos");
bullet("Aplicación web progresiva (PWA): funciona en cualquier dispositivo e instalable en Android y iPhone (ícono propio en pantalla de inicio, apertura en pantalla completa).");
bullet("Página 'Sin conexión' propia: si no hay internet, se muestra una pantalla institucional en vez del error del navegador; la app nunca queda rota tras una actualización.");
bullet("Compatible con modo oscuro del dispositivo: todos los campos de texto se ven correctamente en ambos modos.");
bullet("Diseño con la identidad visual del Municipio de Coronel Rosales (azul institucional #3692BD, magenta #FF1379).");
bullet("Base de datos PostgreSQL + PostGIS (búsquedas geográficas nativas: por zona visible, por proximidad).");
bullet("Geocodificación con OpenStreetMap/Nominatim restringida al distrito.");
bullet("Sin costo de infraestructura: hosting Vercel + base Neon en planes gratuitos.");

// ===== PRÓXIMAS MEJORAS =====
h1("6. Mejoras propuestas (próximas etapas)");

h2("Gestión interna del municipio");
bullet("Usuarios por área municipal: cada área (Obras Públicas, Saneamiento, Tránsito, Espacios Verdes) tendría su propio usuario y vería solo los reclamos de sus categorías.");
bullet("Asignación de reclamos: el coordinador asigna cada reclamo a un área o responsable, con auditoría de quién hizo cada cambio.");
bullet("Alertas de reclamos vencidos (SLA): marcados automáticamente cuando superan X días sin avance, con tablero de 'reclamos vencidos'.");
bullet("Vista de tabla ordenable y acciones masivas: cambiar estado o asignar área a varios reclamos de una vez.");
bullet("Notificación interna al responsable cuando entra un reclamo nuevo en su área o supera cierta cantidad de adhesiones.");

h2("Cerrar el ciclo con el vecino");
bullet("Notificación por email al vecino cuando su reclamo cambia de estado.");
bullet("Foto de resolución: la cuadrilla sube foto del trabajo terminado como evidencia pública.");
bullet("Encuesta de satisfacción: al resolverse, el vecino califica de 1 a 5 estrellas — métrica de calidad de respuesta.");
bullet("Fusión de duplicados: unir reclamos del mismo problema en uno principal con las adhesiones sumadas.");

h2("Reportes y operación diaria");
bullet("Reporte mensual exportable (PDF/Excel): recibidos, resueltos, tiempo promedio de respuesta — listo para rendición de cuentas.");
bullet("Mapa de calor por categoría: filtrar el calor por tipo de problema (basura vs. baches vs. luminarias).");
bullet("Orden de trabajo imprimible (PDF) para cuadrillas con foto, dirección y descripción del reclamo.");

h2("Visibilidad y difusión");
bullet("Dashboard público de transparencia: estadísticas del mes visibles para todos, sin login.");
bullet("Modo cartelera: dashboard rotativo para pantallas del municipio o el hall de entrada.");
bullet("Banner de instalación para iPhone: guía visible para agregar la app a la pantalla de inicio (iOS no muestra el aviso automático).");
bullet("Polígonos exactos de barrios: si el municipio provee el GeoJSON oficial, la detección de barrio por punto sería exacta.");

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
