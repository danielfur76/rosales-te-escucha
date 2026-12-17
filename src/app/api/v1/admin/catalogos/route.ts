import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, esSesionOperador, operadorDesdeSesion } from "@/lib/adminAuth";
import { columnasTabla, invalidarUsuarioActivo, query } from "@/lib/db";
import { hashPassword } from "@/lib/passwords";

export const dynamic = "force-dynamic";

const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

async function auditar(request: NextRequest, detalle: string) {
  const operador = await operadorDesdeSesion(request.cookies.get(ADMIN_COOKIE)?.value);
  await query(
    `INSERT INTO auditoria (reclamo_id, accion, detalle, operador) VALUES (NULL, 'catalogo', $1, $2)`,
    [detalle, operador]
  ).catch(() => {}); // la tabla auditoria puede no existir en bases sin migrar
}

function soloAdmin(request: NextRequest) {
  return esSesionOperador(request.cookies.get(ADMIN_COOKIE)?.value).then((es) =>
    es ? NextResponse.json({ error: "Se requieren permisos de administrador" }, { status: 403 }) : null
  );
}

function errorDuplicado(error: unknown) {
  return (error as { code?: string })?.code === "23505";
}

export async function GET() {
  try {
    const [colsCat, colsUsu] = await Promise.all([columnasTabla("categorias"), columnasTabla("usuarios")]);
    const [categorias, localidades, usuarios, areas] = await Promise.all([
      query(
        `SELECT c.id, c.nombre, c.color, c.icono, c.activa, c.subtipo_requerido,
                ${colsCat.has("localidades_excluidas") ? "c.localidades_excluidas" : "'{}'::int[] AS localidades_excluidas"},
                ${colsCat.has("area") ? "c.area" : "''::text AS area"},
                (SELECT COUNT(*)::int FROM reclamos r WHERE r.categoria_id = c.id) AS reclamos_count
         FROM categorias c ORDER BY c.nombre ASC`
      ),
      query(
        `SELECT l.id, l.nombre, l.activa,
                (SELECT COUNT(*)::int FROM reclamos r WHERE r.localidad_id = l.id) AS reclamos_count
         FROM localidades l ORDER BY l.nombre ASC`
      ),
      query(
        `SELECT u.id, u.nombre, u.area, u.activo,
                ${colsUsu.has("rol") ? "u.rol" : "'operario'::text AS rol"},
                ${colsUsu.has("password_hash") ? "(u.password_hash IS NOT NULL)" : "FALSE"} AS tiene_clave,
                (SELECT COUNT(*)::int FROM reclamos r WHERE r.asignado_a = u.id) AS asignados_count
         FROM usuarios u ORDER BY u.nombre ASC`
      ).catch(() => []), // la tabla usuarios puede no existir aún en bases sin migrar
      // Áreas conocidas: de usuarios y categorías (fuente para los selects de derivación)
      query<{ area: string }>(
        `SELECT DISTINCT area FROM (
           SELECT area FROM usuarios WHERE area <> ''
           ${colsCat.has("area") ? "UNION SELECT area FROM categorias WHERE area <> ''" : ""}
         ) t ORDER BY area`
      ).catch(() => []),
    ]);
    return NextResponse.json({ categorias, localidades, usuarios, areas: areas.map((a) => a.area) });
  } catch (error) {
    console.error("GET /api/v1/admin/catalogos", error);
    return NextResponse.json({ error: "No se pudieron cargar los catálogos" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const denegado = await soloAdmin(request);
  if (denegado) return denegado;
  try {
    const body = await request.json();
    const tipo = ["localidad", "categoria", "usuario"].includes(body?.tipo) ? body.tipo : null;
    if (!tipo) return NextResponse.json({ error: "Tipo de catálogo inválido" }, { status: 400 });

    const nombre = String(body?.nombre || "").trim();
    if (nombre.length < 2 || nombre.length > 80) {
      return NextResponse.json({ error: "El nombre debe tener entre 2 y 80 caracteres" }, { status: 400 });
    }

    if (tipo === "usuario") {
      const area = String(body?.area || "").trim().slice(0, 80);
      const password = String(body?.password || "");
      const rol = ["admin", "jefe", "operario"].includes(body?.rol) ? body.rol : "operario";
      if (password && password.length < 6) {
        return NextResponse.json({ error: "La contraseña debe tener al menos 6 caracteres" }, { status: 400 });
      }
      const colsUsu = await columnasTabla("usuarios");
      const conClave = password && colsUsu.has("password_hash");
      const conRol = colsUsu.has("rol");
      await query(
        `INSERT INTO usuarios (nombre, area${conRol ? ", rol" : ""}${conClave ? ", password_hash" : ""})
         VALUES ($1, $2${conRol ? ", $3" : ""}${conClave ? `, $${conRol ? 4 : 3}` : ""})`,
        [nombre, area, ...(conRol ? [rol] : []), ...(conClave ? [hashPassword(password)] : [])]
      );
      await auditar(request, `Operador creado: ${nombre}${area ? ` (${area})` : ""} [${rol}]`);
      return NextResponse.json({ ok: true });
    }

    if (tipo === "localidad") {
      await query(`INSERT INTO localidades (nombre) VALUES ($1)`, [nombre]);
      await auditar(request, `Localidad creada: ${nombre}`);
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
    await auditar(request, `Categoría creada: ${nombre}`);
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
  const denegado = await soloAdmin(request);
  if (denegado) return denegado;
  try {
    const body = await request.json();
    const tipo = ["localidad", "categoria", "usuario"].includes(body?.tipo) ? body.tipo : null;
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
    if (body?.activa !== undefined && tipo !== "usuario") {
      params.push(body.activa === true);
      sets.push(`activa = $${params.length}`);
    }
    if (tipo === "usuario") {
      if (body?.activo !== undefined) {
        params.push(body.activo === true);
        sets.push(`activo = $${params.length}`);
      }
      if (body?.area !== undefined) {
        params.push(String(body.area).trim().slice(0, 80));
        sets.push(`area = $${params.length}`);
      }
      if (body?.rol !== undefined && (await columnasTabla("usuarios")).has("rol")) {
        if (!["admin", "jefe", "operario"].includes(body.rol)) {
          return NextResponse.json({ error: "Rol inválido" }, { status: 400 });
        }
        params.push(body.rol);
        sets.push(`rol = $${params.length}`);
      }
      const password = String(body?.password || "").trim();
      if (password) {
        if (password.length < 6) {
          return NextResponse.json({ error: "La contraseña debe tener al menos 6 caracteres" }, { status: 400 });
        }
        if ((await columnasTabla("usuarios")).has("password_hash")) {
          params.push(hashPassword(password));
          sets.push(`password_hash = $${params.length}`);
        }
      }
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
      if (body?.localidades_excluidas !== undefined) {
        if (!Array.isArray(body.localidades_excluidas) || body.localidades_excluidas.some((x: unknown) => !Number.isInteger(x))) {
          return NextResponse.json({ error: "localidades_excluidas debe ser un arreglo de IDs" }, { status: 400 });
        }
        const colsCat = await columnasTabla("categorias");
        if (colsCat.has("localidades_excluidas")) {
          params.push(body.localidades_excluidas);
          sets.push(`localidades_excluidas = $${params.length}`);
        }
      }
      if (body?.area !== undefined) {
        const colsCat = await columnasTabla("categorias");
        if (colsCat.has("area")) {
          params.push(String(body.area).trim().slice(0, 80));
          sets.push(`area = $${params.length}`);
        }
      }
    }

    if (!sets.length) return NextResponse.json({ error: "Sin cambios" }, { status: 400 });

    params.push(id);
    const tabla = tipo === "localidad" ? "localidades" : tipo === "usuario" ? "usuarios" : "categorias";
    const resultado = await query(
      `UPDATE ${tabla} SET ${sets.join(", ")} WHERE id = $${params.length} RETURNING id`,
      params
    );
    if (!resultado.length) {
      return NextResponse.json({ error: "Elemento no encontrado" }, { status: 404 });
    }
    if (tipo === "usuario" && (body?.activo !== undefined || body?.password)) {
      invalidarUsuarioActivo(id);
    }
    const campos = sets.map((s) => s.split(" = ")[0]).join(", ");
    await auditar(request, `Catálogo ${tipo} #${id} actualizado (${campos})`);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (errorDuplicado(error)) {
      return NextResponse.json({ error: "Ya existe un elemento con ese nombre" }, { status: 409 });
    }
    console.error("PATCH /api/v1/admin/catalogos", error);
    return NextResponse.json({ error: "No se pudo actualizar el elemento" }, { status: 500 });
  }
}
