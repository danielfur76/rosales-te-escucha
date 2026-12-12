import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function errorDuplicado(error: unknown) {
  return (error as { code?: string })?.code === "23505";
}

export async function GET() {
  try {
    const [categorias, localidades] = await Promise.all([
      query(
        `SELECT c.id, c.nombre, c.color, c.icono, c.activa, c.subtipo_requerido,
                (SELECT COUNT(*)::int FROM reclamos r WHERE r.categoria_id = c.id) AS reclamos_count
         FROM categorias c ORDER BY c.nombre ASC`
      ),
      query(
        `SELECT l.id, l.nombre, l.activa,
                (SELECT COUNT(*)::int FROM reclamos r WHERE r.localidad_id = l.id) AS reclamos_count
         FROM localidades l ORDER BY l.nombre ASC`
      ),
    ]);
    return NextResponse.json({ categorias, localidades });
  } catch (error) {
    console.error("GET /api/v1/admin/catalogos", error);
    return NextResponse.json({ error: "No se pudieron cargar los catálogos" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const tipo = body?.tipo === "localidad" ? "localidad" : body?.tipo === "categoria" ? "categoria" : null;
    if (!tipo) return NextResponse.json({ error: "Tipo de catálogo inválido" }, { status: 400 });

    const nombre = String(body?.nombre || "").trim();
    if (nombre.length < 2 || nombre.length > 80) {
      return NextResponse.json({ error: "El nombre debe tener entre 2 y 80 caracteres" }, { status: 400 });
    }

    if (tipo === "localidad") {
      await query(`INSERT INTO localidades (nombre) VALUES ($1)`, [nombre]);
      return NextResponse.json({ ok: true });
    }

    const color = String(body?.color || "#3692BD").trim();
    if (!COLOR_RE.test(color)) {
      return NextResponse.json({ error: "El color debe ser un hex válido (#RRGGBB)" }, { status: 400 });
    }
    const subtipo = body?.subtipo_requerido === true;
    await query(
      `INSERT INTO categorias (nombre, color, subtipo_requerido) VALUES ($1, $2, $3)`,
      [nombre, color, subtipo]
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (errorDuplicado(error)) {
      return NextResponse.json({ error: "Ya existe un elemento con ese nombre" }, { status: 409 });
    }
    console.error("POST /api/v1/admin/catalogos", error);
    return NextResponse.json({ error: "No se pudo crear el elemento" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const tipo = body?.tipo === "localidad" ? "localidad" : body?.tipo === "categoria" ? "categoria" : null;
    if (!tipo) return NextResponse.json({ error: "Tipo de catálogo inválido" }, { status: 400 });

    const id = Number(body?.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const sets: string[] = [];
    const params: unknown[] = [];

    if (body?.nombre !== undefined) {
      const nombre = String(body.nombre).trim();
      if (nombre.length < 2 || nombre.length > 80) {
        return NextResponse.json({ error: "El nombre debe tener entre 2 y 80 caracteres" }, { status: 400 });
      }
      params.push(nombre);
      sets.push(`nombre = $${params.length}`);
    }
    if (body?.activa !== undefined) {
      params.push(body.activa === true);
      sets.push(`activa = $${params.length}`);
    }
    if (tipo === "categoria") {
      if (body?.color !== undefined) {
        const color = String(body.color).trim();
        if (!COLOR_RE.test(color)) {
          return NextResponse.json({ error: "El color debe ser un hex válido (#RRGGBB)" }, { status: 400 });
        }
        params.push(color);
        sets.push(`color = $${params.length}`);
      }
      if (body?.subtipo_requerido !== undefined) {
        params.push(body.subtipo_requerido === true);
        sets.push(`subtipo_requerido = $${params.length}`);
      }
    }

    if (!sets.length) return NextResponse.json({ error: "Sin cambios" }, { status: 400 });

    params.push(id);
    const tabla = tipo === "localidad" ? "localidades" : "categorias";
    const resultado = await query(
      `UPDATE ${tabla} SET ${sets.join(", ")} WHERE id = $${params.length} RETURNING id`,
      params
    );
    if (!resultado.length) {
      return NextResponse.json({ error: "Elemento no encontrado" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (errorDuplicado(error)) {
      return NextResponse.json({ error: "Ya existe un elemento con ese nombre" }, { status: 409 });
    }
    console.error("PATCH /api/v1/admin/catalogos", error);
    return NextResponse.json({ error: "No se pudo actualizar el elemento" }, { status: 500 });
  }
}
