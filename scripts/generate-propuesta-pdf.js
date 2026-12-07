/* eslint-disable @typescript-eslint/no-require-imports */
/* Genera PROPUESTA_DENUNCIAR.pdf. Requiere: npm i -D pdfkit */
const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");

const OUT = path.join(__dirname, "..", "PROPUESTA_DENUNCIAR.pdf");
const doc = new PDFDocument({ size: "A4", margins: { top: 56, bottom: 64, left: 56, right: 56 }, bufferPages: true });
const stream = fs.createWriteStream(OUT);
doc.pipe(stream);

const M = doc.page.margins.left;
const W = doc.page.width - doc.page.margins.left - doc.page.margins.right;
const TEAL = "#0f766e";
const DARK = "#1f2937";
const GRAY = "#4b5563";
const LIGHT = "#f1f5f9";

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
  doc.font("Helvetica").fontSize(10).fillColor(TEAL).text("•", M, y);
  doc.fillColor(DARK).text(text, M + 14, y, { width: W - 14, lineGap: 1 });
}

function h1(text) {
  ensure(50);
  doc.moveDown(0.6);
  doc.font("Helvetica-Bold").fontSize(16).fillColor(TEAL).text(text, M, undefined, { width: W });
  doc.moveDown(0.15);
  doc.moveTo(M, doc.y).lineTo(M + W, doc.y).lineWidth(1).strokeColor(TEAL).stroke();
  doc.moveDown(0.4);
  doc.fillColor(DARK);
}

function h2(text) {
  ensure(34);
  doc.moveDown(0.45);
  doc.font("Helvetica-Bold").fontSize(12).fillColor(DARK).text(text, M, undefined, { width: W });
  doc.moveDown(0.15);
}

function image(name, caption, maxH = 330) {
  const imgPath = path.join(__dirname, "..", "docs", "img", name);
  if (!fs.existsSync(imgPath)) {
    console.warn(`Imagen no encontrada, se omite: ${imgPath}`);
    return;
  }
  ensure(maxH + 60);
  const img = doc.openImage(imgPath);
  const ratio = img.width / img.height;
  let h = maxH;
  let w = h * ratio;
  if (w > W) {
    w = W;
    h = w / ratio;
  }
  const x = M + (W - w) / 2;
  doc.image(imgPath, x, doc.y, { width: w });
  doc.y += h + 6;
  doc.font("Helvetica").fontSize(8).fillColor(GRAY).text(caption, M, doc.y, { width: W, align: "center" });
  doc.y += 18;
  doc.fillColor(DARK);
}

function table(headers, rows, widths) {
  const pad = 6;
  const headerH = 22;
  ensure(headerH + 30);
  let y = doc.y;
  let x = M;
  doc.rect(M, y, W, headerH).fill(LIGHT);
  doc.font("Helvetica-Bold").fontSize(9).fillColor(DARK);
  headers.forEach((h, i) => {
    doc.text(h, x + pad, y + 7, { width: widths[i] - pad * 2, height: headerH - 10 });
    x += widths[i];
  });
  y += headerH;
  rows.forEach((row, r) => {
    const heights = row.map((cell, i) =>
      doc.heightOfString(String(cell), { width: widths[i] - pad * 2, font: "Helvetica", size: 9 })
    );
    const rowH = Math.max(...heights) + pad * 2;
    ensure(rowH + 12);
    if (doc.y !== y) {
      y = doc.y;
      x = M;
      doc.rect(M, y, W, headerH).fill(LIGHT);
      doc.font("Helvetica-Bold").fontSize(9).fillColor(DARK);
      headers.forEach((h, i) => {
        doc.text(h, x + pad, y + 7, { width: widths[i] - pad * 2, height: headerH - 10 });
        x += widths[i];
      });
      y += headerH;
    }
    x = M;
    if (r % 2 === 1) doc.rect(M, y, W, rowH).fill("#f8fafc");
    doc.font("Helvetica").fontSize(9).fillColor(DARK);
    row.forEach((cell, i) => {
      doc.text(String(cell), x + pad, y + pad, { width: widths[i] - pad * 2, height: rowH - pad });
      x += widths[i];
    });
    y += rowH;
  });
  doc.y = y + 8;
  doc.fillColor(DARK);
}

