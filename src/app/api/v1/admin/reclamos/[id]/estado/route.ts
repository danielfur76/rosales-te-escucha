import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, operadorDesdeSesion, puedeOperarReclamo, sesionEfectiva } from "@/lib/adminAuth";
import { areaDeReclamo, columnasReclamos, withTransaction } from "@/lib/db";
import { esEstadoReclamo } from "@/lib/reclamos";
import { notificarEstado } from "@/lib/email";
import type { Reclamo } from "@/types";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!UUID_RE.test(id)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const body = await request.json();
    const estado = body?.estado;
    const nota = typeof body?.nota === "string" ? body.nota.trim().slice(0, 1000) : null;
    const respuestaPublica = typeof body?.respuesta_publica === "string"
      ? body.respuesta_publica.trim().slice(0, 1000) || null
      : null;
    const fotoResolucion = typeof body?.foto_resolucion_url === "string"
      ? body.foto_resolucion_url.trim().slice(0, 700000) || null
      : null;
    const fallback = typeof body?.operador === "string" ? body.operador.trim().slice(0, 80) : undefined;
    const operador = await operadorDesdeSesion(request.cookies.get(ADMIN_COOKIE)?.value, fallback);

    if (!esEstadoReclamo(estado)) {
      return NextResponse.json({ error: "Estado inválido" }, { status: 400 });
    }
    if (estado === "no_corresponde" && !nota && !respuestaPublica) {
      return NextResponse.json(
        { error: "Para marcar 'No corresponde' debés incluir una explicación para el vecino" },
        { status: 400 }
      );
    }

    const [cols, sesion, area] = await Promise.all([
      columnasReclamos(),
      sesionEfectiva(request.cookies.get(ADMIN_COOKIE)?.value),
      areaDeReclamo(id),
    ]);
    if (!puedeOperarReclamo(sesion, area)) {
      return NextResponse.json(
        { error: `Este reclamo corresponde al área ${area} — solo lectura para tu rol` },
        { status: 403 }
      );
    }
    const tieneFotoRes = cols.has("foto_resolucion_url");

    const reclamo = await withTransaction(async (client) => {
      const updated = await client.query<Reclamo>(
        `UPDATE reclamos
         SET estado = $2::estado_reclamo,
             respuesta_publica = CASE WHEN $2::text = 'no_corresponde' THEN COALESCE($4, $3) ELSE respuesta_publica END
             ${tieneFotoRes ? ", foto_resolucion_url = CASE WHEN $5::text IS NOT NULL THEN $5::text ELSE foto_resolucion_url END" : ""}
         WHERE id = $1
         RETURNING
           id, codigo, categoria_id, titulo, descripcion, estado, prioridad,
           lat::float8 AS lat, lon::float8 AS lon, direccion, foto_url,
           adhesiones_count, localidad_id, barrio, subtipo, respuesta_publica,
           ${cols.has("email") ? "email" : "NULL::text AS email"},
           ${tieneFotoRes ? "foto_resolucion_url" : "NULL::text AS foto_resolucion_url"},
           created_at, updated_at`,
        [id, estado, nota || "Cambio de estado desde panel operativo", respuestaPublica, fotoResolucion]
      );

      if (!updated.rows.length) return null;

      await client.query(
        `INSERT INTO historial_estados (reclamo_id, estado, nota)
         VALUES ($1, $2, $3)`,
        [id, estado, nota || "Cambio de estado desde panel operativo"]
      );

      await client.query(
        `INSERT INTO auditoria (reclamo_id, accion, detalle, operador) VALUES ($1, 'estado', $2, $3)`,
        [id, `Estado → ${estado}${nota ? ` (${nota})` : ""}`, operador]
      ).catch(() => {}); // la tabla puede no existir aún en bases sin migrar

      return updated.rows[0];
    });

    if (!reclamo) {
      return NextResponse.json({ error: "Reclamo no encontrado" }, { status: 404 });
    }

    // Aviso al vecino (fire-and-forget: no bloquea la respuesta ni falla la operación)
    void notificarEstado({
      email: reclamo.email || null,
      codigo: reclamo.codigo,
      titulo: reclamo.titulo,
      estado,
      respuesta_publica: estado === "no_corresponde" ? (respuestaPublica || nota) : reclamo.respuesta_publica,
    });

    return NextResponse.json({ reclamo });
  } catch (error) {
    console.error("PATCH /api/v1/admin/reclamos/[id]/estado", error);
    return NextResponse.json({ error: "No se pudo actualizar el estado" }, { status: 500 });
  }
}
