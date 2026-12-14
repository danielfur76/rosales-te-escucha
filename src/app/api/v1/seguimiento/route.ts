import { NextRequest, NextResponse } from "next/server";
import { columnasReclamos, query } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const codigo = (new URL(request.url).searchParams.get("codigo") || "").trim().toUpperCase();
    if (!codigo || codigo.length > 30) {
      return NextResponse.json({ error: "Ingresá el código de seguimiento" }, { status: 400 });
    }

    const cols = await columnasReclamos();

    const reclamos = await query<{
      codigo: string;
      titulo: string;
      descripcion: string;
      estado: string;
      categoria: string;
      localidad: string | null;
      barrio: string | null;
      subtipo: string | null;
      direccion: string | null;
      adhesiones_count: number;
      respuesta_publica: string | null;
      foto_resolucion_url: string | null;
      satisfaccion: number | null;
      created_at: string;
      updated_at: string;
    }>(
      `SELECT
        r.codigo,
        r.titulo,
        r.descripcion,
        r.estado::text AS estado,
        c.nombre AS categoria,
        l.nombre AS localidad,
        r.barrio,
        r.subtipo,
        r.direccion,
        r.adhesiones_count,
        r.respuesta_publica,
        ${cols.has("foto_resolucion_url") ? "r.foto_resolucion_url" : "NULL::text AS foto_resolucion_url"},
        ${cols.has("satisfaccion") ? "r.satisfaccion" : "NULL::int AS satisfaccion"},
        r.created_at,
        r.updated_at
      FROM reclamos r
      JOIN categorias c ON c.id = r.categoria_id
      LEFT JOIN localidades l ON l.id = r.localidad_id
      WHERE r.codigo = $1`,
      [codigo]
    );

    if (!reclamos.length) {
      return NextResponse.json({ error: "No se encontró un reclamo con ese código" }, { status: 404 });
    }

    const reclamo = reclamos[0];
    const historial = await query<{ estado: string; created_at: string }>(
      `SELECT estado::text AS estado, created_at
       FROM historial_estados
       WHERE reclamo_id = (SELECT id FROM reclamos WHERE codigo = $1)
       ORDER BY created_at ASC, id ASC`,
      [codigo]
    );

    return NextResponse.json({ reclamo, historial });
  } catch (error) {
    console.error("GET /api/v1/seguimiento", error);
    return NextResponse.json({ error: "No se pudo consultar el seguimiento" }, { status: 500 });
  }
}
