import { Pool, PoolClient, QueryResultRow } from "pg";

const globalForDb = globalThis as unknown as { pgPool?: Pool };

function getSsl() {
  const url = process.env.DATABASE_URL || "";
  if (!url) return undefined;
  if (/localhost|127\.0\.0\.1/.test(url)) return false;
  return { rejectUnauthorized: false };
}

export function getPool(): Pool {
  if (!process.env.DATABASE_URL) {
    throw new Error("Falta DATABASE_URL. Configurala en .env.local o en las variables del proveedor.");
  }

  if (!globalForDb.pgPool) {
    globalForDb.pgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: getSsl(),
      max: 5,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
    });
  }

  return globalForDb.pgPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const result = await getPool().query<T>(text, params);
  return result.rows;
}

// Caché corta del esquema: permite que la app siga funcionando aunque las
// migraciones nuevas aún no se hayan corrido en la base.
const colsCache = new Map<string, { at: number; cols: Set<string> }>();
let usuariosCache: { at: number; existe: boolean } | null = null;
const CACHE_MS = 60_000;

export async function columnasTabla(
  tabla: "reclamos" | "categorias" | "localidades" | "usuarios" | "adhesiones" | "novedades" | "auditoria"
): Promise<Set<string>> {
  const now = Date.now();
  const hit = colsCache.get(tabla);
  if (hit && now - hit.at < CACHE_MS) return hit.cols;
  const rows = await query<{ column_name: string }>(
    `SELECT column_name FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1`,
    [tabla]
  );
  const cols = new Set(rows.map((r) => r.column_name));
  colsCache.set(tabla, { at: now, cols });
  return cols;
}

export function columnasReclamos(): Promise<Set<string>> {
  return columnasTabla("reclamos");
}

export async function existeTablaUsuarios(): Promise<boolean> {
  const now = Date.now();
  if (usuariosCache && now - usuariosCache.at < CACHE_MS) return usuariosCache.existe;
  const rows = await query<{ existe: boolean }>(
    `SELECT to_regclass('public.usuarios') IS NOT NULL AS existe`
  );
  usuariosCache = { at: now, existe: rows[0]?.existe === true };
  return usuariosCache.existe;
}

// Estado del operador con caché corta: permite revocar sesiones de
// operadores desactivados sin consultar la base en cada request.
const activoCache = new Map<number, { at: number; activo: boolean }>();

export async function usuarioActivo(id: number): Promise<boolean> {
  const hit = activoCache.get(id);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.activo;
  if (!(await existeTablaUsuarios())) return true; // sin tabla no se puede verificar
  const rows = await query<{ activo: boolean }>(
    `SELECT activo FROM usuarios WHERE id = $1`,
    [id]
  ).catch(() => []);
  const activo = rows[0]?.activo === true;
  activoCache.set(id, { at: Date.now(), activo });
  return activo;
}

export function invalidarUsuarioActivo(id: number): void {
  activoCache.delete(id);
}

// Área actual del reclamo. Devuelve null si el reclamo no existe, no tiene
// área o la columna aún no existe en la base (migración pendiente).
export async function areaDeReclamo(id: string): Promise<string | null> {
  if (!(await columnasReclamos()).has("area")) return null;
  const rows = await query<{ area: string | null }>(
    `SELECT area FROM reclamos WHERE id = $1`,
    [id]
  ).catch(() => []);
  return rows[0]?.area || null;
}

export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
