import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, esSesionOperador, operadorDesdeSesion } from "@/lib/adminAuth";
import { withTransaction } from "@/lib/db";
import { prioridadPorAdhesiones } from "@/lib/reclamos";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (await esSesionOperador(request.cookies.get(ADMIN_COOKIE)?.value)) {
    return NextResponse.json({ error: "Se requieren permisos de administrador" }, { status: 403 });
  }
  try {
    const body = await request.json();
    const duplicadoId = String(body?.duplicado_id || "").trim();
    const principalRef = String(body?.principal || "").trim(); // id UUID o código REC-...
    const operador = await operadorDesdeSesion(
      request.cookies.get(ADMIN_COOKIE)?.value,
      String(body?.operador || "").trim().slice(0, 80) || undefined
    );
    if (!duplicadoId || !principalRef) {
      return NextResponse.json({ error: "Faltan duplicado_id y principal" }, { status: 400 });
    }

    const resultado = await withTransaction(async (client) => {
      const duplicado = (await client.query(
        `SELECT id, codigo, estado FROM reclamos WHERE id = $1 FOR UPDATE`,
        [duplicadoId]
      )).rows[0];
      if (!duplicado) return { error: "Reclamo duplicado no encontrado", status: 404 };
      if (["resuelto", "no_corresponde"].includes(duplicado.estado)) {
        return { error: "El reclamo duplicado ya está cerrado", status: 400 };
      }

      const principal = (await client.query(
        `SELECT id, codigo, estado FROM reclamos WHERE (id::text = $1 OR upper(codigo) = upper($1)) AND id <> $2 FOR UPDATE`,
        [principalRef, duplicadoId]
      )).rows[0];
      if (!principal) return { error: `No se encontró el reclamo principal "${principalRef}" (o es el mismo)` , status: 404 };
      if (["resuelto", "no_corresponde"].includes(principal.estado)) {
        return { error: "El reclamo principal está cerrado — elegí otro", status: 400 };
      }

      // Mover adhesiones sin duplicar session_id
      const movidas = await client.query(
        `UPDATE adhesiones a SET reclamo_id = $1
         WHERE a.reclamo_id = $2
           AND NOT EXISTS (SELECT 1 FROM adhesiones x WHERE x.reclamo_id = $1 AND x.session_id = a.session_id)`,
        [principal.id, duplicadoId]
      );
      // Las que no se pudieron mover (misma sesión en ambos) se descartan
      await client.query(`DELETE FROM adhesiones WHERE reclamo_id = $1`, [duplicadoId]);

      // Mover fotos y novedades internas
      await client.query(`UPDATE reclamo_fotos SET reclamo_id = $1 WHERE reclamo_id = $2`, [principal.id, duplicadoId]);
      await client.query(`UPDATE novedades SET reclamo_id = $1 WHERE reclamo_id = $2`, [principal.id, duplicadoId]);

      // Cerrar el duplicado dejando referencia pública al principal
      await client.query(
        `UPDATE reclamos
         SET estado = 'no_corresponde',
             respuesta_publica = $1,
             adhesiones_count = 0,
             updated_at = NOW()
         WHERE id = $2`,
        [`Este reclamo fue unido a ${principal.codigo} — seguí el avance con ese código.`, duplicadoId]
      );
      await client.query(
        `INSERT INTO historial_estados (reclamo_id, estado, nota) VALUES ($1, 'no_corresponde', $2)`,
        [duplicadoId, `Fusionado con ${principal.codigo}`]
      );

      // Recalcular adhesiones y prioridad del principal
      const total = (await client.query(
        `SELECT COUNT(*)::int AS total FROM adhesiones WHERE reclamo_id = $1`,
        [principal.id]
      )).rows[0].total as number;
      await client.query(
        `UPDATE reclamos SET adhesiones_count = $1, prioridad = $2, updated_at = NOW() WHERE id = $3`,
        [total, prioridadPorAdhesiones(total), principal.id]
      );
      await client.query(
        `INSERT INTO novedades (reclamo_id, texto, autor) VALUES ($1, $2, 'Sistema')`,
        [principal.id, `Fusión: se sumaron ${movidas.rowCount} adhesiones desde ${duplicado.codigo} (unido con fotos y novedades)`]
      );
      await client.query(
        `INSERT INTO auditoria (reclamo_id, accion, detalle, operador) VALUES
          ($1, 'fusion', $3, $5), ($2, 'fusion', $4, $5)`,
        [duplicadoId, principal.id, `Unido a ${principal.codigo}`, `Se fusionó ${duplicado.codigo} (sumó ${movidas.rowCount} adhesiones)`, operador]
      ).catch(() => {});

      return {
        ok: true,
        principal_codigo: principal.codigo,
        duplicado_codigo: duplicado.codigo,
        adhesiones_movidas: movidas.rowCount,
        adhesiones_total: total,
      };
    });

    if ("error" in resultado) {
      return NextResponse.json({ error: resultado.error }, { status: resultado.status });
    }
    return NextResponse.json(resultado);
  } catch (error) {
    console.error("POST /api/v1/admin/fusion", error);
    return NextResponse.json({ error: "No se pudo fusionar" }, { status: 500 });
  }
}
