import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, operadorDesdeSesion, puedeDerivarReclamo, sesionEfectiva } from "@/lib/adminAuth";
import { areaDeReclamo, columnasReclamos, withTransaction } from "@/lib/db";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Cambia el área responsable del reclamo (derivación entre áreas).
// Admin siempre; jefe si el reclamo está en su área o todavía sin área.
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const reclamoId = String(body?.reclamo_id || "").trim();
    const nuevaArea = String(body?.area || "").trim().slice(0, 80);

    if (!UUID_RE.test(reclamoId)) {
      return NextResponse.json({ error: "Reclamo inválido" }, { status: 400 });
    }
    if (!nuevaArea) {
      return NextResponse.json({ error: "Indicá el área destino" }, { status: 400 });
    }
    if (!(await columnasReclamos()).has("area")) {
      return NextResponse.json({ error: "La derivación por áreas aún no está habilitada" }, { status: 503 });
    }

    const cookie = request.cookies.get(ADMIN_COOKIE)?.value;
    const [sesion, areaActual, operador] = await Promise.all([
      sesionEfectiva(cookie),
      areaDeReclamo(reclamoId),
      operadorDesdeSesion(cookie),
    ]);
    if (!puedeDerivarReclamo(sesion, areaActual)) {
      return NextResponse.json(
        { error: "Solo el administrador o el jefe del área pueden derivar este reclamo" },
        { status: 403 }
      );
    }

    const resultado = await withTransaction(async (client) => {
      const upd = await client.query(
        `UPDATE reclamos SET area = $2, updated_at = NOW() WHERE id = $1 RETURNING codigo`,
        [reclamoId, nuevaArea]
      );
      if (!upd.rows.length) return { error: "Reclamo no encontrado", status: 404 };
      const detalle = `Derivado de ${areaActual || "sin área"} a ${nuevaArea}`;
      await client.query(
        `INSERT INTO auditoria (reclamo_id, accion, detalle, operador) VALUES ($1, 'derivacion', $2, $3)`,
        [reclamoId, detalle, operador]
      ).catch(() => {});
      await client.query(
        `INSERT INTO novedades (reclamo_id, texto, autor) VALUES ($1, $2, $3)`,
        [reclamoId, `Reclamo derivado al área ${nuevaArea}`, operador]
      );
      return { ok: true, area: nuevaArea };
    });

    if ("error" in resultado) {
      return NextResponse.json({ error: resultado.error }, { status: resultado.status });
    }
    return NextResponse.json(resultado);
  } catch (error) {
    console.error("POST /api/v1/admin/derivacion", error);
    return NextResponse.json({ error: "No se pudo derivar el reclamo" }, { status: 500 });
  }
}