/* Portada */
doc.rect(0, 0, doc.page.width, 210).fill(TEAL);
doc.fillColor("#ffffff");
doc.font("Helvetica-Bold").fontSize(34).text("DENUNCIAR", M, 70, { width: W, align: "center" });
doc.font("Helvetica").fontSize(15).text("Plataforma cívica de reclamos urbanos geolocalizados", M, 118, { width: W, align: "center" });
doc.font("Helvetica").fontSize(11).text("Propuesta de implementación para el Honorable Concejo Deliberante", M, 150, { width: W, align: "center" });
doc.font("Helvetica").fontSize(10).text("Documento de propuesta — MVP funcional — Diciembre 2026", M, 178, { width: W, align: "center" });
doc.font("Helvetica").fontSize(10).fillColor("#ccfbf1").text("Zona piloto propuesta: Punta Alta, partido de Coronel Rosales — Buenos Aires, Argentina", M, 198, { width: W, align: "center" });
doc.y = 250;
doc.fillColor(DARK);

h1("1. Resumen ejecutivo");
p("Denunciar es una aplicación web progresiva (PWA) que permite a los vecinos geolocalizar reclamos urbanos sobre un mapa interactivo real, adjuntar evidencia fotográfica comprimida, buscar duplicados automáticamente y adherirse a problemas ya reportados.");
p("Para el Concejo, el sistema funciona como un canal único y medible de demanda ciudadana: convierte reclamos dispersos en datos estructurados con ubicación precisa, categoría, estado, prioridad automática y trazabilidad completa de estados.");
p("La propuesta puede implementarse con costo de infraestructura USD 0 usando free tiers de Vercel, Neon/Supabase, OpenStreetMap/Photon y almacenamiento opcional en Supabase Storage.");
p("La plataforma ya está configurada con el centro geográfico en Punta Alta (partido de Coronel Rosales, Buenos Aires), lista para iniciar un piloto municipal en esa zona.");

h1("2. Problema que resuelve");
bullet("Hoy los reclamos llegan por múltiples canales informales (llamadas, redes sociales, ventanilla), sin ubicación exacta ni consolidación.");
bullet("No existe un padrón georreferenciado que permita ver concentraciones de demanda por barrio, calle o categoría.");
bullet("Los mismos problemas se reportan varias veces, duplicando gestiones y dificultando priorizar.");
bullet("La gestión carece de trazabilidad pública: el vecino no sabe si su reclamo fue verificado, en curso o resuelto.");

h1("3. Qué hace el sistema");
h2("3.1 Mapa interactivo");
bullet("Mapa Leaflet con tiles de OpenStreetMap y clustering de marcadores para visualizar reclamos por zona visible (bbox).");
bullet("Centro y zoom configurables por variables de entorno; la configuración actual apunta a Punta Alta, Coronel Rosales.");
bullet("Filtros por categoría y estado: pendiente, verificado, en curso y resuelto.");
h2("3.2 Carga de reclamos");
bullet("Selección de ubicación por clic en el mapa, arrastre de pin, búsqueda de calle (geocodificación Photon con caché local) o GPS del dispositivo.");
bullet("Formulario con título, descripción, categoría, dirección/referencia y foto opcional.");
bullet("Compresión obligatoria en navegador: imagen a WebP, máximo 1024 px, calidad inicial 0.75 y objetivo menor a 150 KB.");
h2("3.3 Anti-duplicados y adhesiones");
bullet("Antes de publicar, el sistema consulta PostGIS con ST_DWithin sobre geography a 40 metros para detectar reclamos abiertos de la misma categoría.");
bullet("Si existen casos cercanos, el vecino puede adherirse al reclamo existente en lugar de duplicarlo.");
bullet("El botón “Confirmar que sigue igual / Sumar adhesión” registra apoyo ciudadano por sesión.");
h2("3.4 Priorización automática");
bullet("0 adhesiones: prioridad baja. 1–2 adhesiones: media. 3–6: alta. 7 o más: crítica.");
bullet("La demanda ciudadana medida se convierte en criterio objetivo de priorización para el equipo municipal.");
h2("3.5 Panel operativo");
bullet("Área /admin protegida con contraseña básica por variable de entorno.");
bullet("Gestión de estados con registro en historial_estados para cada cambio.");
bullet("Búsqueda por código, título, descripción o dirección; filtros por estado y categoría.");
bullet("Exportación a CSV y GeoJSON para integrar con sistemas SIG/GIS municipales o planillas de gestión.");
h2("3.6 PWA");
bullet("Instalable en celulares, responsive, con manifest y service worker para shell offline básico.");

