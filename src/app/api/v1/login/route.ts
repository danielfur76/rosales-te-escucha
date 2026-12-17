import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, firmarSesion, leerSesion, type RolAdmin } from "@/lib/adminAuth";
import { columnasTabla, query } from "@/lib/db";
import { verifyPassword } from "@/lib/passwords";

export const dynamic = "force-dynamic";

// Límite anti fuerza-bruta: máx. 10 intentos fallidos por IP por minuto.
const intentosFallidos = new Map<string, { n: number; reset: number }>();
const MAX_INTENTOS = 10;
const VENTANA_MS = 60_000;

function ipDe(request: NextRequest): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

function intentoPermitido(ip: string): boolean {
  const ahora = Date.now();
  const e = intentosFallidos.get(ip);
  if (!e || ahora > e.reset) {
    intentosFallidos.set(ip, { n: 0, reset: ahora + VENTANA_MS });
    return true;
  }
  return e.n < MAX_INTENTOS;
}

function registrarFallo(ip: string) {
  const e = intentosFallidos.get(ip);
  if (e) e.n += 1;
}

function limpiarIntentos(ip: string) {
  intentosFallidos.delete(ip);
}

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
  const ip = ipDe(request);
  if (!intentoPermitido(ip)) {
    return NextResponse.json({ error: "Demasiados intentos — probá de nuevo en un minuto" }, { status: 429 });
  }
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
        registrarFallo(ip);
        return NextResponse.json({ error: "Contraseña incorrecta" }, { status: 401 });
      }
      limpiarIntentos(ip);
      const sesion = { u: null, n: "Administrador", r: "admin" as RolAdmin };
      const res = NextResponse.json({ ok: true, sesion });
      // Sesión firmada con identidad "Administrador" (no la clave maestra)
      setCookieSesion(res, await firmarSesion(sesion));
      return res;
    }

    // Login por operador
    const tieneRol = (await columnasTabla("usuarios")).has("rol");
    const usuarios = await query<{ id: number; nombre: string; area: string; rol: string | null; password_hash: string | null }>(
      `SELECT id, nombre, area, ${tieneRol ? "rol" : "NULL::text AS rol"}, password_hash
       FROM usuarios WHERE id = $1 AND activo = TRUE`,
      [usuarioId]
    );
    const usuario = usuarios[0];
    if (!usuario || !verifyPassword(password, usuario.password_hash)) {
      registrarFallo(ip);
      return NextResponse.json({ error: "Contraseña incorrecta" }, { status: 401 });
    }
    limpiarIntentos(ip);
    const rol: RolAdmin = usuario.rol === "admin" || usuario.rol === "jefe" ? usuario.rol : "operario";
    const sesion = { u: usuario.id, n: usuario.nombre, a: usuario.area, r: rol };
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
