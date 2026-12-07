import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import type { Categoria } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const categorias = await query<Categoria>(
      `SELECT id, nombre, color, icono, activa, subtipo_requerido
       FROM categorias
       WHERE activa = TRUE
       ORDER BY nombre ASC`
    );
    return NextResponse.json({ categorias });
  } catch (error) {
    console.error("GET /api/v1/categorias", error);
    return NextResponse.json({ error: "No se pudieron cargar las categorías" }, { status: 500 });
  }
}
