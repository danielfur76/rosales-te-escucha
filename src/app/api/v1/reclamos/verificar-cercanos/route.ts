import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { coordenadasValidas } from "@/lib/reclamos";
import type { Reclamo } from "@/types";

export const dynamic = "force-dynamic";

const ESTADOS_CERRADOS = ["resuelto", "no_corresponde"];

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { lat, lon, categoria_id, subtipo = null, radio = 40 } = body || {};

    if (!coordenadasValidas(lat, lon)) {
      return NextResponse.json({ error: "Coordenadas inválidas" }, { status: 400 });
    }
    if (!Number.isInteger(categoria_id) || categoria_id <= 0) {
      return NextResponse.json({ error: "Categoría inválida" }, { status: 400 });
    }
    const distanciaMaxima = Math.min(Math.max(Number(radio) || 40, 10), 200);

    const punto = `ST_SetSRID(ST_MakePoint($2::float8, $1::float8), 4326)::geography`;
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
        r.created_at,
        r.updated_at,
        ST_Distance(r.ubicacion, ${punto}) AS distancia_metros,
        json_build_object(
          'id', c.id,
          'nombre', c.nombre,
          'color', c.color,
          'icono', c.icono,
          'activa', c.activa,
          'subtipo_requerido', c.subtipo_requerido
        ) AS categoria
      FROM reclamos r
      JOIN categorias c ON c.id = r.categoria_id
      WHERE r.categoria_id = $3
        AND ($5::TEXT IS NULL OR r.subtipo = $5 OR r.subtipo IS NULL)
        AND r.estado <> ALL($6::estado_reclamo[])
        AND ST_DWithin(r.ubicacion, ${punto}, $4::float8)
      ORDER BY distancia_metros ASC
      LIMIT 10`,
      [lat, lon, categoria_id, distanciaMaxima, subtipo?.trim() || null, ESTADOS_CERRADOS]
    );

    return NextResponse.json({ reclamos });
  } catch (error) {
    console.error("POST /api/v1/reclamos/verificar-cercanos", error);
    return NextResponse.json({ error: "No se pudieron verificar reclamos cercanos" }, { status: 500 });
  }
}
