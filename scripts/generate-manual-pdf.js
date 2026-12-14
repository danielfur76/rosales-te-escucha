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
bullet("Banner de instalación para iPhone: detecta Safari en iOS sin app instalada y guía al vecino (Compartir → 'Agregar a pantalla de inicio'), ya que iOS no muestra el aviso automático de instalación.");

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
bullet("Categorías por localidad: una categoría puede marcarse como 'no aplica' en ciertas localidades (ej: Cloacas en Pehuen Co) — el formulario la muestra tachada e inhabilitada en esa zona y el servidor la rechaza si se fuerza.");
bullet("La categoría 'Estacionamiento indebido' pide el tipo de infracción (rampa, senda peatonal, ochava, frente a garaje, etc.) con el texto legal correspondiente.");
bullet("Descripción del problema como campo principal: con ejemplo guía y mínimo de caracteres para asegurar reclamos con información útil.");
bullet("Fotos: hasta 4 por reclamo con dos botones — 'Elegir archivo' o 'Sacar foto' con la cámara integrada. Se comprimen automáticamente a WebP antes de subir.");
bullet("Email opcional: el vecino puede dejar su correo para recibir un aviso automático cada vez que su reclamo cambia de estado (incluye el código y el link directo al seguimiento). Cuando el reclamo se resuelve, el aviso incluye una invitación destacada para calificar la atención con estrellas.");

h2("Duplicados y adhesiones");
bullet("Al publicar, la app detecta reclamos cercanos similares y ofrece adherirse al existente en vez de crear uno duplicado; al adherirse se abre directamente la ficha de ese reclamo.");
bullet("Botón 'Confirmar que sigue igual / Sumar adhesión': los vecinos refuerzan un reclamo existente; más adhesiones = mayor prioridad automática.");
bullet("Opción 'Crear de todos modos' cuando el problema es realmente distinto.");

h2("Seguimiento público");
bullet("Al publicar, un panel de éxito muestra el código único (REC-AAAA-NNNN) en grande con botón para copiarlo y acceso directo a la página de seguimiento.");
bullet("El vecino consulta el historial completo: recibido → en evaluación → derivado → en proceso → resuelto (o 'no corresponde' con la respuesta del municipio).");
bullet("Respuesta pública del municipio visible en la ficha del reclamo.");
bullet("Foto de resolución: cuando el municipio cierra el trabajo con evidencia fotográfica, el vecino la ve directamente en el seguimiento ('Así quedó resuelto').");
bullet("Encuesta de satisfacción: al resolverse el reclamo, el vecino califica la atención de 1 a 5 estrellas con comentario opcional — métrica de calidad de respuesta.");

h2("Transparencia pública");
bullet("Página abierta /transparencia (sin login): totales históricos, recibidos y resueltos del mes, tiempo promedio de resolución, satisfacción vecina, categorías más reclamadas y reclamos por localidad. Rendición de cuentas permanente para cualquier vecino.");

h2("Protección anti-spam");
bullet("Máximo 5 reclamos por hora por dispositivo.");
bullet("Campo honeypot invisible que detecta bots automáticos.");
bullet("Todo ello invisible para el vecino — no hay captchas molestos.");

// ===== PARA EL MUNICIPIO =====
h1("3. Para el municipio (panel administrativo)");
p("Acceso en rosales-te-escucha.vercel.app/admin con página de login propia: cada operador ingresa con su usuario y contraseña individual, y existe una clave maestra del municipio como respaldo. Sesión de 7 días, botón para cerrar sesión.", { color: GRAY });

h2("Gestión de reclamos");
bullet("Tabla completa con filtros: categoría, estado, localidad, búsqueda de texto, 'solo reiterados' y 'solo vencidos'.");
bullet("Cambio de estado de cada reclamo con respuesta pública opcional para el vecino. Al resolver se puede adjuntar una foto de resolución que queda visible en el seguimiento público.");
bullet("Panel de detalle lateral con toda la información: fotos ampliadas, historial de estados, adhesiones, email del vecino si lo dejó, novedades internas y auditoría.");
bullet("Novedades internas: comentarios de gestión que solo ve el equipo municipal (fechas, avances, observaciones).");
bullet("SLA automático: los reclamos abiertos que superan 7 días sin resolver se marcan con badge rojo 'vencido' en la tabla, tienen filtro propio y contador en las estadísticas.");

