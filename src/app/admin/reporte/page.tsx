"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { estadoLabel } from "@/lib/client";

interface Reporte {
  mes: string;
  totales: { recibidos: number; pendientes_mes: number; adhesiones_mes: number };
  resueltos: { resueltos: number; promedio_dias: number | null };
  por_categoria: { categoria: string; color: string; total: number }[];
  por_localidad: { localidad: string; total: number }[];
  por_estado: { estado: string; total: number }[];
}

const MES_LARGO = new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric" });

export default function ReportePage() {
  const router = useRouter();
  const [mes, setMes] = useState(() => {
    const ahora = new Date();
    return `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}`;
  });
  const [data, setData] = useState<Reporte | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/admin/reporte?mes=${mes}`, { cache: "no-store" });
      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "No se pudo generar el reporte");
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error generando el reporte");
    } finally {
      setCargando(false);
    }
  }, [mes, router]);

  useEffect(() => {
    const timeout = window.setTimeout(cargar, 200);
    return () => window.clearTimeout(timeout);
  }, [cargar]);

  const [anio, mm] = mes.split("-");
  const ultimoDia = new Date(Number(anio), Number(mm), 0).getDate();
  const nombreMes = MES_LARGO.format(new Date(Number(anio), Number(mm) - 1, 1));
  const csvUrl = `/api/v1/admin/export?format=csv&desde=${mes}-01&hasta=${mes}-${String(ultimoDia).padStart(2, "0")}`;

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 print:bg-white print:p-0">
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white; }
          .reporte { box-shadow: none !important; border: none !important; }
        }
      `}</style>
      <div className="mx-auto max-w-4xl">
        <div className="no-print mb-4 flex flex-wrap items-center gap-2">
          <Link href="/admin" className="rounded-lg border bg-white px-3 py-2 text-sm font-medium">← Panel</Link>
          <input
            type="month"
            className="rounded-lg border bg-white px-3 py-2 text-sm text-slate-900"
            value={mes}
            onChange={(e) => setMes(e.target.value)}
          />
          <button
            className="rounded-lg bg-rosales px-4 py-2 text-sm font-semibold text-white"
            onClick={() => window.print()}
            disabled={!data}
          >
            Imprimir / Guardar PDF
          </button>
          <a className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white" href={csvUrl}>
            CSV del mes
          </a>
        </div>

        {error && <div className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</div>}
        {cargando && <div className="p-6 text-center text-sm text-slate-500">Generando reporte…</div>}

        {data && !cargando && (
          <div className="reporte rounded-2xl border bg-white p-8 shadow-sm">
            <div className="border-b-4 border-rosales pb-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-rosales">Rosales Te Escucha</p>
              <h1 className="mt-1 text-3xl font-bold text-slate-900">Reporte mensual de reclamos</h1>
              <p className="mt-1 text-lg capitalize text-slate-600">{nombreMes}</p>
              <p className="mt-0.5 text-xs text-slate-400">
                Generado el {new Date().toLocaleDateString("es-AR", { dateStyle: "long" })}
              </p>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { label: "Recibidos", valor: data.totales.recibidos },
                { label: "Resueltos en el mes", valor: data.resueltos.resueltos },
                { label: "Tiempo prom. resolución", valor: data.resueltos.promedio_dias == null ? "—" : `${data.resueltos.promedio_dias.toFixed(1)} días` },
                { label: "Adhesiones vecinales", valor: data.totales.adhesiones_mes },
              ].map((k) => (
                <div key={k.label} className="rounded-xl border bg-slate-50 p-4">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">{k.label}</div>
                  <div className="mt-1 text-2xl font-bold text-slate-900">{k.valor}</div>
                </div>
              ))}
            </div>

            <p className="mt-4 text-sm text-slate-600">
              De los {data.totales.recibidos} reclamos recibidos en {nombreMes}, quedan {data.totales.pendientes_mes} pendientes de resolución.
            </p>

            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <section>
                <h2 className="mb-2 border-b pb-1 text-sm font-bold uppercase tracking-wide text-slate-700">Por categoría</h2>
                <table className="w-full text-sm">
                  <tbody>
                    {data.por_categoria.map((c) => (
                      <tr key={c.categoria} className="border-b last:border-0">
                        <td className="py-1.5">
                          <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                          {c.categoria}
                        </td>
                        <td className="py-1.5 text-right font-semibold">{c.total}</td>
                      </tr>
                    ))}
                    {!data.por_categoria.length && <tr><td className="py-2 text-slate-400">Sin reclamos en el mes.</td></tr>}
                  </tbody>
                </table>
              </section>

              <section>
                <h2 className="mb-2 border-b pb-1 text-sm font-bold uppercase tracking-wide text-slate-700">Por localidad</h2>
                <table className="w-full text-sm">
                  <tbody>
                    {data.por_localidad.map((l) => (
                      <tr key={l.localidad} className="border-b last:border-0">
                        <td className="py-1.5">{l.localidad}</td>
                        <td className="py-1.5 text-right font-semibold">{l.total}</td>
                      </tr>
                    ))}
                    {!data.por_localidad.length && <tr><td className="py-2 text-slate-400">Sin reclamos en el mes.</td></tr>}
                  </tbody>
                </table>
              </section>
            </div>

            {data.por_estado.length > 0 && (
              <section className="mt-6">
                <h2 className="mb-2 border-b pb-1 text-sm font-bold uppercase tracking-wide text-slate-700">Estado de los reclamos del mes</h2>
                <div className="flex flex-wrap gap-2">
                  {data.por_estado.map((e) => (
                    <span key={e.estado} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                      {estadoLabel(e.estado)}: {e.total}
                    </span>
                  ))}
                </div>
              </section>
            )}

            <p className="mt-8 border-t pt-3 text-center text-xs text-slate-400">
              Rosales Te Escucha · Municipio de Coronel Rosales · rosales-te-escucha.vercel.app
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
