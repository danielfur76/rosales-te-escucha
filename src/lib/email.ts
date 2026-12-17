// Envío de emails al vecino via Resend (REST, sin dependencias).
// Si RESEND_API_KEY no está configurada, es un no-op silencioso.

const ESTADO_LABEL: Record<string, string> = {
  nuevo: "Nuevo",
  en_revision: "En revisión",
  en_proceso: "En proceso",
  resuelto: "Resuelto",
  no_corresponde: "No corresponde",
};

function escHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] || c
  );
}

export async function notificarEstado(params: {
  email: string | null;
  codigo: string;
  titulo: string;
  estado: string;
  respuesta_publica?: string | null;
}) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !params.email) return;

  const from = process.env.RESEND_FROM || "Rosales Te Escucha <onboarding@resend.dev>";
  const label = ESTADO_LABEL[params.estado] || params.estado;
  const seguimientoUrl = `${process.env.NEXT_PUBLIC_APP_URL || "https://rosales-te-escucha.vercel.app"}/seguimiento?codigo=${encodeURIComponent(params.codigo)}`;

  const respuestaHtml = params.respuesta_publica
    ? `<p style="background:#f1f5f9;padding:12px 16px;border-radius:8px">${escHtml(params.respuesta_publica)}</p>`
    : "";

  const encuestaHtml = params.estado === "resuelto"
    ? `
          <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:16px;margin-top:16px;text-align:center">
            <p style="margin:0 0 4px;font-weight:600">¿Cómo fue la atención?</p>
            <p style="margin:0 0 12px;color:#64748b;font-size:13px">Tu opinión ayuda a mejorar el servicio — son 10 segundos.</p>
            <a href="${seguimientoUrl}" style="display:inline-block;background:#1d4ed8;color:#fff;text-decoration:none;font-weight:600;padding:10px 24px;border-radius:8px">Calificanos con ★★★★★</a>
          </div>`
    : "";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: params.email,
        subject: `${params.codigo}: tu reclamo pasó a «${label}»`,
        html: `
          <div style="font-family:system-ui,sans-serif;max-width:520px">
            <h2 style="color:#1d4ed8;margin-bottom:4px">Rosales Te Escucha</h2>
            <p>Tu reclamo <strong>${escHtml(params.titulo)}</strong> (${escHtml(params.codigo)}) cambió de estado:</p>
            <p style="font-size:20px"><strong>${label}</strong></p>
            ${respuestaHtml}
            ${encuestaHtml}
            <p>Podés seguir el avance en: <a href="${seguimientoUrl}">${seguimientoUrl}</a></p>
            <p style="color:#64748b;font-size:12px">Guardá tu código ${params.codigo} — con él consultás los avances cuando quieras.</p>
          </div>`,
      }),
    });
    if (!res.ok) {
      console.error("Resend respondió", res.status, await res.text().catch(() => ""));
    }
  } catch (error) {
    console.error("No se pudo enviar el email de estado", error);
  }
}
