import { NextRequest, NextResponse } from "next/server";
import { columnasReclamos, existeTablaUsuarios, query } from "@/lib/db";
import { esEstadoReclamo } from "@/lib/reclamos";
import type { Reclamo } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();
    const estado = searchParams.get("estado");
    const categoria = searchParams.get("categoria");
    const localidad = searchParams.get("localidad");
    const reiterados = searchParams.get("reiterados") === "1";

    if (estado && !esEstadoReclamo(estado)) {
      return NextResponse.json({ error: "Estado inválido" }, { status: 400 });
    }

    const categoriaId = categoria ? Number(categoria) : null;
    if (categoria && (!Number.isInteger(categoriaId) || categoriaId! <= 0)) {
      return NextResponse.json({ error: "Categoría inválida" }, { status: 400 });
    }

    const localidadId = localidad ? Number(localidad) : null;
    if (localidad && (!Number.isInteger(localidadId) || localidadId! <= 0)) {
      return NextResponse.json({ error: "Localidad inválida" }, { status: 400 });
    }

    const area = (searchParams.get("area") || "").trim().slice(0, 80) || null;

    const [cols, tieneUsuarios] = await Promise.all([columnasReclamos(), existeTablaUsuarios()]);
    const colsNuevas = [
      cols.has("email") ? "r.email" : "NULL::text AS email",
      cols.has("foto_resolucion_url") ? "r.foto_resolucion_url" : "NULL::text AS foto_resolucion_url",
      cols.has("asignado_a") ? "r.asignado_a" : "NULL::int AS asignado_a",
      cols.has("area") ? "r.area" : "NULL::text AS area",
    ].join(", ");

    const reclamos = await query<Reclamo>(
      `SELECT
        r.id, r.codigo, r.categoria_id, r.titulo, r.descripcion, r.estado, r.prioridad,
        r.lat::float8 AS lat, r.lon::float8 AS lon, r.direccion, r.foto_url,
        r.adhesiones_count, r.localidad_id, r.barrio, r.subtipo, r.respuesta_publica,
        ${colsNuevas},
        r.created_at, r.updated_at,
        json_build_object('id', c.id, 'nombre', c.nombre, 'color', c.color, 'icono', c.icono, 'activa', c.activa, 'subtipo_requerido', c.subtipo_requerido) AS categoria,
        CASE WHEN l.id IS NULL THEN NULL ELSE json_build_object('id', l.id, 'nombre', l.nombre, 'activa', l.activa) END AS localidad,
        ${tieneUsuarios ? "CASE WHEN u.id IS NULL THEN NULL ELSE json_build_object('id', u.id, 'nombre', u.nombre, 'area', u.area) END" : "NULL"} AS asignado,
        (SELECT COUNT(*)::int FROM reclamo_fotos f WHERE f.reclamo_id = r.id) AS fotos_count
      FROM reclamos r
      JOIN categorias c ON c.id = r.categoria_id
      LEFT JOIN localidades l ON l.id = r.localidad_id
      ${tieneUsuarios ? "LEFT JOIN usuarios u ON u.id = r.asignado_a" : ""}
      WHERE ($1::TEXT IS NULL OR r.codigo ILIKE '%' || $1 || '%' OR r.titulo ILIKE '%' || $1 || '%' OR r.descripcion ILIKE '%' || $1 || '%' OR COALESCE(r.direccion, '') ILIKE '%' || $1 || '%' OR COALESCE(r.barrio, '') ILIKE '%' || $1 || '%' OR COALESCE(r.subtipo, '') ILIKE '%' || $1 || '%')
        AND ($2::estado_reclamo IS NULL OR r.estado = $2::estado_reclamo)
        AND ($3::INTEGER IS NULL OR r.categoria_id = $3)
        AND ($4::INTEGER IS NULL OR r.localidad_id = $4)
        AND ($5::BOOLEAN IS NOT TRUE OR r.adhesiones_count > 0)
        AND ($6::TEXT IS NULL OR ${cols.has("area") ? "r.area" : "NULL::text"} = $6)
      ORDER BY r.created_at DESC
      LIMIT 500`,
      [q || null, estado, categoriaId, localidadId, reiterados, area]
    );

    return NextResponse.json({ reclamos });
  } catch (error) {
    console.error("GET /api/v1/admin/reclamos", error);
    return NextResponse.json({ error: "No se pudieron cargar los reclamos" }, { status: 500 });
  }
}
