"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { estadoLabel } from "@/lib/client";

interface Datos {
  historicos: { total: number; resueltos: number; abiertos: number; adhesiones: number };
  mes_actual: { recibidos: number; resueltos: number; promedio_dias: number | null };
  por_categoria: { categoria: string; color: string; total: number }[];
  por_localidad: { localidad: string; total: number }[];
  por_estado: { estado: string; total: number }[];
}

const MES_LARGO = new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric" });

export default function TransparenciaPage() {
  const [data, setData] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    fetch("/api/v1/transparencia", { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Error");
        if (activo) setData(json);
      })
      .catch(() => {
        if (activo) setError("No se pudieron cargar las estadísticas");
      });
    return () => {
      activo = false;
    };
  }, []);

  const nombreMes = MES_LARGO.format(new Date());
  const tasaResolucion = data?.historicos.total
    ? Math.round((data.historicos.resueltos / data.historicos.total) * 100)
    : 0;

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6">
      <div className="mx-auto max-w-4xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/" className="text-sm font-medium text-rosales hover:underline">← Volver al mapa</Link>
            <h1 className="mt-1 text-2xl font-bold">Transparencia en reclamos</h1>
            <p className="text-sm capitalize text-slate-500">Municipio de Coronel Rosales · {nombreMes}</p>
          </div>
          <Link href="/" className="rounded-lg bg-rosales px-4 py-2 text-sm font-semibold text-white hover:bg-rosales-dark">
            Hacé tu reclamo
          </Link>
        </div>

        {error && <div className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</div>}
        {!data && !error && <div className="p-8 text-center text-sm text-slate-500">Cargando estadísticas…</div>}

        {data && (
          <>
            <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-500">Este mes</h2>
            <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Reclamos recibidos", valor: data.mes_actual.recibidos },
                { label: "Resueltos", valor: data.mes_actual.resueltos },
                { label: "Tiempo prom. respuesta", valor: data.mes_actual.promedio_dias == null ? "—" : `${data.mes_actual.promedio_dias.toFixed(1)} días` },
                { label: "Adhesiones vecinales", valor: data.historicos.adhesiones },
              ].map((k) => (
                <div key={k.label} className="rounded-2xl border bg-white p-4">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">{k.label}</div>
                  <div className="mt-1 text-2xl font-bold text-slate-900">{k.valor}</div>
                </div>
              ))}
            </div>

            <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-500">Totales históricos</h2>
            <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Reclamos totales", valor: data.historicos.total },
                { label: "Resueltos", valor: `${data.historicos.resueltos} (${tasaResolucion}%)` },
                { label: "En gestión", valor: data.historicos.abiertos },
                { label: "Adhesiones totales", valor: data.historicos.adhesiones },
              ].map((k) => (
                <div key={k.label} className="rounded-2xl border bg-white p-4">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">{k.label}</div>
                  <div className="mt-1 text-2xl font-bold text-slate-900">{k.valor}</div>
                </div>
              ))}
            </div>

            {data.por_estado.length > 0 && (
              <div className="mb-5 flex flex-wrap gap-2">
                {data.por_estado.map((e) => (
                  <span key={e.estado} className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600 shadow-sm">
                    {estadoLabel(e.estado)}: {e.total}
                  </span>
                ))}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <section className="rounded-2xl border bg-white p-4">
                <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">Más reportado este mes</h2>
                {data.por_categoria.map((c) => (
                  <div key={c.categoria} className="flex items-center justify-between border-b py-1.5 text-sm last:border-0">
                    <span>
                      <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                      {c.categoria}
                    </span>
                    <span className="font-semibold">{c.total}</span>
                  </div>
                ))}
                {!data.por_categoria.length && <p className="text-sm text-slate-400">Sin reclamos este mes.</p>}
              </section>

              <section className="rounded-2xl border bg-white p-4">
                <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">Por localidad este mes</h2>
                {data.por_localidad.map((l) => (
                  <div key={l.localidad} className="flex items-center justify-between border-b py-1.5 text-sm last:border-0">
                    <span>{l.localidad}</span>
                    <span className="font-semibold">{l.total}</span>
                  </div>
                ))}
                {!data.por_localidad.length && <p className="text-sm text-slate-400">Sin reclamos este mes.</p>}
              </section>
            </div>

            <p className="mt-6 text-center text-xs text-slate-400">
              Datos actualizados en tiempo real · Rosales Te Escucha · Municipio de Coronel Rosales
            </p>
          </>
        )}
      </div>
    </main>
  );
}
