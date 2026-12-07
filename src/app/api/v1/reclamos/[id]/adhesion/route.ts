import { NextRequest, NextResponse } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { prioridadPorAdhesiones } from "@/lib/reclamos";
import type { Reclamo } from "@/types";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!UUID_RE.test(id)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const body = await request.json();
    const sessionId = typeof body?.session_id === "string" ? body.session_id.trim() : "";
    const nombre = typeof body?.nombre === "string" ? body.nombre.trim().slice(0, 80) : null;

    if (sessionId.length < 8 || sessionId.length > 120) {
      return NextResponse.json({ error: "session_id inválido" }, { status: 400 });
    }

    const resultado = await withTransaction(async (client) => {
      const actual = await client.query<{ adhesiones_count: number; estado: string }>(
        `SELECT adhesiones_count, estado FROM reclamos WHERE id = $1 FOR UPDATE`,
        [id]
      );
      if (!actual.rows.length) return { error: "not_found" as const };
      if (actual.rows[0].estado === "resuelto") return { error: "resuelto" as const };

      const insertada = await client.query(
        `INSERT INTO adhesiones (reclamo_id, session_id, nombre)
         VALUES ($1, $2, $3)
         ON CONFLICT (reclamo_id, session_id) DO NOTHING
         RETURNING id`,
        [id, sessionId, nombre]
      );

      if (!insertada.rows.length) {
        return { yaAdhirio: true as const };
      }

      const nuevoCount = actual.rows[0].adhesiones_count + 1;
      await client.query(
        `UPDATE reclamos
         SET adhesiones_count = $2, prioridad = $3
         WHERE id = $1`,
        [id, nuevoCount, prioridadPorAdhesiones(nuevoCount)]
      );

      return { yaAdhirio: false as const };
    });

    if ("error" in resultado) {
      if (resultado.error === "not_found") {
        return NextResponse.json({ error: "Reclamo no encontrado" }, { status: 404 });
      }
      return NextResponse.json({ error: "El reclamo ya está resuelto" }, { status: 409 });
    }

    const reclamos = await query<Reclamo>(
      `SELECT
        r.id, r.codigo, r.categoria_id, r.titulo, r.descripcion, r.estado, r.prioridad,
        r.lat::float8 AS lat, r.lon::float8 AS lon, r.direccion, r.foto_url,
        r.adhesiones_count, r.localidad_id, r.barrio, r.subtipo, r.respuesta_publica,
        r.created_at, r.updated_at,
        json_build_object('id', c.id, 'nombre', c.nombre, 'color', c.color, 'icono', c.icono, 'activa', c.activa, 'subtipo_requerido', c.subtipo_requerido) AS categoria,
        CASE WHEN l.id IS NULL THEN NULL ELSE json_build_object('id', l.id, 'nombre', l.nombre, 'activa', l.activa) END AS localidad
      FROM reclamos r
      JOIN categorias c ON c.id = r.categoria_id
      LEFT JOIN localidades l ON l.id = r.localidad_id
      WHERE r.id = $1`,
      [id]
    );

    return NextResponse.json({
      reclamo: reclamos[0],
      ya_adhirio: resultado.yaAdhirio,
      prioridad: reclamos[0]?.prioridad,
    });
  } catch (error) {
    console.error("POST /api/v1/reclamos/[id]/adhesion", error);
    return NextResponse.json({ error: "No se pudo registrar la adhesión" }, { status: 500 });
  }
}
