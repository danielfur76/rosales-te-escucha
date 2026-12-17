import { NextRequest, NextResponse } from "next/server";
import { columnasReclamos, columnasTabla, query, withTransaction } from "@/lib/db";
import { puntoEnPoligono } from "@/lib/catalogos";
import {
  coordenadasValidas,
  esEstadoReclamo,
  parseBbox,
  prioridadPorAdhesiones,
} from "@/lib/reclamos";
import type { Reclamo } from "@/types";

export const dynamic = "force-dynamic";

const SELECT_RECLAMOS_MAPA = `
  SELECT
    r.id,
    r.codigo,
    r.categoria_id,
    r.titulo,
    ''::text AS descripcion,
    r.estado,
    r.prioridad,
    r.lat::float8 AS lat,
    r.lon::float8 AS lon,
    NULL::text AS direccion,
    NULL::text AS foto_url,
    r.adhesiones_count,
    r.localidad_id,
    NULL::text AS barrio,
    NULL::text AS subtipo,
    NULL::text AS respuesta_publica,
    r.created_at,
    r.updated_at,
    json_build_object(
      'id', c.id,
      'nombre', c.nombre,
      'color', c.color,
      'icono', c.icono,
      'activa', c.activa,
      'subtipo_requerido', c.subtipo_requerido
    ) AS categoria,
    CASE WHEN l.id IS NULL THEN NULL ELSE json_build_object('id', l.id, 'nombre', l.nombre, 'activa', l.activa) END AS localidad
  FROM reclamos r
  JOIN categorias c ON c.id = r.categoria_id
  LEFT JOIN localidades l ON l.id = r.localidad_id`;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const bbox = parseBbox(searchParams.get("bbox"));
    if (!bbox) {
      return NextResponse.json({ error: "Parámetro bbox inválido. Usá minLon,minLat,maxLon,maxLat" }, { status: 400 });
    }

    const categoriaParam = searchParams.get("categoria");
    const categoriaId = categoriaParam ? Number(categoriaParam) : null;
    if (categoriaParam && (!Number.isInteger(categoriaId) || categoriaId! <= 0)) {
      return NextResponse.json({ error: "Categoría inválida" }, { status: 400 });
    }

    const estadoParam = searchParams.get("estado");
    if (estadoParam && !esEstadoReclamo(estadoParam)) {
      return NextResponse.json({ error: "Estado inválido" }, { status: 400 });
    }

    const localidadParam = searchParams.get("localidad");
    const localidadId = localidadParam ? Number(localidadParam) : null;
    if (localidadParam && (!Number.isInteger(localidadId) || localidadId! <= 0)) {
      return NextResponse.json({ error: "Localidad inválida" }, { status: 400 });
    }

    const reclamos = await query<Reclamo>(
      `${SELECT_RECLAMOS_MAPA}
      WHERE r.geom && ST_MakeEnvelope($1, $2, $3, $4, 4326)
        AND ($5::INTEGER IS NULL OR r.categoria_id = $5)
        AND ($6::estado_reclamo IS NULL OR r.estado = $6::estado_reclamo)
        AND ($7::INTEGER IS NULL OR r.localidad_id = $7)
      ORDER BY r.created_at DESC
      LIMIT 500`,
      [bbox.minLon, bbox.minLat, bbox.maxLon, bbox.maxLat, categoriaId, estadoParam, localidadId]
    );

    return NextResponse.json({ reclamos });
  } catch (error) {
    console.error("GET /api/v1/reclamos", error);
    return NextResponse.json({ error: "No se pudieron cargar los reclamos" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      categoria_id,
      titulo,
      descripcion = "",
      lat,
      lon,
      direccion = null,
      foto_url = null,
      fotos = [],
      localidad_id = null,
      barrio = null,
      subtipo = null,
      email = null,
      session_id = null,
      website = null,
    } = body || {};

    if (website) {
      return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
    }

    if (!Number.isInteger(categoria_id) || categoria_id <= 0) {
      return NextResponse.json({ error: "Seleccioná una categoría válida" }, { status: 400 });
    }
    if (typeof titulo !== "string" || titulo.trim().length < 5 || titulo.trim().length > 140) {
      return NextResponse.json({ error: "El título debe tener entre 5 y 140 caracteres" }, { status: 400 });
    }
    if (typeof descripcion !== "string" || descripcion.length > 2000) {
      return NextResponse.json({ error: "La descripción no puede superar 2000 caracteres" }, { status: 400 });
    }
    if (!coordenadasValidas(lat, lon)) {
      return NextResponse.json({ error: "Coordenadas inválidas" }, { status: 400 });
    }
    if (!puntoEnPoligono(Number(lat), Number(lon))) {
      return NextResponse.json({ error: "El punto está fuera del Municipio de Coronel Rosales" }, { status: 400 });
    }
    if (foto_url !== null && (typeof foto_url !== "string" || foto_url.length > 700000)) {
      return NextResponse.json({ error: "La foto no es válida o supera el tamaño permitido" }, { status: 400 });
    }
    if (direccion !== null && (typeof direccion !== "string" || direccion.length > 300)) {
      return NextResponse.json({ error: "La dirección no es válida" }, { status: 400 });
    }
    if (localidad_id !== null && (!Number.isInteger(localidad_id) || localidad_id <= 0)) {
      return NextResponse.json({ error: "Localidad inválida" }, { status: 400 });
    }
    if (barrio !== null && (typeof barrio !== "string" || barrio.length > 120)) {
      return NextResponse.json({ error: "El barrio no es válido" }, { status: 400 });
    }
    if (subtipo !== null && (typeof subtipo !== "string" || subtipo.length > 160)) {
      return NextResponse.json({ error: "El subtipo no es válido" }, { status: 400 });
    }
    if (!Array.isArray(fotos) || fotos.length > 6 || fotos.some((f) => typeof f !== "string" || f.length > 700000)) {
      return NextResponse.json({ error: "Las fotos no son válidas (máximo 6)" }, { status: 400 });
    }
    if (email !== null && (typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))) {
      return NextResponse.json({ error: "El email no es válido" }, { status: 400 });
    }

    if (session_id) {
      const recientes = await query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM reclamos r
         JOIN adhesiones a ON a.reclamo_id = r.id
         WHERE a.session_id = $1 AND a.nombre = 'Autor del reclamo'
           AND r.created_at > NOW() - INTERVAL '1 hour'`,
        [String(session_id)]
      );
      if (recientes.length && recientes[0].count >= 5) {
        return NextResponse.json(
          { error: "Demasiados reclamos en poco tiempo. Intentá de nuevo en una hora." },
          { status: 429 }
        );
      }
    }

    const reclamo = await withTransaction(async (client) => {
      const colsCat = await columnasTabla("categorias");
      const categoria = await client.query<{ subtipo_requerido: boolean; nombre: string; area: string }>(
        `SELECT subtipo_requerido, nombre,
                ${colsCat.has("area") ? "area" : "''::text AS area"}
         FROM categorias WHERE id = $1 AND activa = TRUE`,
        [categoria_id]
      );
      if (!categoria.rows.length) throw new Error("categoria_invalida");

      // Categorías que no aplican en la localidad elegida (ej: cloacas en Pehuen Co)
      if (localidad_id !== null) {
        if (colsCat.has("localidades_excluidas")) {
          const excl = await client.query<{ ok: boolean }>(
            `SELECT NOT ($2::int = ANY(COALESCE(localidades_excluidas, '{}'))) AS ok
             FROM categorias WHERE id = $1`,
            [categoria_id, localidad_id]
          );
          if (excl.rows.length && !excl.rows[0].ok) throw new Error("categoria_no_aplica_localidad");
        }
      }

      const subtipoFinal = subtipo?.trim() || null;
      if (categoria.rows[0].subtipo_requerido && !subtipoFinal) {
        throw new Error("subtipo_requerido");
      }

      const urlsFotos = [...new Set([foto_url, ...(fotos || [])].filter((u): u is string => typeof u === "string" && u.length > 0))];

      const cols = await columnasReclamos();
      const campos = [
        "categoria_id", "titulo", "descripcion", "lat", "lon", "direccion",
        "foto_url", "localidad_id", "barrio", "subtipo",
      ];
      const params: unknown[] = [
        categoria_id,
        titulo.trim(),
        descripcion.trim(),
        lat,
        lon,
        direccion?.trim() || null,
        urlsFotos[0] || null,
        localidad_id,
        barrio?.trim() || null,
        subtipoFinal,
      ];
      if (cols.has("email")) {
        campos.push("email");
        params.push(email?.trim().toLowerCase() || null);
      }
      // El reclamo nace en el área responsable de su categoría (si está configurada)
      if (cols.has("area")) {
        campos.push("area");
        params.push(categoria.rows[0].area || null);
      }
      campos.push("prioridad");
      params.push(prioridadPorAdhesiones(0));
      const insertCols = campos.join(", ");
      const placeholders = `(${campos.map((_, i) => `$${i + 1}`).join(", ")})`;

      const inserted = await client.query<Reclamo>(
        `INSERT INTO reclamos (${insertCols}) VALUES ${placeholders}
        RETURNING
          id, codigo, categoria_id, titulo, descripcion, estado, prioridad,
          lat::float8 AS lat, lon::float8 AS lon, direccion, foto_url,
          adhesiones_count, localidad_id, barrio, subtipo, respuesta_publica,
          created_at, updated_at`,
        params
      );

      const nuevo = inserted.rows[0];

      if (urlsFotos.length) {
        const values = urlsFotos
          .map((_, i) => `($1, $${i + 2}, $${urlsFotos.length + 2 + i})`)
          .join(", ");
        const params: unknown[] = [nuevo.id, ...urlsFotos, ...urlsFotos.map((_, i) => i)];
        await client.query(
          `INSERT INTO reclamo_fotos (reclamo_id, url, orden) VALUES ${values}`,
          params
        );
      }

      await client.query(
        `INSERT INTO historial_estados (reclamo_id, estado, nota)
         VALUES ($1, 'recibido', 'Reclamo creado desde la app')`,
        [nuevo.id]
      );

      if (session_id) {
        await client.query(
          `INSERT INTO adhesiones (reclamo_id, session_id, nombre)
           VALUES ($1, $2, 'Autor del reclamo')
           ON CONFLICT (reclamo_id, session_id) DO NOTHING`,
          [nuevo.id, String(session_id)]
        );
        await client.query(
          `UPDATE reclamos SET adhesiones_count = adhesiones_count + 1, prioridad = $2 WHERE id = $1`,
          [nuevo.id, prioridadPorAdhesiones(1)]
        );
        nuevo.adhesiones_count = 1;
        nuevo.prioridad = prioridadPorAdhesiones(1);
      }

      return nuevo;
    });

    return NextResponse.json({ reclamo }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "categoria_invalida") {
      return NextResponse.json({ error: "La categoría seleccionada no es válida" }, { status: 400 });
    }
    if (message === "subtipo_requerido") {
      return NextResponse.json({ error: "Este reclamo requiere especificar el tipo de infracción" }, { status: 400 });
    }
    if (message === "categoria_no_aplica_localidad") {
      return NextResponse.json({ error: "Esa categoría no aplica en la localidad del punto marcado" }, { status: 400 });
    }
    console.error("POST /api/v1/reclamos", error);
    return NextResponse.json({ error: "No se pudo crear el reclamo" }, { status: 500 });
  }
}
