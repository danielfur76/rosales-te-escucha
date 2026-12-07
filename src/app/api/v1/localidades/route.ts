import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import type { Localidad } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const localidades = await query<Localidad>(
      `SELECT id, nombre, activa
       FROM localidades
       WHERE activa = TRUE
       ORDER BY nombre ASC`
    );
    return NextResponse.json({ localidades });
  } catch (error) {
    console.error("GET /api/v1/localidades", error);
    return NextResponse.json({ error: "No se pudieron cargar las localidades" }, { status: 500 });
  }
}
