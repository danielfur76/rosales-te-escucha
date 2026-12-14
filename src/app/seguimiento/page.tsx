"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { estadoClase, estadoLabel, formatDate } from "@/lib/client";

interface SeguimientoReclamo {
  codigo: string;
  titulo: string;
  descripcion: string;
  estado: string;
  categoria: string;
  localidad: string | null;
  barrio: string | null;
  subtipo: string | null;
  direccion: string | null;
  adhesiones_count: number;
  respuesta_publica: string | null;
  foto_resolucion_url: string | null;
  satisfaccion: number | null;
  created_at: string;
  updated_at: string;
}

interface SeguimientoHistorial {
  estado: string;
  created_at: string;
}

export default function SeguimientoPage() {
  const [codigo, setCodigo] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ reclamo: SeguimientoReclamo; historial: SeguimientoHistorial[] } | null>(null);
  const [puntaje, setPuntaje] = useState(0);
  const [comentario, setComentario] = useState("");
  const [enviandoVoto, setEnviandoVoto] = useState(false);
  const [votoMsg, setVotoMsg] = useState<string | null>(null);

  const consultar = async (valor?: string) => {
    const codigoFinal = (valor ?? codigo).trim().toUpperCase();
    if (!codigoFinal) {
      setError("Ingresá el código de tu reclamo (ej: REC-2026-00001)");
      return;
    }
    setBuscando(true);
    setError(null);
    setResultado(null);
    try {
      const res = await fetch(`/api/v1/seguimiento?codigo=${encodeURIComponent(codigoFinal)}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo consultar");
      setResultado(data);
      setPuntaje(0);
      setComentario("");
      setVotoMsg(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo consultar el seguimiento");
    } finally {
      setBuscando(false);
    }
  };

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("codigo");
    if (!q) return;
    const t = setTimeout(() => {
      setCodigo(q);
      consultar(q);
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enviarVoto = async () => {
    if (!reclamo || !puntaje) return;
    setEnviandoVoto(true);
    setVotoMsg(null);
    try {
      const res = await fetch("/api/v1/satisfaccion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codigo: reclamo.codigo, puntaje, comentario: comentario.trim() || null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo registrar");
      setResultado((prev) => prev ? { ...prev, reclamo: { ...prev.reclamo, satisfaccion: puntaje } } : prev);
      setVotoMsg("¡Gracias por tu valoración!");
    } catch (e) {
      setVotoMsg(e instanceof Error ? e.message : "No se pudo registrar la valoración");
    } finally {
      setEnviandoVoto(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    consultar();
  };

  const reclamo = resultado?.reclamo;
  const historial = resultado?.historial || [];

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-5">
          <Link href="/" className="text-sm font-medium text-rosales hover:underline">← Volver al mapa</Link>
          <h1 className="mt-1 text-2xl font-bold">Rosales Te Escucha</h1>
          <p className="text-sm text-slate-500">Consultá el estado de tu reclamo con el código de seguimiento</p>
        </div>

        <form onSubmit={submit} className="mb-5 flex gap-2">
          <input
            className="flex-1 rounded-lg border bg-white px-3 py-2 uppercase text-slate-900"
            placeholder="REC-2026-00000"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            maxLength={30}
          />
          <button
            type="submit"
            disabled={buscando}
            className="rounded-lg bg-rosales px-4 py-2 text-sm font-semibold text-white hover:bg-rosales-dark disabled:opacity-50"
          >
            {buscando ? "Buscando…" : "Consultar"}
          </button>
        </form>

        {error && <div className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</div>}

        {reclamo && (
          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">{reclamo.codigo}</div>
            <h2 className="text-xl font-bold">{reclamo.titulo}</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{reclamo.categoria}</span>
              {reclamo.subtipo && <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{reclamo.subtipo}</span>}
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${estadoClase(reclamo.estado)}`}>
                {estadoLabel(reclamo.estado)}
              </span>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
              <div><dt className="text-slate-400">Localidad</dt><dd className="font-semibold">{reclamo.localidad || "—"}</dd></div>
              <div><dt className="text-slate-400">Barrio</dt><dd className="font-semibold">{reclamo.barrio || "—"}</dd></div>
              <div className="col-span-2"><dt className="text-slate-400">Dirección</dt><dd>{reclamo.direccion || "No informada"}</dd></div>
              <div><dt className="text-slate-400">Adhesiones</dt><dd className="font-semibold">{reclamo.adhesiones_count}</dd></div>
              <div><dt className="text-slate-400">Creado</dt><dd className="font-semibold">{formatDate(reclamo.created_at)}</dd></div>
            </dl>

            {reclamo.descripcion && <p className="mt-4 text-sm text-slate-600">{reclamo.descripcion}</p>}

            {reclamo.respuesta_publica && (
              <div className="mt-4 rounded-xl border border-rosales/40 bg-rosales-light p-3 text-sm">
                <p className="font-semibold text-rosales-dark">Respuesta del municipio</p>
                <p className="mt-1 text-rosales-dark/80">{reclamo.respuesta_publica}</p>
              </div>
            )}

            {reclamo.foto_resolucion_url && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm">
                <p className="mb-2 font-semibold text-emerald-800">✅ Así quedó resuelto</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={reclamo.foto_resolucion_url} alt="Foto de resolución" className="w-full rounded-lg object-cover" />
              </div>
            )}

            {reclamo.estado === "resuelto" && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
                {reclamo.satisfaccion ? (
                  <p className="font-semibold text-amber-800">
                    Tu valoración: {"★".repeat(reclamo.satisfaccion)}{"☆".repeat(5 - reclamo.satisfaccion)} — ¡gracias!
                  </p>
                ) : (
                  <>
                    <p className="mb-2 font-semibold text-amber-800">¿Cómo fue la atención? Tu opinión ayuda a mejorar.</p>
                    <div className="mb-2 flex gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setPuntaje(n)}
                          className={`text-3xl transition-transform hover:scale-110 ${n <= puntaje ? "text-amber-500" : "text-slate-300"}`}
                          aria-label={`${n} estrella${n > 1 ? "s" : ""}`}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={comentario}
                        onChange={(e) => setComentario(e.target.value)}
                        placeholder="Comentario (opcional)"
                        maxLength={500}
                        className="min-w-0 flex-1 rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm text-slate-900"
                      />
                      <button
                        onClick={enviarVoto}
                        disabled={enviandoVoto || !puntaje}
                        className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
                      >
                        {enviandoVoto ? "…" : "Enviar"}
                      </button>
                    </div>
                  </>
                )}
                {votoMsg && <p className="mt-2 text-xs font-medium text-amber-800">{votoMsg}</p>}
              </div>
            )}

            <h3 className="mb-2 mt-5 text-sm font-bold text-slate-800">Avance</h3>
            <div className="space-y-2">
              {historial.map((h, i) => (
                <div key={i} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
                  <span className="font-semibold">{estadoLabel(h.estado)}</span>
                  <span className="text-xs text-slate-400">{formatDate(h.created_at)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