h2("Operadores por área, asignación y auditoría");
bullet("Login individual por operador: cada persona del municipio tiene su usuario y contraseña (creados desde el módulo Catálogos). Al ingresar, el encabezado muestra quién está operando con su nombre y área.");
bullet("Auditoría a prueba de trampas: el operador de cada acción se toma de la sesión firmada del servidor — no puede falsificarse desde el navegador.");
bullet("Tab 'Auditoría' en el panel: feed cronológico global de todas las acciones (quién hizo qué, cuándo y sobre qué reclamo), con filtro por operador y acceso directo al detalle de cada reclamo. También hay auditoría por reclamo al final de cada detalle.");
bullet("Asignación de reclamos: cada reclamo puede asignarse a un operador/área desde su detalle; la lista muestra a quién está asignado cada uno.");
bullet("Alta, edición, contraseña y activación/desactivación de operadores desde Catálogos — un operador desactivado no puede volver a ingresar.");

h2("Fusión de duplicados");
bullet("Cuando dos reclamos reportan el mismo problema, se unen en uno principal: se traspasan adhesiones, fotos y novedades, y el duplicado queda cerrado con una referencia pública al código correcto para que su autor siga el avance.");

h2("Módulo Catálogos");
bullet("Gestión de categorías: crear nuevas con nombre y color, editarlas, marcar si piden subtipo, definir en qué localidades no aplican, y activarlas o desactivarlas. Al desactivar, la categoría desaparece del formulario público sin perder sus reclamos históricos.");
bullet("Gestión de localidades: crear, renombrar, activar o desactivar.");
bullet("Gestión de operadores: crear personas con su área y contraseña de login, editarlas y activarlas/desactivarlas.");
bullet("Cada elemento muestra cuántos reclamos lo usan, para decidir con contexto.");

h2("Mapa administrativo");
bullet("Markers coloreados por estado del reclamo (recibido, en evaluación, derivado, en proceso, resuelto, no corresponde).");
bullet("Mapa de calor filtrable por categoría: visualización de zonas donde se concentran los problemas (basura vs. baches vs. luminarias) — la herramienta clave para detectar áreas críticas y planificar cuadrillas. Los reclamos con más adhesiones pesan más en el mapa.");

h2("Estadísticas en tiempo real");
bullet("Reclamos por estado, totales resueltos y abiertos, reclamos vencidos (SLA), suma de adhesiones vecinales.");
bullet("Tiempo promedio y mediana de resolución en días — métrica de gestión.");
bullet("Satisfacción vecina: promedio de estrellas y cantidad de valoraciones de la encuesta.");
bullet("Reclamos por localidad y categoría más reportada.");
bullet("Reiterados: reclamos que concentran adhesiones de varios vecinos.");

h2("Reportes y documentación");
bullet("Reporte mensual imprimible (/admin/reporte): recibidos, resueltos, tiempo promedio, por categoría y por localidad del mes elegido — listo para imprimir o guardar como PDF desde el navegador, ideal para rendición de cuentas.");
bullet("Orden de trabajo imprimible: cada reclamo genera una orden para cuadrillas con código, categoría, dirección, descripción, fotos, localidad y adhesiones.");
bullet("Exportación a CSV (Excel) de reclamos filtrados, con rango de fechas opcional (desde/hasta).");
bullet("Exportación a GeoJSON para llevar a sistemas GIS o QGIS.");

h2("Cartelera TV");
bullet("Modo cartelera (/cartelera): pantalla oscura de grandes números que rota automáticamente cada 8 segundos — totales históricos, movimiento del mes, temas más reclamados, reclamos por zona y últimos reclamos con su estado. Pensada para una TV en el hall del municipio; se actualiza sola cada 60 segundos.");

