"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import type { Reclamo } from "@/types";
import { estadoLabel, formatDate, prioridadLabel } from "@/lib/client";

export default function OrdenTrabajoPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [reclamo, setReclamo] = useState<Reclamo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    fetch(`/api/v1/reclamos/${params.id}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "No se encontró el reclamo");
        if (activo) setReclamo(data.reclamo);
      })
      .catch((e) => {
        if (activo) setError(e instanceof Error ? e.message : "Error cargando el reclamo");
      });
    return () => {
      activo = false;
    };
  }, [params.id, router]);

  const fotos = reclamo?.fotos?.length ? reclamo.fotos.map((f) => f.url) : reclamo?.foto_url ? [reclamo.foto_url] : [];

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 print:bg-white print:p-0">
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .orden { box-shadow: none !important; border: none !important; }
        }
      `}</style>
      <div className="mx-auto max-w-3xl">
        <div className="no-print mb-4 flex flex-wrap items-center gap-2">
          <Link href="/admin" className="rounded-lg border bg-white px-3 py-2 text-sm font-medium">← Panel</Link>
          <button
            className="rounded-lg bg-rosales px-4 py-2 text-sm font-semibold text-white"
            onClick={() => window.print()}
            disabled={!reclamo}
          >
            Imprimir / Guardar PDF
          </button>
        </div>

        {error && <div className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</div>}
        {!reclamo && !error && <div className="p-6 text-center text-sm text-slate-500">Cargando…</div>}

        {reclamo && (
          <div className="orden rounded-2xl border bg-white p-8 shadow-sm">
            <div className="flex items-start justify-between border-b-4 border-rosales pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-rosales">Rosales Te Escucha</p>
                <h1 className="mt-1 text-2xl font-bold">Orden de trabajo</h1>
                <p className="text-sm text-slate-500">Municipio de Coronel Rosales</p>
              </div>
              <div className="text-right">
                <p className="text-xl font-bold">{reclamo.codigo}</p>
                <p className="text-xs text-slate-500">{formatDate(reclamo.created_at)}</p>
                <p className="mt-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-800">
                  {estadoLabel(reclamo.estado)} · Prioridad {prioridadLabel(reclamo.prioridad)}
                </p>
              </div>
            </div>

            <table className="mt-4 w-full text-sm">
              <tbody>
                <tr className="border-b">
                  <td className="w-32 py-2 font-semibold text-slate-500">Categoría</td>
                  <td className="py-2 font-bold">{reclamo.categoria?.nombre}</td>
                </tr>
                {reclamo.subtipo && (
                  <tr className="border-b">
                    <td className="py-2 font-semibold text-slate-500">Subtipo</td>
                    <td className="py-2">{reclamo.subtipo}</td>
                  </tr>
                )}
                <tr className="border-b">
                  <td className="py-2 font-semibold text-slate-500">Ubicación</td>
                  <td className="py-2 font-bold">
                    {[reclamo.localidad?.nombre, reclamo.barrio].filter(Boolean).join(" · ") || "—"}
                  </td>
                </tr>
                <tr className="border-b">
                  <td className="py-2 font-semibold text-slate-500">Dirección</td>
                  <td className="py-2">{reclamo.direccion || "No informada"}</td>
                </tr>
                <tr className="border-b">
                  <td className="py-2 font-semibold text-slate-500">Coordenadas</td>
                  <td className="py-2 font-mono text-xs">{reclamo.lat.toFixed(6)}, {reclamo.lon.toFixed(6)}</td>
                </tr>
                <tr className="border-b">
                  <td className="py-2 font-semibold text-slate-500">Adhesiones</td>
                  <td className="py-2">{reclamo.adhesiones_count} vecino{reclamo.adhesiones_count !== 1 ? "s" : ""} afectado{reclamo.adhesiones_count !== 1 ? "s" : ""}</td>
                </tr>
              </tbody>
            </table>

            <div className="mt-4">
              <p className="text-sm font-semibold text-slate-500">Descripción del problema</p>
              <p className="mt-1 rounded-lg bg-slate-50 p-3 text-sm">{reclamo.descripcion || "Sin descripción"}</p>
            </div>

            {fotos.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-sm font-semibold text-slate-500">Fotos del vecino</p>
                <div className="grid grid-cols-2 gap-2">
                  {fotos.map((url, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={`${url}-${i}`} src={url} alt={`Foto ${i + 1}`} className="h-44 w-full rounded-lg border object-cover" />
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 rounded-xl border-2 border-dashed border-slate-300 p-4">
              <p className="text-sm font-bold text-slate-700">Registro de la cuadrilla</p>
              <div className="mt-3 space-y-4 text-sm text-slate-500">
                <div className="flex items-end gap-2">Trabajo realizado:<span className="flex-1 border-b border-slate-300">&nbsp;</span></div>
                <div className="flex items-end gap-2">Materiales / observaciones:<span className="flex-1 border-b border-slate-300">&nbsp;</span></div>
                <div className="flex items-end gap-2"><span className="flex-1 border-b border-slate-300">&nbsp;</span></div>
                <div className="grid grid-cols-3 gap-4 pt-2">
                  <div className="border-t border-slate-400 pt-1 text-center text-xs">Responsable</div>
                  <div className="border-t border-slate-400 pt-1 text-center text-xs">Fecha de ejecución</div>
                  <div className="border-t border-slate-400 pt-1 text-center text-xs">Firma</div>
                </div>
              </div>
            </div>

            <p className="mt-6 text-center text-xs text-slate-400">
              Rosales Te Escucha · Municipio de Coronel Rosales · rosales-te-escucha.vercel.app
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
