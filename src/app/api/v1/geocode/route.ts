import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { POLIGONO_ROSALES, puntoEnPoligono } from "@/lib/catalogos";
import type { ResultadoGeocodificacion } from "@/types";

export const dynamic = "force-dynamic";

function displayName(properties: Record<string, unknown>) {
  const partes = [
    properties.name,
    properties.street,
    properties.district,
    properties.city,
  ]
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map((v) => v.trim());
  return [...new Set(partes)].join(", ") || "Ubicación encontrada";
}

async function fetchNominatim(q: string): Promise<ResultadoGeocodificacion[]> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", q);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "8");
  url.searchParams.set("countrycodes", "ar");
  url.searchParams.set("addressdetails", "1");
  const lons = POLIGONO_ROSALES.map((p) => p[1]);
  const lats = POLIGONO_ROSALES.map((p) => p[0]);
  url.searchParams.set(
    "viewbox",
    `${Math.min(...lons)},${Math.max(...lats)},${Math.max(...lons)},${Math.min(...lats)}`
  );
  url.searchParams.set("bounded", "1");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "RosalesTeEscucha/1.0 (Coronel Rosales, Buenos Aires)",
      },
      signal: controller.signal,
      next: { revalidate: 0 },
    });
    if (!response.ok) throw new Error(`Nominatim respondió ${response.status}`);

    const data = (await response.json()) as Array<{
      lat?: string;
      lon?: string;
      display_name?: string;
      address?: Record<string, unknown>;
    }>;
    return (Array.isArray(data) ? data : [])
      .map((item): ResultadoGeocodificacion | null => {
        const lat = Number(item.lat);
        const lon = Number(item.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || !item.display_name) return null;
        const addr = item.address || {};
        const barrio = [addr.neighbourhood, addr.suburb, addr.city_district, addr.quarter, addr.residential]
          .find((v): v is string => typeof v === "string" && v.trim().length > 0) || null;
        const partes = item.display_name
          .split(",")
          .map((s) => s.trim())
          .filter(
            (s) =>
              s.length > 0 &&
              !/partido de coronel/i.test(s) &&
              !/^(provincia de )?buenos aires$/i.test(s) &&
              !/^argentina$/i.test(s) &&
              !/^b?\d{4,8}$/i.test(s)
          );
        return { display_name: partes.slice(0, 3).join(", ") || item.display_name, lat, lon, barrio };
      })
      .filter((resultado): resultado is ResultadoGeocodificacion => resultado !== null)
      .slice(0, 5);
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchNominatimReverse(lat: number, lon: number): Promise<ResultadoGeocodificacion | null> {
  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lon));
  url.searchParams.set("format", "json");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("zoom", "18");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "RosalesTeEscucha/1.0 (Coronel Rosales, Buenos Aires)",
      },
      signal: controller.signal,
      next: { revalidate: 0 },
    });
    if (!response.ok) throw new Error(`Nominatim reverse respondió ${response.status}`);

    const data = (await response.json()) as {
      display_name?: string;
      address?: Record<string, unknown>;
    };
    if (!data.display_name) return null;
    const addr = data.address || {};
    const barrio = [addr.neighbourhood, addr.suburb, addr.city_district, addr.quarter, addr.residential]
      .find((v): v is string => typeof v === "string" && v.trim().length > 0) || null;
    return { display_name: data.display_name, lat, lon, barrio };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchPhoton(q: string): Promise<ResultadoGeocodificacion[]> {
  const url = new URL("https://photon.komoot.io/api/");
  url.searchParams.set("q", q);
  url.searchParams.set("limit", "5");
  url.searchParams.set("lat", process.env.NEXT_PUBLIC_DEFAULT_LAT || "-38.8805");
  url.searchParams.set("lon", process.env.NEXT_PUBLIC_DEFAULT_LON || "-62.07503");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
      next: { revalidate: 0 },
    });
    if (!response.ok) throw new Error(`Photon respondió ${response.status}`);

    const data = (await response.json()) as {
      features?: Array<{
        geometry?: { coordinates?: unknown };
        properties?: Record<string, unknown>;
      }>;
    };
    const features = Array.isArray(data?.features) ? data.features : [];
    return features
      .map((feature) => {
        const coords = feature?.geometry?.coordinates;
        if (!Array.isArray(coords) || coords.length < 2) return null;
        const lon = Number(coords[0]);
        const lat = Number(coords[1]);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
        return {
          display_name: displayName(feature.properties || {}),
          lat,
          lon,
        };
      })
      .filter((resultado): resultado is ResultadoGeocodificacion => resultado !== null)
      .slice(0, 5);
  } finally {
    clearTimeout(timeout);
  }
}

export async function GET(request: NextRequest) {
  try {
    const params = new URL(request.url).searchParams;
    const lat = Number(params.get("lat"));
    const lon = Number(params.get("lon"));
    if (params.has("lat") && params.has("lon")) {
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
        return NextResponse.json({ resultado: null });
      }
      try {
        const resultado = await fetchNominatimReverse(lat, lon);
        return NextResponse.json({ resultado });
      } catch (reverseError) {
        console.warn("Reverse geocode falló:", reverseError);
        return NextResponse.json({ resultado: null });
      }
    }

    const q = (params.get("q") || "").trim();
    if (q.length < 3 || q.length > 200) {
      return NextResponse.json({ resultados: [] });
    }

    try {
      const cached = await query<ResultadoGeocodificacion & { rank: number }>(
        `SELECT lat::float8 AS lat, lon::float8 AS lon, display_name, rank
         FROM geocoding_cache
         WHERE lower(trim(query)) = lower(trim($1))
         ORDER BY rank ASC
         LIMIT 5`,
        [q]
      );

      if (cached.length) {
        const filtrados = cached.filter((r) => puntoEnPoligono(r.lat, r.lon));
        if (filtrados.length) {
          return NextResponse.json({ resultados: filtrados.slice(0, 5) });
        }
      }
    } catch (cacheError) {
      console.warn("geocoding_cache no disponible, usando Photon directo:", cacheError);
    }

    let resultados: ResultadoGeocodificacion[] = [];
    try {
      resultados = await fetchNominatim(q);
    } catch (nominatimError) {
      console.warn("Nominatim falló, probando Photon:", nominatimError);
      resultados = await fetchPhoton(q);
    }
    resultados = resultados
      .filter((r) => puntoEnPoligono(r.lat, r.lon))
      .filter((r, i, arr) => arr.findIndex((x) => x.display_name === r.display_name) === i)
      .slice(0, 5);
    if (resultados.length) {
      try {
        const values = resultados
          .map((_, i) => `($1, $${i * 4 + 2}, $${i * 4 + 3}, $${i * 4 + 4}, $${i * 4 + 5})`)
          .join(", ");
        const params: unknown[] = [q];
        resultados.forEach((r, i) => params.push(r.lat, r.lon, r.display_name, i));
        await query(
          `INSERT INTO geocoding_cache (query, lat, lon, display_name, rank)
           VALUES ${values}
           ON CONFLICT (query_key, lat, lon) DO NOTHING`,
          params
        );
      } catch (cacheError) {
        console.warn("No se pudo guardar en geocoding_cache:", cacheError);
      }
    }

    return NextResponse.json({ resultados });
  } catch (error) {
    console.error("GET /api/v1/geocode", error);
    return NextResponse.json({ error: "No se pudo geocodificar la búsqueda" }, { status: 502 });
  }
}
