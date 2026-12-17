import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, operadorDesdeSesion, puedeAsignarReclamo, rolSesion, sesionEfectiva } from "@/lib/adminAuth";
import { areaDeReclamo, withTransaction } from "@/lib/db";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const reclamoId = String(body?.reclamo_id || "").trim();
    const usuarioId = body?.usuario_id == null ? null : Number(body.usuario_id);
    const operador = await operadorDesdeSesion(
      request.cookies.get(ADMIN_COOKIE)?.value,
      String(body?.operador || "").trim().slice(0, 80) || undefined
    );

    if (!UUID_RE.test(reclamoId)) {
      return NextResponse.json({ error: "Reclamo inválido" }, { status: 400 });
    }
    if (usuarioId !== null && (!Number.isInteger(usuarioId) || usuarioId <= 0)) {
      return NextResponse.json({ error: "Usuario inválido" }, { status: 400 });
    }

    const cookie = request.cookies.get(ADMIN_COOKIE)?.value;
    const [sesion, areaReclamo] = await Promise.all([sesionEfectiva(cookie), areaDeReclamo(reclamoId)]);
    if (!puedeAsignarReclamo(sesion, areaReclamo)) {
      return NextResponse.json(
        { error: "Solo el administrador o el jefe del área pueden asignar este reclamo" },
        { status: 403 }
      );
    }

    const resultado = await withTransaction(async (client) => {
      let nombreUsuario = "Sin asignar";
      if (usuarioId !== null) {
        const u = await client.query(`SELECT nombre, area FROM usuarios WHERE id = $1 AND activo = TRUE`, [usuarioId]);
        if (!u.rows.length) return { error: "El operador no existe o está inactivo", status: 404 };
        // Un jefe solo puede asignar a operarios de su propia área
        if (rolSesion(sesion) === "jefe" && u.rows[0].area !== sesion?.a) {
          return { error: "Solo podés asignar a operarios de tu área", status: 403 };
        }
        nombreUsuario = u.rows[0].nombre;
      }

      const upd = await client.query(
        `UPDATE reclamos SET asignado_a = $2, updated_at = NOW() WHERE id = $1 RETURNING codigo`,
        [reclamoId, usuarioId]
      );
      if (!upd.rows.length) return { error: "Reclamo no encontrado", status: 404 };

      await client.query(
        `INSERT INTO auditoria (reclamo_id, accion, detalle, operador) VALUES ($1, 'asignacion', $2, $3)`,
        [reclamoId, `Asignado a: ${nombreUsuario}`, operador]
      );
      await client.query(
        `INSERT INTO novedades (reclamo_id, texto, autor) VALUES ($1, $2, $3)`,
        [reclamoId, `Reclamo asignado a ${nombreUsuario}`, operador]
      );

      return { ok: true, asignado_a: usuarioId, asignado_nombre: usuarioId === null ? null : nombreUsuario };
    });

    if ("error" in resultado) {
      return NextResponse.json({ error: resultado.error }, { status: resultado.status });
    }
    return NextResponse.json(resultado);
  } catch (error) {
    console.error("POST /api/v1/admin/asignacion", error);
    return NextResponse.json({ error: "No se pudo asignar" }, { status: 500 });
  }
}