h2("3.7 Vistas de ejemplo");
image("captura-real-mapa.png", "Figura 1 — Mapa interactivo real con filtros, clustering de reclamos y reclamos de ejemplo en la zona piloto (Punta Alta, Coronel Rosales).", 340);
image("captura-real-admin.png", "Figura 2 — Panel operativo /admin real con resumen, filtros y gestión de estados de reclamos.", 340);

h1("4. Valor para el Concejo y el Municipio");
bullet("Canal único y trazable de reclamos urbanos con evidencia georreferenciada.");
bullet("Mapas de demanda real por zona para fundamentar presupuesto y obras.");
bullet("Priorización transparente basada en cantidad de adhesiones y estados.");
bullet("Geometrías exportables en GeoJSON para cruces con SIG municipal, catastro o planes de obra.");
bullet("Datos abiertos estructurados listos para reportería, comisiones y rendición de cuentas.");
bullet("Implementación con costo de infraestructura $0 en etapa MVP/piloto.");

h1("5. Arquitectura y costo $0");
table(
  ["Componente", "Servicio gratuito", "Uso en el sistema"],
  [
    ["Frontend + API", "Vercel Hobby + Next.js", "App web/PWA y Route Handlers; sin backend separado ni cold starts"],
    ["Base de datos", "Neon o Supabase (PostgreSQL + PostGIS)", "Reclamos, categorías, historial, adhesiones y caché de geocodificación"],
    ["Mapas", "OpenStreetMap tiles", "Visualización interactiva del territorio"],
    ["Geocodificación", "Photon/OSM con caché propia", "Búsqueda de calles con debounce de 600 ms y tabla geocoding_cache"],
    ["Imágenes", "Supabase Storage opcional o data URL comprimida", "Fotos WebP <150 KB; en desarrollo se guardan inline"],
    ["Administración", "Next.js middleware/proxy + ADMIN_PASSWORD", "Panel operativo sin costo ni servicio extra"],
  ],
  [170, 190, 222]
);
image("arquitectura.png", "Figura 3 — Arquitectura propuesta: todo el stack corre sobre free tiers (Vercel, Neon/Supabase, OSM/Photon).", 300);

h1("6. Modelo de datos (resumen)");
bullet("categorias: 5 categorías iniciales con color e ícono (alumbrado, residuos, veredas/infraestructura, arbolado, otros).");
bullet("reclamos: código REC-AAAA-XXXXX, categoría, título, descripción, estado, prioridad, lat/lon, geometría geography SRID 4326, foto, contador de adhesiones y timestamps.");
bullet("historial_estados: cada cambio de estado queda registrado con fecha y nota.");
bullet("adhesiones: apoyo ciudadano único por reclamo y sesión.");
bullet("geocoding_cache: resultados de Photon para reducir llamadas externas.");

