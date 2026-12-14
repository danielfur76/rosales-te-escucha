import { NextRequest, NextResponse } from "next/server";
import { columnasReclamos, query } from "@/lib/db";
import type { HistorialEstado, Reclamo } from "@/types";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!UUID_RE.test(id)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const cols = await columnasReclamos();

    const reclamos = await query<Reclamo>(
      `SELECT
        r.id,
        r.codigo,
        r.categoria_id,
        r.titulo,
        r.descripcion,
        r.estado,
        r.prioridad,
        r.lat::float8 AS lat,
        r.lon::float8 AS lon,
        r.direccion,
        r.foto_url,
        r.adhesiones_count,
        r.localidad_id,
        r.barrio,
        r.subtipo,
        r.respuesta_publica,
        ${cols.has("foto_resolucion_url") ? "r.foto_resolucion_url" : "NULL::text AS foto_resolucion_url"},
        r.created_at,
        r.updated_at,
        json_build_object(
          'id', c.id,
          'nombre', c.nombre,
          'color', c.color,
          'icono', c.icono,
          'activa', c.activa,
          'subtipo_requerido', c.subtipo_requerido
        ) AS categoria,
        CASE WHEN l.id IS NULL THEN NULL ELSE json_build_object('id', l.id, 'nombre', l.nombre, 'activa', l.activa) END AS localidad,
        COALESCE((
          SELECT json_agg(json_build_object(
            'id', f.id, 'url', f.url, 'orden', f.orden, 'created_at', f.created_at
          ) ORDER BY f.orden, f.id)
          FROM reclamo_fotos f WHERE f.reclamo_id = r.id
        ), '[]'::json) AS fotos
      FROM reclamos r
      JOIN categorias c ON c.id = r.categoria_id
      LEFT JOIN localidades l ON l.id = r.localidad_id
      WHERE r.id = $1`,
      [id]
    );

    if (!reclamos.length) {
      return NextResponse.json({ error: "Reclamo no encontrado" }, { status: 404 });
    }

    const historial = await query<HistorialEstado>(
      `SELECT id, reclamo_id, estado, nota, created_at
       FROM historial_estados
       WHERE reclamo_id = $1
       ORDER BY created_at DESC, id DESC`,
      [id]
    );

    return NextResponse.json({ reclamo: { ...reclamos[0], historial } });
  } catch (error) {
    console.error("GET /api/v1/reclamos/[id]", error);
    return NextResponse.json({ error: "No se pudo cargar el reclamo" }, { status: 500 });
  }
}
