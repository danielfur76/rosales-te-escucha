import { NextRequest, NextResponse } from "next/server";
import { columnasReclamos, query } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const codigo = String(body?.codigo || "").trim().toUpperCase();
    const puntaje = Number(body?.puntaje);
    const comentario = typeof body?.comentario === "string" ? body.comentario.trim().slice(0, 500) || null : null;

    if (!codigo || codigo.length > 30) {
      return NextResponse.json({ error: "Código inválido" }, { status: 400 });
    }
    if (!Number.isInteger(puntaje) || puntaje < 1 || puntaje > 5) {
      return NextResponse.json({ error: "El puntaje debe ser de 1 a 5" }, { status: 400 });
    }

    const cols = await columnasReclamos();
    if (!cols.has("satisfaccion")) {
      return NextResponse.json({ error: "La encuesta aún no está habilitada" }, { status: 503 });
    }

    const resultado = await query<{ estado: string; satisfaccion: number | null }>(
      `SELECT estado::text AS estado, satisfaccion FROM reclamos WHERE codigo = $1`,
      [codigo]
    );
    if (!resultado.length) {
      return NextResponse.json({ error: "No se encontró un reclamo con ese código" }, { status: 404 });
    }
    if (resultado[0].estado !== "resuelto") {
      return NextResponse.json({ error: "La encuesta se habilita cuando el reclamo está resuelto" }, { status: 400 });
    }
    if (resultado[0].satisfaccion !== null) {
      return NextResponse.json({ error: "Ya registramos tu valoración — ¡gracias!" }, { status: 409 });
    }

    await query(
      `UPDATE reclamos SET satisfaccion = $2, satisfaccion_comentario = $3 WHERE codigo = $1`,
      [codigo, puntaje, comentario]
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/v1/satisfaccion", error);
    return NextResponse.json({ error: "No se pudo registrar la valoración" }, { status: 500 });
  }
}
