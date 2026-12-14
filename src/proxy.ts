import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, adminToken, leerSesion } from "@/lib/adminAuth";

export const config = {
  matcher: ["/admin", "/admin/:path*", "/api/v1/admin/:path*"],
};

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (path === "/admin/login") return NextResponse.next();

  const cookie = request.cookies.get(ADMIN_COOKIE)?.value;

  // Sesión firmada (login por operador o clave maestra) o token legacy
  const password = process.env.ADMIN_PASSWORD;
  const sesion = await leerSesion(cookie);
  const legacy = password && cookie && cookie === (await adminToken(password));

  if (sesion || legacy) return NextResponse.next();

  if (path.startsWith("/api/")) {
    return NextResponse.json({ error: "Se requiere autenticación de administrador" }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/admin/login", request.url));
}
