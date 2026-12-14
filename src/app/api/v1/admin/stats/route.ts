import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [porEstado, totales, tiempos, reiterados, porLocalidad, satisfaccion] = await Promise.all([
      query<{ estado: string; total: number }>(
        `SELECT estado::text AS estado, COUNT(*)::int AS total FROM reclamos GROUP BY estado`
      ),
      query<{ total: number; resueltos: number; abiertos: number; vencidos: number; adhesiones: number }>(
        `SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE estado = 'resuelto')::int AS resueltos,
          COUNT(*) FILTER (WHERE estado NOT IN ('resuelto', 'no_corresponde'))::int AS abiertos,
          COUNT(*) FILTER (WHERE estado NOT IN ('resuelto', 'no_corresponde') AND created_at < NOW() - INTERVAL '7 days')::int AS vencidos,
          COALESCE(SUM(adhesiones_count), 0)::int AS adhesiones
        FROM reclamos`
      ),
      query<{ promedio_dias: number | null; mediana_dias: number | null }>(
        `SELECT
          (AVG(EXTRACT(EPOCH FROM (resuelto_at - created_at)) / 86400.0))::float AS promedio_dias,
          (PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (resuelto_at - created_at)) / 86400.0))::float AS mediana_dias
        FROM (
          SELECT r.created_at,
                 (SELECT MIN(h.created_at) FROM historial_estados h
                  WHERE h.reclamo_id = r.id AND h.estado = 'resuelto') AS resuelto_at
          FROM reclamos r
          WHERE r.estado = 'resuelto'
        ) t WHERE resuelto_at IS NOT NULL`
      ),
      query<{ total: number; con_adhesiones: number; tope_categoria: string | null }>(
        `SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE adhesiones_count > 0)::int AS con_adhesiones,
          (SELECT c.nombre FROM reclamos r2 JOIN categorias c ON c.id = r2.categoria_id
           GROUP BY c.nombre ORDER BY COUNT(*) DESC LIMIT 1) AS tope_categoria
        FROM reclamos`
      ),
      query<{ localidad: string; total: number }>(
        `SELECT COALESCE(l.nombre, 'Sin localidad') AS localidad, COUNT(*)::int AS total
         FROM reclamos r LEFT JOIN localidades l ON l.id = r.localidad_id
         GROUP BY l.nombre ORDER BY total DESC`
      ),
      query<{ promedio: number | null; total: number }>(
        `SELECT AVG(satisfaccion)::float AS promedio, COUNT(satisfaccion)::int AS total
         FROM reclamos WHERE satisfaccion IS NOT NULL`
      ).catch(() => [{ promedio: null, total: 0 }]), // columna puede no existir aún en bases sin migrar
    ]);

    return NextResponse.json({
      por_estado: porEstado,
      totales: totales[0] || { total: 0, resueltos: 0, abiertos: 0, vencidos: 0, adhesiones: 0 },
      satisfaccion: satisfaccion[0] || { promedio: null, total: 0 },
      tiempos: tiempos[0] || { promedio_dias: null, mediana_dias: null },
      reiterados: reiterados[0] || { total: 0, con_adhesiones: 0, tope_categoria: null },
      por_localidad: porLocalidad,
    });
  } catch (error) {
    console.error("GET /api/v1/admin/stats", error);
    return NextResponse.json({ error: "No se pudieron cargar las estadísticas" }, { status: 500 });
  }
}
