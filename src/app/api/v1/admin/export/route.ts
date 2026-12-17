import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, esSesionOperador } from "@/lib/adminAuth";
import { query } from "@/lib/db";
import { esEstadoReclamo, prioridadLabel } from "@/lib/reclamos";
import type { Reclamo } from "@/types";

export const dynamic = "force-dynamic";

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export async function GET(request: NextRequest) {
  if (await esSesionOperador(request.cookies.get(ADMIN_COOKIE)?.value)) {
    return NextResponse.json({ error: "Se requieren permisos de administrador" }, { status: 403 });
  }
  try {
    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format") === "geojson" ? "geojson" : "csv";
    const q = (searchParams.get("q") || "").trim();
    const estado = searchParams.get("estado");
    const categoria = searchParams.get("categoria");

    if (estado && !esEstadoReclamo(estado)) {
      return NextResponse.json({ error: "Estado inválido" }, { status: 400 });
    }
    const categoriaId = categoria ? Number(categoria) : null;
    if (categoria && (!Number.isInteger(categoriaId) || categoriaId! <= 0)) {
      return NextResponse.json({ error: "Categoría inválida" }, { status: 400 });
    }

    const desde = searchParams.get("desde");
    const hasta = searchParams.get("hasta");
    const fechaRe = /^\d{4}-\d{2}-\d{2}$/;
    if ((desde && !fechaRe.test(desde)) || (hasta && !fechaRe.test(hasta))) {
      return NextResponse.json({ error: "Fechas inválidas (YYYY-MM-DD)" }, { status: 400 });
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
      WHERE ($1::TEXT IS NULL OR r.codigo ILIKE '%' || $1 || '%' OR r.titulo ILIKE '%' || $1 || '%' OR r.descripcion ILIKE '%' || $1 || '%' OR COALESCE(r.direccion, '') ILIKE '%' || $1 || '%')
        AND ($2::estado_reclamo IS NULL OR r.estado = $2::estado_reclamo)
        AND ($3::INTEGER IS NULL OR r.categoria_id = $3)
        AND ($4::DATE IS NULL OR r.created_at >= $4::DATE)
        AND ($5::DATE IS NULL OR r.created_at < ($5::DATE + INTERVAL '1 day'))
      ORDER BY r.created_at DESC
      LIMIT 5000`,
      [q || null, estado, categoriaId, desde, hasta]
    );

    if (format === "geojson") {
      const geojson = {
        type: "FeatureCollection",
        features: reclamos.map((r) => ({
          type: "Feature",
          geometry: { type: "Point", coordinates: [r.lon, r.lat] },
          properties: {
            id: r.id,
            codigo: r.codigo,
            titulo: r.titulo,
            descripcion: r.descripcion,
            categoria: r.categoria?.nombre,
            subtipo: r.subtipo,
            estado: r.estado,
            prioridad: prioridadLabel(r.prioridad),
            adhesiones: r.adhesiones_count,
            localidad: r.localidad?.nombre || null,
            barrio: r.barrio,
            direccion: r.direccion,
            foto_url: r.foto_url,
            respuesta_publica: r.respuesta_publica,
            created_at: r.created_at,
            updated_at: r.updated_at,
          },
        })),
      };
      return new NextResponse(JSON.stringify(geojson, null, 2), {
        headers: {
          "Content-Type": "application/geo+json; charset=utf-8",
          "Content-Disposition": `attachment; filename="reclamos-${Date.now()}.geojson"`,
        },
      });
    }

    const headers = [
      "codigo",
      "titulo",
      "descripcion",
      "categoria",
      "subtipo",
      "estado",
      "prioridad",
      "adhesiones",
      "localidad",
      "barrio",
      "lat",
      "lon",
      "direccion",
      "foto_url",
      "respuesta_publica",
      "created_at",
      "updated_at",
    ];
    const rows = reclamos.map((r) => [
      r.codigo,
      r.titulo,
      r.descripcion,
      r.categoria?.nombre,
      r.subtipo,
      r.estado,
      prioridadLabel(r.prioridad),
      r.adhesiones_count,
      r.localidad?.nombre || "",
      r.barrio,
      r.lat,
      r.lon,
      r.direccion,
      r.foto_url,
      r.respuesta_publica,
      r.created_at,
      r.updated_at,
    ]);
    const csv = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="reclamos-${Date.now()}.csv"`,
      },
    });
  } catch (error) {
    console.error("GET /api/v1/admin/export", error);
    return NextResponse.json({ error: "No se pudo exportar" }, { status: 500 });
  }
}