h1("7. Plan de implementación propuesto");
h2("Fase 0 — Puesta en producción gratuita (semana 1)");
bullet("Desplegar en Vercel, provisionar Neon/Supabase, ejecutar migrations/001_init.sql y cargar seed de prueba.");
bullet("Configurar variables: DATABASE_URL, ADMIN_PASSWORD, centro/zoom del mapa y opcional Supabase Storage.");
h2("Fase 1 — Piloto en Punta Alta (semanas 2 a 4)");
bullet("Ajustar categorías, estados y nomenclatura de direcciones con el municipio de Coronel Rosales.");
bullet("Difundir QR/enlace en canales municipales y redes; medir adopción y calidad de datos.");
bullet("Capacitar equipo operativo en /admin y exportaciones CSV/GeoJSON.");
h2("Fase 2 — Integración municipal (mes 2)");
bullet("Exportar GeoJSON periódico para SIG municipal y cruce con planificación de obras.");
bullet("Definir proceso formal de tratamiento de reclamos y tiempos de respuesta.");
bullet("Evaluar almacenamiento de imágenes en Supabase Storage si el volumen de fotos lo justifica.");
h2("Fase 3 — Expansión y analítica (mes 3+)");
bullet("Dashboard de demanda por zona, categoría y tiempo de resolución.");
bullet("Notificaciones/comunicados de estado al vecino (correo, WhatsApp o integración municipal).");
bullet("Autenticación avanzada para funcionarios y moderación multirrol si el municipio lo requiere.");

h1("8. Indicadores de gestión (KPIs)");
table(
  ["KPI", "Definición", "Uso para el Concejo"],
  [
    ["Reclamos creados / mes", "Nuevos reportes geolocalizados", "Medir canalización de demanda"],
    ["Adhesiones promedio", "Apoyo ciudadano por reclamo", "Detectar problemas de mayor impacto"],
    ["Tiempo a primer estado", "Horas hasta verificado/en curso", "Medir respuesta operativa"],
    ["% resueltos", "Reclamos en estado resuelto", "Rendir avance y cierre"],
    ["Top categorías por zona", "Concentración de reclamos", "Fundamentar presupuesto y obras"],
    ["Duplicados evitados", "Adhesiones a casos cercanos <40 m", "Eficiencia del canal único"],
  ],
  [130, 230, 222]
);

h1("9. Riesgos y mitigaciones");
bullet("Moderación: el panel operativo permite verificar, escalar y resolver; los estados públicos son claros.");
bullet("Privacidad: no se exige registro ni datos personales; la adhesión usa un session_id local.");
bullet("Abuso/duplicados: la verificación PostGIS a 40 m y la unicidad por sesión reducen duplicación.");
bullet("Costo de tiles: OpenStreetMap está pensado para uso moderado; en producción intensiva conviene evaluar tile provider con free tier o convenios.");
bullet("Imágenes: compresión en navegador <150 KB; Storage opcional evita crecer la base de datos.");

h1("10. Requerimientos del Concejo / Municipio");
bullet("Aprobar piloto en Punta Alta (Coronel Rosales) y designar referente operativo.");
bullet("Definir categorías iniciales, estados formales y tiempos de respuesta esperados.");
bullet("Proveer credenciales de base de datos (Neon/Supabase) y dominio/subdominio para Vercel.");
bullet("Acordar uso de datos: publicación de mapa, exportaciones y protección de datos personales.");
bullet("Difundir el canal entre vecinos y concejales para lograr masa crítica del piloto.");

h1("11. Conclusión");
p("Denunciar permite al Concejo contar con una herramienta cívica moderna, transparente y de muy bajo costo para captar, priorizar y dar seguimiento a reclamos urbanos. El MVP ya está implementado con stack gratuito, base geoespacial real y panel operativo exportable, listo para un piloto municipal inmediato.");
p("Se recomienda aprobar una fase piloto acotada a uno o pocos barrios, medir KPIs durante 4 semanas y luego escalar a nivel distrital o municipal según resultados.", { after: 1 });

doc.moveDown(1);
doc.font("Helvetica-Bold").fontSize(11).fillColor(TEAL).text("Documento generado a partir del MVP funcional del proyecto Denunciar.", M, undefined, { width: W });

const range = doc.bufferedPageRange();
for (let i = range.start; i < range.start + range.count; i++) {
  doc.switchToPage(i);
  doc.font("Helvetica").fontSize(8).fillColor(GRAY).text(`Página ${i + 1} de ${range.count}`, M, doc.page.height - 40, { width: W, align: "center" });
}

doc.end();
stream.on("finish", () => console.log(`PDF generado: ${OUT}`));
