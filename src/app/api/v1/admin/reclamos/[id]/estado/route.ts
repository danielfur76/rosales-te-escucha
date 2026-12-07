import { NextRequest, NextResponse } from "next/server";
import { withTransaction } from "@/lib/db";
import { esEstadoReclamo } from "@/lib/reclamos";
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

    if (!esEstadoReclamo(estado)) {
      return NextResponse.json({ error: "Estado inválido" }, { status: 400 });
    }
    if (estado === "no_corresponde" && !nota && !respuestaPublica) {
      return NextResponse.json(
        { error: "Para marcar 'No corresponde' debés incluir una explicación para el vecino" },
        { status: 400 }
      );
    }

    const reclamo = await withTransaction(async (client) => {
      const updated = await client.query<Reclamo>(
        `UPDATE reclamos
         SET estado = $2,
             respuesta_publica = CASE WHEN $2 = 'no_corresponde' THEN COALESCE($4, $3) ELSE respuesta_publica END
         WHERE id = $1
         RETURNING
           id, codigo, categoria_id, titulo, descripcion, estado, prioridad,
           lat::float8 AS lat, lon::float8 AS lon, direccion, foto_url,
           adhesiones_count, localidad_id, barrio, subtipo, respuesta_publica,
           created_at, updated_at`,
        [id, estado, nota || "Cambio de estado desde panel operativo", respuestaPublica]
      );

      if (!updated.rows.length) return null;

      await client.query(
        `INSERT INTO historial_estados (reclamo_id, estado, nota)
         VALUES ($1, $2, $3)`,
        [id, estado, nota || "Cambio de estado desde panel operativo"]
      );

      return updated.rows[0];
    });

    if (!reclamo) {
      return NextResponse.json({ error: "Reclamo no encontrado" }, { status: 404 });
    }

    return NextResponse.json({ reclamo });
  } catch (error) {
    console.error("PATCH /api/v1/admin/reclamos/[id]/estado", error);
    return NextResponse.json({ error: "No se pudo actualizar el estado" }, { status: 500 });
  }
}
