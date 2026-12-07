import { NextRequest, NextResponse } from "next/server";

export const config = {
  matcher: ["/admin", "/admin/:path*", "/api/v1/admin/:path*"],
};

function unauthorized() {
  return new NextResponse("Se requiere autenticación de administrador", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Denunciar Admin", charset="UTF-8"' },
  });
}

export function proxy(request: NextRequest) {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) return unauthorized();

  const header = request.headers.get("authorization") || "";
  if (!header.startsWith("Basic ")) return unauthorized();

  try {
    const decoded = atob(header.slice(6));
    const separator = decoded.indexOf(":");
    const userPassword = separator >= 0 ? decoded.slice(separator + 1) : decoded;
    if (userPassword !== password) return unauthorized();
  } catch {
    return unauthorized();
  }

  return NextResponse.next();
}