// ===== CICLO DE VIDA =====
h1("4. Ciclo de vida de un reclamo");
p("1. El vecino elige cómo ubicar el problema: mapa, dirección buscada o GPS → se autodetecta localidad, dirección y barrio.");
p("2. Elige la categoría y describe el problema; la app arma el título sola → verifica duplicados cercanos.");
p("3. Se publica con código REC-AAAA-NNNN → panel de éxito con el código listo para copiar y seguir.");
p("4. Otros vecinos pueden adherirse → la prioridad sube automáticamente.");
p("5. El municipio asigna el reclamo a un operador/área y avanza el estado (evaluación → derivado → en proceso) con novedades internas; cada acción queda en la auditoría con el nombre del operador que la hizo.");
p("6. Si el vecino dejó su email, le llega un aviso automático en cada cambio de estado.");
p("7. Al resolverse puede adjuntarse foto del trabajo terminado — o queda 'no corresponde' con explicación pública.");
p("8. El email de resolución invita a calificar: el vecino entra al seguimiento (por el link del mail o con su código), ve la foto de resolución y puntúa la atención de 1 a 5 estrellas con comentario opcional.");

// ===== TECNOLOGÍA =====
h1("5. Aspectos técnicos");
bullet("Aplicación web progresiva (PWA): funciona en cualquier dispositivo e instalable en Android y iPhone (ícono propio en pantalla de inicio, apertura en pantalla completa).");
bullet("Página 'Sin conexión' propia: si no hay internet, se muestra una pantalla institucional en vez del error del navegador; la app nunca queda rota tras una actualización.");
bullet("Compatible con modo oscuro del dispositivo: todos los campos de texto se ven correctamente en ambos modos.");
bullet("Diseño con la identidad visual del Municipio de Coronel Rosales (azul institucional #3692BD, magenta #FF1379).");
bullet("Base de datos PostgreSQL + PostGIS (búsquedas geográficas nativas: por zona visible, por proximidad).");
bullet("Geocodificación con OpenStreetMap/Nominatim restringida al distrito.");
bullet("Mapa optimizado: el listado de reclamos viaja liviano (sin descripciones ni fotos) — las fotos solo se descargan al abrir cada ficha, cuidando el consumo de datos del vecino.");
bullet("Emails transaccionales con Resend (plan gratuito, hasta 100/día): avisos de cambio de estado al vecino. Configurable por variables de entorno — sin configurar, el resto de la app funciona igual.");
bullet("Autenticación con sesiones firmadas (HMAC-SHA256): cada operador tiene su propia cookie de sesión con su identidad; las contraseñas se guardan con hash scrypt, nunca en texto plano.");
bullet("Tolerante a la versión de la base: si una migración aún no se aplicó, cada módulo nuevo se desactiva solo sin romper el resto del sistema.");
bullet("Sin costo de infraestructura: hosting Vercel + base Neon en planes gratuitos.");

// ===== PRÓXIMAS MEJORAS =====
h1("6. Mejoras propuestas (próximas etapas)");

h2("Gestión interna del municipio");
bullet("Reclamos filtrados por área: que cada operador vea por defecto solo los reclamos de su área al entrar (hoy los ve todos, con asignación opcional).");
bullet("Vista de tabla ordenable y acciones masivas: cambiar estado o asignar área a varios reclamos de una vez.");
bullet("Notificación interna al responsable cuando entra un reclamo nuevo en su área o supera cierta cantidad de adhesiones.");
bullet("SLA configurable por categoría: días de vencimiento distintos según el tipo de problema (hoy son 7 días para todos).");

h2("Operación y reportes");
bullet("Almacenamiento de fotos en Supabase Storage: con 3 variables de entorno las fotos dejan de ocupar espacio en la base de datos (el código ya está listo — solo falta configurar la cuenta gratuita).");
bullet("Emails con dominio municipal propio: verificando el dominio en Resend los avisos salen desde avisos@rosales.gob.ar en vez del remitente genérico.");
bullet("Adjuntar varias fotos de resolución y notas públicas de avance parcial (hoy solo hay respuesta al cerrar).");

h2("Visibilidad y difusión");
bullet("Polígonos exactos de barrios: si el municipio provee el GeoJSON oficial, la detección de barrio por punto sería exacta (hoy es aproximada por localidad).");
bullet("App instalable destacada en la cartelera con QR para que el vecino se la lleve desde la pantalla del municipio.");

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
