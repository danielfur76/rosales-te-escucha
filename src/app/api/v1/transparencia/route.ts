import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [historicos, mesActual, porCategoria, porLocalidad, porEstado, recientes, satisfaccion] = await Promise.all([
      query<{ total: number; resueltos: number; abiertos: number; adhesiones: number }>(
        `SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE estado = 'resuelto')::int AS resueltos,
          COUNT(*) FILTER (WHERE estado NOT IN ('resuelto', 'no_corresponde'))::int AS abiertos,
          COALESCE(SUM(adhesiones_count), 0)::int AS adhesiones
        FROM reclamos`
      ),
      query<{ recibidos: number; resueltos: number; promedio_dias: number | null }>(
        `SELECT
          (SELECT COUNT(*)::int FROM reclamos
           WHERE created_at >= date_trunc('month', NOW())) AS recibidos,
          (SELECT COUNT(DISTINCT h.reclamo_id)::int FROM historial_estados h
           WHERE h.estado = 'resuelto' AND h.created_at >= date_trunc('month', NOW())) AS resueltos,
          (SELECT AVG(EXTRACT(EPOCH FROM (h.created_at - r.created_at)) / 86400.0)::float
           FROM historial_estados h JOIN reclamos r ON r.id = h.reclamo_id
           WHERE h.estado = 'resuelto' AND h.created_at >= date_trunc('month', NOW())) AS promedio_dias`
      ),
      query<{ categoria: string; color: string; total: number }>(
        `SELECT c.nombre AS categoria, c.color, COUNT(*)::int AS total
         FROM reclamos r JOIN categorias c ON c.id = r.categoria_id
         WHERE r.created_at >= date_trunc('month', NOW())
         GROUP BY c.nombre, c.color ORDER BY total DESC LIMIT 10`
      ),
      query<{ localidad: string; total: number }>(
        `SELECT COALESCE(l.nombre, 'Sin localidad') AS localidad, COUNT(*)::int AS total
         FROM reclamos r LEFT JOIN localidades l ON l.id = r.localidad_id
         WHERE r.created_at >= date_trunc('month', NOW())
         GROUP BY l.nombre ORDER BY total DESC`
      ),
      query<{ estado: string; total: number }>(
        `SELECT estado::text AS estado, COUNT(*)::int AS total FROM reclamos GROUP BY estado`
      ),
      query<{ codigo: string; titulo: string; categoria: string; color: string; estado: string; created_at: string }>(
        `SELECT r.codigo, r.titulo, c.nombre AS categoria, c.color, r.estado::text AS estado, r.created_at
         FROM reclamos r JOIN categorias c ON c.id = r.categoria_id
         ORDER BY r.created_at DESC LIMIT 12`
      ),
      query<{ promedio: number | null; total: number }>(
        `SELECT AVG(satisfaccion)::float AS promedio, COUNT(satisfaccion)::int AS total
         FROM reclamos WHERE satisfaccion IS NOT NULL`
      ).catch(() => [{ promedio: null, total: 0 }]),
    ]);

    return NextResponse.json(
      {
        historicos: historicos[0] || { total: 0, resueltos: 0, abiertos: 0, adhesiones: 0 },
        mes_actual: mesActual[0] || { recibidos: 0, resueltos: 0, promedio_dias: null },
        por_categoria: porCategoria,
        por_localidad: porLocalidad,
        por_estado: porEstado,
        recientes,
        satisfaccion: satisfaccion[0] || { promedio: null, total: 0 },
      },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
    );
  } catch (error) {
    console.error("GET /api/v1/transparencia", error);
    return NextResponse.json({ error: "No se pudieron cargar las estadísticas" }, { status: 500 });
  }
}
