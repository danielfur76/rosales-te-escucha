import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, adminToken, leerSesion } from "@/lib/adminAuth";
import { usuarioActivo } from "@/lib/db";

export const config = {
  matcher: ["/admin", "/admin/:path*", "/api/v1/admin/:path*"],
};

// Rutas exclusivas del administrador (clave maestra): gestión de catálogos,
// exportaciones, reporte mensual y auditoría global.
const API_SOLO_ADMIN = ["/api/v1/admin/export", "/api/v1/admin/reporte", "/api/v1/admin/auditoria"];

function rechazar(request: NextRequest, status = 401) {
  if (request.nextUrl.pathname.startsWith("/api/")) {
    const res = NextResponse.json(
      { error: status === 403 ? "Se requieren permisos de administrador" : "Se requiere autenticación de administrador" },
      { status }
    );
    return res;
  }
  return NextResponse.redirect(new URL("/admin/login", request.url));
}

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (path === "/admin/login") return NextResponse.next();

  const cookie = request.cookies.get(ADMIN_COOKIE)?.value;

  // Sesión firmada (login por operador o clave maestra) o token legacy
  const password = process.env.ADMIN_PASSWORD;
  const sesion = await leerSesion(cookie);
  const legacy = password && cookie && cookie === (await adminToken(password));

  if (!sesion && !legacy) return rechazar(request);

  // Restricciones para sesiones de operador individual
  if (sesion && sesion.u !== null) {
    // Revocación: si el operador fue desactivado, la sesión deja de valer
    if (!(await usuarioActivo(sesion.u))) {
      const res = rechazar(request);
      res.cookies.set(ADMIN_COOKIE, "", { maxAge: 0, path: "/" });
      return res;
    }
    const soloAdmin =
      API_SOLO_ADMIN.some((r) => path.startsWith(r)) ||
      (path.startsWith("/api/v1/admin/catalogos") && request.method !== "GET") ||
      path === "/admin/reporte";
    if (soloAdmin) {
      if (path.startsWith("/api/")) return rechazar(request, 403);
      return NextResponse.redirect(new URL("/admin", request.url));
    }
  }

  return NextResponse.next();
}
