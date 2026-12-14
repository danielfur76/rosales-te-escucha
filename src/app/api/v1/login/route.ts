import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, firmarSesion, leerSesion } from "@/lib/adminAuth";
import { columnasTabla, query } from "@/lib/db";
import { verifyPassword } from "@/lib/passwords";

export const dynamic = "force-dynamic";

function setCookieSesion(res: NextResponse, token: string) {
  res.cookies.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
  });
}

// GET: operadores activos para el select del login + sesión vigente (si hay)
export async function GET(request: NextRequest) {
  try {
    const [sesion, cols] = await Promise.all([
      leerSesion(request.cookies.get(ADMIN_COOKIE)?.value),
      columnasTabla("usuarios"),
    ]);
    let usuarios: { id: number; nombre: string; area: string }[] = [];
    if (cols.has("password_hash")) {
      usuarios = await query<{ id: number; nombre: string; area: string }>(
        `SELECT id, nombre, area FROM usuarios WHERE activo = TRUE AND password_hash IS NOT NULL ORDER BY nombre`
      );
    }
    return NextResponse.json({ usuarios, sesion });
  } catch (error) {
    console.error("GET /api/v1/login", error);
    return NextResponse.json({ usuarios: [], sesion: null });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const password = typeof body?.password === "string" ? body.password : "";
    const usuarioId = body?.usuario_id == null ? null : Number(body.usuario_id);
    if (!password) {
      return NextResponse.json({ error: "Ingresá la contraseña" }, { status: 400 });
    }

    // Clave maestra del municipio (ADMIN_PASSWORD) — operador "Administrador"
    if (usuarioId === null || usuarioId === 0) {
      const expected = process.env.ADMIN_PASSWORD;
      if (!expected || password !== expected) {
        return NextResponse.json({ error: "Contraseña incorrecta" }, { status: 401 });
      }
      const res = NextResponse.json({ ok: true, sesion: { u: null, n: "Administrador" } });
      // Sesión firmada con identidad "Administrador" (no la clave maestra)
      setCookieSesion(res, await firmarSesion({ u: null, n: "Administrador" }));
      return res;
    }

    // Login por operador
    const usuarios = await query<{ id: number; nombre: string; area: string; password_hash: string | null }>(
      `SELECT id, nombre, area, password_hash FROM usuarios WHERE id = $1 AND activo = TRUE`,
      [usuarioId]
    );
    const usuario = usuarios[0];
    if (!usuario || !verifyPassword(password, usuario.password_hash)) {
      return NextResponse.json({ error: "Contraseña incorrecta" }, { status: 401 });
    }
    const sesion = { u: usuario.id, n: usuario.nombre, a: usuario.area };
    const res = NextResponse.json({ ok: true, sesion });
    setCookieSesion(res, await firmarSesion(sesion));
    return res;
  } catch {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, "", { httpOnly: true, maxAge: 0, path: "/" });
  return res;
}
