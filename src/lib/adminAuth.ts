export const ADMIN_COOKIE = "rte_admin";
const COOKIE_SALT = "rte_admin_v1";

export type RolAdmin = "admin" | "jefe" | "operario";

export interface SesionAdmin {
  u: number | null; // usuario_id — null para la clave maestra
  n: string; // nombre del operador
  a?: string; // área
  r?: RolAdmin; // rol — ausente en sesiones viejas (u=null → admin, resto → operario)
}

function secret(): string {
  return process.env.AUTH_SECRET || process.env.ADMIN_PASSWORD || "";
}

function b64url(data: Uint8Array): string {
  return Buffer.from(data).toString("base64url");
}

async function hmac(payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return b64url(new Uint8Array(sig));
}

// Cookie de sesión firmada: base64url(payload).base64url(hmac)
export async function firmarSesion(sesion: SesionAdmin): Promise<string> {
  const payload = b64url(new TextEncoder().encode(JSON.stringify(sesion)));
  return `${payload}.${await hmac(payload)}`;
}

export async function leerSesion(token: string | undefined): Promise<SesionAdmin | null> {
  if (!token || !secret()) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig || sig !== (await hmac(payload))) return null;
  try {
    const sesion = JSON.parse(Buffer.from(payload, "base64url").toString()) as SesionAdmin;
    return typeof sesion?.n === "string" ? sesion : null;
  } catch {
    return null;
  }
}

// Rol efectivo de la sesión. La clave maestra (u: null) siempre es admin;
// sesiones viejas sin rol se tratan como operario.
export function rolSesion(sesion: SesionAdmin | null): RolAdmin {
  if (!sesion) return "operario";
  if (sesion.u === null) return "admin";
  if (sesion.r === "admin" || sesion.r === "jefe") return sesion.r;
  return "operario";
}

// Sesión con permisos de administración total: clave maestra o usuario con rol admin.
export function esSesionAdministrador(sesion: SesionAdmin | null): boolean {
  return rolSesion(sesion) === "admin";
}

// True si la cookie es una sesión sin permisos de administración.
export async function esSesionOperador(cookie: string | undefined): Promise<boolean> {
  const sesion = await leerSesion(cookie);
  return sesion !== null && !esSesionAdministrador(sesion);
}

// Sesión efectiva del request: la firmada, o una sesión admin sintética si
// la cookie es el token legacy de clave maestra emitido antes del login por operador.
export async function sesionEfectiva(cookie: string | undefined): Promise<SesionAdmin | null> {
  const sesion = await leerSesion(cookie);
  if (sesion) return sesion;
  const password = process.env.ADMIN_PASSWORD;
  if (password && cookie && cookie === (await adminToken(password))) {
    return { u: null, n: "Administrador", r: "admin" };
  }
  return null;
}

// --- Permisos por área ---
// Regla: ver todo, tocar lo propio. Un reclamo sin área asignada puede
// operarlo cualquier operador (transición suave hasta configurar áreas).

export function puedeOperarReclamo(sesion: SesionAdmin | null, areaReclamo: string | null): boolean {
  if (esSesionAdministrador(sesion)) return true;
  if (!areaReclamo) return true;
  return sesion?.a === areaReclamo;
}

// Asignar a operarios: admin siempre; jefe solo reclamos de su área.
export function puedeAsignarReclamo(sesion: SesionAdmin | null, areaReclamo: string | null): boolean {
  if (esSesionAdministrador(sesion)) return true;
  return rolSesion(sesion) === "jefe" && !!areaReclamo && sesion?.a === areaReclamo;
}

// Derivar (cambiar el área del reclamo): admin siempre; jefe si el reclamo
// está en su área o todavía sin área.
export function puedeDerivarReclamo(sesion: SesionAdmin | null, areaReclamo: string | null): boolean {
  if (esSesionAdministrador(sesion)) return true;
  return rolSesion(sesion) === "jefe" && (!areaReclamo || sesion?.a === areaReclamo);
}

// Nombre del operador de la sesión firmada; cae al valor del body si no hay sesión.
export async function operadorDesdeSesion(
  cookie: string | undefined,
  fallback?: string
): Promise<string> {
  const sesion = await leerSesion(cookie);
  return sesion?.n || fallback || "admin";
}

// Token legacy (clave maestra sin operador) — se mantiene para no desloguear
// sesiones activas emitidas antes del login por operador.
export async function adminToken(password: string): Promise<string> {
  const data = new TextEncoder().encode(`${password}:${COOKIE_SALT}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
