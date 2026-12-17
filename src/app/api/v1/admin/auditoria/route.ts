import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, esSesionOperador } from "@/lib/adminAuth";
import { columnasTabla, query } from "@/lib/db";

export const dynamic = "force-dynamic";

// Feed global de auditoría: quién hizo qué, cuándo y sobre qué reclamo.
export async function GET(request: NextRequest) {
  if (await esSesionOperador(request.cookies.get(ADMIN_COOKIE)?.value)) {
    return NextResponse.json({ error: "Se requieren permisos de administrador" }, { status: 403 });
  }
  try {
    // Si la tabla no existe aún (migración pendiente), devolvemos vacío
    if (!(await columnasTabla("auditoria")).has("operador")) {
      return NextResponse.json({ acciones: [], operadores: [] });
    }

    const operador = request.nextUrl.searchParams.get("operador")?.trim().slice(0, 80) || null;
    const params: unknown[] = [];
    let where = "";
    if (operador) {
      params.push(operador);
      where = `WHERE a.operador = $1`;
    }

    const acciones = await query<{
      id: number;
      reclamo_id: string;
      accion: string;
      detalle: string | null;
      operador: string;
      created_at: string;
      codigo: string | null;
      titulo: string | null;
    }>(
      `SELECT a.id, a.reclamo_id, a.accion, a.detalle, a.operador, a.created_at,
              r.codigo, r.titulo
       FROM auditoria a
       LEFT JOIN reclamos r ON r.id = a.reclamo_id
       ${where}
       ORDER BY a.created_at DESC, a.id DESC
       LIMIT 200`,
      params
    );

    const operadores = await query<{ operador: string }>(
      `SELECT DISTINCT operador FROM auditoria ORDER BY operador`
    ).catch(() => []);

    return NextResponse.json({ acciones, operadores: operadores.map((o) => o.operador) });
  } catch (error) {
    console.error("GET /api/v1/admin/auditoria", error);
    return NextResponse.json({ error: "No se pudo cargar la auditoría" }, { status: 500 });
  }
}
