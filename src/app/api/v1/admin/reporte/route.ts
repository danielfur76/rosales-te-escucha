import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, esSesionOperador } from "@/lib/adminAuth";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (await esSesionOperador(request.cookies.get(ADMIN_COOKIE)?.value)) {
    return NextResponse.json({ error: "Se requieren permisos de administrador" }, { status: 403 });
  }
  try {
    const mes = new URL(request.url).searchParams.get("mes") || "";
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) {
      return NextResponse.json({ error: "Parámetro mes inválido (YYYY-MM)" }, { status: 400 });
    }
    const desde = `${mes}-01`;

    const [totales, resueltos, porCategoria, porLocalidad, porEstado] = await Promise.all([
      query<{ recibidos: number; pendientes_mes: number; adhesiones_mes: number }>(
        `SELECT
          COUNT(*)::int AS recibidos,
          COUNT(*) FILTER (WHERE r.estado NOT IN ('resuelto', 'no_corresponde'))::int AS pendientes_mes,
          (SELECT COUNT(*)::int FROM adhesiones a JOIN reclamos r2 ON r2.id = a.reclamo_id
           WHERE a.created_at >= $1::DATE AND a.created_at < ($1::DATE + INTERVAL '1 month')) AS adhesiones_mes
        FROM reclamos r
        WHERE r.created_at >= $1::DATE AND r.created_at < ($1::DATE + INTERVAL '1 month')`,
        [desde]
      ),
      query<{ resueltos: number; promedio_dias: number | null }>(
        `SELECT
          COUNT(DISTINCT h.reclamo_id)::int AS resueltos,
          AVG(EXTRACT(EPOCH FROM (h.created_at - r.created_at)) / 86400.0)::float AS promedio_dias
        FROM historial_estados h
        JOIN reclamos r ON r.id = h.reclamo_id
        WHERE h.estado = 'resuelto'
          AND h.created_at >= $1::DATE AND h.created_at < ($1::DATE + INTERVAL '1 month')`,
        [desde]
      ),
      query<{ categoria: string; color: string; total: number }>(
        `SELECT c.nombre AS categoria, c.color, COUNT(*)::int AS total
         FROM reclamos r JOIN categorias c ON c.id = r.categoria_id
         WHERE r.created_at >= $1::DATE AND r.created_at < ($1::DATE + INTERVAL '1 month')
         GROUP BY c.nombre, c.color ORDER BY total DESC`,
        [desde]
      ),
      query<{ localidad: string; total: number }>(
        `SELECT COALESCE(l.nombre, 'Sin localidad') AS localidad, COUNT(*)::int AS total
         FROM reclamos r LEFT JOIN localidades l ON l.id = r.localidad_id
         WHERE r.created_at >= $1::DATE AND r.created_at < ($1::DATE + INTERVAL '1 month')
         GROUP BY l.nombre ORDER BY total DESC`,
        [desde]
      ),
      query<{ estado: string; total: number }>(
        `SELECT estado::text AS estado, COUNT(*)::int AS total
         FROM reclamos
         WHERE created_at >= $1::DATE AND created_at < ($1::DATE + INTERVAL '1 month')
         GROUP BY estado`,
        [desde]
      ),
    ]);

    return NextResponse.json({
      mes,
      totales: totales[0] || { recibidos: 0, pendientes_mes: 0, adhesiones_mes: 0 },
      resueltos: resueltos[0] || { resueltos: 0, promedio_dias: null },
      por_categoria: porCategoria,
      por_localidad: porLocalidad,
      por_estado: porEstado,
    });
  } catch (error) {
    console.error("GET /api/v1/admin/reporte", error);
    return NextResponse.json({ error: "No se pudo generar el reporte" }, { status: 500 });
  }
}
