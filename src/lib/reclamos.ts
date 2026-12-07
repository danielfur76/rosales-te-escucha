import { ESTADOS_RECLAMO, type EstadoReclamo } from "@/lib/catalogos";

export { ESTADOS_RECLAMO };
export type { EstadoReclamo };

export function esEstadoReclamo(valor: unknown): valor is EstadoReclamo {
  return typeof valor === "string" && ESTADOS_RECLAMO.includes(valor as EstadoReclamo);
}

export function prioridadPorAdhesiones(adhesiones: number): number {
  if (adhesiones >= 7) return 4;
  if (adhesiones >= 3) return 3;
  if (adhesiones >= 1) return 2;
  return 1;
}

export function prioridadLabel(prioridad: number): string {
  switch (prioridad) {
    case 4:
      return "Crítica";
    case 3:
      return "Alta";
    case 2:
      return "Media";
    default:
      return "Baja";
  }
}

export function coordenadasValidas(lat: unknown, lon: unknown): lat is number {
  return (
    typeof lat === "number" &&
    typeof lon === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

export function parseBbox(valor: string | null) {
  if (!valor) return null;
  const partes = valor.split(",").map(Number);
  if (partes.length !== 4 || partes.some((n) => !Number.isFinite(n))) return null;
  const [minLon, minLat, maxLon, maxLat] = partes;
  if (minLon >= maxLon || minLat >= maxLat) return null;
  if (minLon < -180 || maxLon > 180 || minLat < -90 || maxLat > 90) return null;
  return { minLon, minLat, maxLon, maxLat };
}
