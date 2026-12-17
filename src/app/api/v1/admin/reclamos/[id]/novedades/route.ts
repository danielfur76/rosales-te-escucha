import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, operadorDesdeSesion, puedeOperarReclamo, sesionEfectiva } from "@/lib/adminAuth";
import { areaDeReclamo, query, withTransaction } from "@/lib/db";
import type { Novedad } from "@/types";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!UUID_RE.test(id)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }
    const [novedades, auditoria] = await Promise.all([
      query<Novedad>(
        `SELECT id, reclamo_id, texto, autor, created_at
         FROM novedades
         WHERE reclamo_id = $1
         ORDER BY created_at DESC, id DESC
         LIMIT 100`,
        [id]
      ),
      query<{ id: number; accion: string; detalle: string | null; operador: string; created_at: string }>(
        `SELECT id, accion, detalle, operador, created_at
         FROM auditoria
         WHERE reclamo_id = $1
         ORDER BY created_at DESC, id DESC
         LIMIT 100`,
        [id]
      ).catch(() => []), // la tabla puede no existir aún en bases sin migrar
    ]);
    return NextResponse.json({ novedades, auditoria });
  } catch (error) {
    console.error("GET /api/v1/admin/reclamos/[id]/novedades", error);
    return NextResponse.json({ error: "No se pudieron cargar las novedades" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!UUID_RE.test(id)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const body = await request.json();
    const texto = typeof body?.texto === "string" ? body.texto.trim().slice(0, 1000) : "";
    const fallback = typeof body?.autor === "string" ? body.autor.trim().slice(0, 80) : undefined;
    const cookie = request.cookies.get(ADMIN_COOKIE)?.value;
    const [autor, sesion, area] = await Promise.all([
      operadorDesdeSesion(cookie, fallback),
      sesionEfectiva(cookie),
      areaDeReclamo(id),
    ]);
    if (!puedeOperarReclamo(sesion, area)) {
      return NextResponse.json(
        { error: `Este reclamo corresponde al área ${area} — solo lectura para tu rol` },
        { status: 403 }
      );
    }

    if (!texto) {
      return NextResponse.json({ error: "La novedad no puede estar vacía" }, { status: 400 });
    }

    const novedad = await withTransaction(async (client) => {
      const existe = await client.query(`SELECT 1 FROM reclamos WHERE id = $1`, [id]);
      if (!existe.rows.length) return null;
      const inserted = await client.query<Novedad>(
        `INSERT INTO novedades (reclamo_id, texto, autor)
         VALUES ($1, $2, $3)
         RETURNING id, reclamo_id, texto, autor, created_at`,
        [id, texto, autor]
      );
      return inserted.rows[0];
    });

    if (!novedad) {
      return NextResponse.json({ error: "Reclamo no encontrado" }, { status: 404 });
    }

    return NextResponse.json({ novedad }, { status: 201 });
  } catch (error) {
    console.error("POST /api/v1/admin/reclamos/[id]/novedades", error);
    return NextResponse.json({ error: "No se pudo guardar la novedad" }, { status: 500 });
  }
}
