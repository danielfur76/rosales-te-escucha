"use client";

import { useEffect, useState } from "react";

interface Datos {
  historicos: { total: number; resueltos: number; abiertos: number; adhesiones: number };
  mes_actual: { recibidos: number; resueltos: number; promedio_dias: number | null };
  por_categoria: { categoria: string; color: string; total: number }[];
  por_localidad: { localidad: string; total: number }[];
  por_estado: { estado: string; total: number }[];
  recientes: { codigo: string; titulo: string; categoria: string; color: string; estado: string; created_at: string }[];
}

const SEGUNDOS_SLIDE = 8;
const SEGUNDOS_REFRESH = 60;

const estadoLabel: Record<string, string> = {
  nuevo: "Nuevo",
  en_revision: "En revisión",
  en_proceso: "En proceso",
  resuelto: "Resuelto",
  no_corresponde: "No corresponde",
};

const estadoColor: Record<string, string> = {
  nuevo: "bg-amber-500",
  en_revision: "bg-blue-500",
  en_proceso: "bg-violet-500",
  resuelto: "bg-emerald-500",
  no_corresponde: "bg-slate-500",
};

function Numero({ label, valor, sub }: { label: string; valor: string | number; sub?: string }) {
  return (
    <div className="rounded-3xl bg-slate-800/80 p-8 text-center shadow-xl">
      <p className="text-6xl font-black text-white md:text-8xl">{valor}</p>
      <p className="mt-3 text-xl font-semibold uppercase tracking-wide text-slate-300 md:text-2xl">{label}</p>
      {sub && <p className="mt-1 text-lg text-slate-400">{sub}</p>}
    </div>
  );
}

export default function CarteleraPage() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [slide, setSlide] = useState(0);
  const [hora, setHora] = useState(() => new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" }));

  useEffect(() => {
    let activo = true;
    const cargar = async () => {
      try {
        const res = await fetch("/api/v1/transparencia");
        if (!res.ok) return;
        const data = (await res.json()) as Datos;
        if (activo) setDatos(data);
      } catch { /* reintenta en el próximo ciclo */ }
    };
    cargar();
    const t = setInterval(cargar, SEGUNDOS_REFRESH * 1000);
    return () => { activo = false; clearInterval(t); };
  }, []);

  const totalSlides = 5;
  useEffect(() => {
    const t = setInterval(() => setSlide((s) => (s + 1) % totalSlides), SEGUNDOS_SLIDE * 1000);
    const h = setInterval(() => setHora(new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })), 10000);
    return () => { clearInterval(t); clearInterval(h); };
  }, []);

  const pctResueltos = datos && datos.historicos.total > 0
    ? Math.round((datos.historicos.resueltos / datos.historicos.total) * 100)
    : 0;
  const maxCat = datos ? Math.max(1, ...datos.por_categoria.map((c) => c.total)) : 1;
  const maxLoc = datos ? Math.max(1, ...datos.por_localidad.map((l) => l.total)) : 1;

  return (
    <main className="flex min-h-screen flex-col bg-slate-950 p-6 text-white md:p-10">
      <header className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black md:text-5xl">Rosales Te Escucha</h1>
          <p className="mt-1 text-lg text-slate-400 md:text-xl">Reclamos vecinales en tiempo real</p>
        </div>
        <p className="text-4xl font-bold tabular-nums text-slate-300 md:text-5xl">{hora}</p>
      </header>

      {!datos ? (
        <p className="flex flex-1 items-center justify-center text-2xl text-slate-400">Cargando datos…</p>
      ) : (
        <div className="flex-1">
          {slide === 0 && (
            <div className="grid h-full grid-cols-2 gap-6">
              <Numero label="Reclamos recibidos" valor={datos.historicos.total} />
              <Numero label="Resueltos" valor={datos.historicos.resueltos} sub={`${pctResueltos}% del total`} />
              <Numero label="En gestión" valor={datos.historicos.abiertos} />
              <Numero label="Vecinos que adhirieron" valor={datos.historicos.adhesiones} />
            </div>
          )}

          {slide === 1 && (
            <div className="flex h-full flex-col justify-center gap-6">
              <h2 className="text-center text-3xl font-bold text-slate-300 md:text-4xl">Este mes</h2>
              <div className="grid grid-cols-3 gap-6">
                <Numero label="Recibidos" valor={datos.mes_actual.recibidos} />
                <Numero label="Resueltos" valor={datos.mes_actual.resueltos} />
                <Numero
                  label="Días prom. resolución"
                  valor={datos.mes_actual.promedio_dias == null ? "—" : Number(datos.mes_actual.promedio_dias).toFixed(1)}
                />
              </div>
              <p className="text-center text-2xl text-slate-400">Reportá en <span className="font-bold text-white">rosales-te-escucha.vercel.app</span></p>
            </div>
          )}

          {slide === 2 && (
            <div className="flex h-full flex-col justify-center">
              <h2 className="mb-8 text-center text-3xl font-bold text-slate-300 md:text-4xl">Temas más reclamados del mes</h2>
              <div className="mx-auto w-full max-w-5xl space-y-4">
                {datos.por_categoria.slice(0, 7).map((c) => (
                  <div key={c.categoria} className="flex items-center gap-4">
                    <p className="w-64 truncate text-right text-xl font-semibold text-slate-200 md:text-2xl">{c.categoria}</p>
                    <div className="h-8 flex-1 overflow-hidden rounded-full bg-slate-800">
                      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(c.total / maxCat) * 100}%`, backgroundColor: c.color }} />
                    </div>
                    <p className="w-14 text-2xl font-black">{c.total}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {slide === 3 && (
            <div className="flex h-full flex-col justify-center">
              <h2 className="mb-8 text-center text-3xl font-bold text-slate-300 md:text-4xl">Reclamos del mes por zona</h2>
              <div className="mx-auto w-full max-w-4xl space-y-4">
                {datos.por_localidad.slice(0, 8).map((l) => (
                  <div key={l.localidad} className="flex items-center gap-4">
                    <p className="w-56 truncate text-right text-xl font-semibold text-slate-200 md:text-2xl">{l.localidad}</p>
                    <div className="h-8 flex-1 overflow-hidden rounded-full bg-slate-800">
                      <div className="h-full rounded-full bg-sky-500 transition-all duration-700" style={{ width: `${(l.total / maxLoc) * 100}%` }} />
                    </div>
                    <p className="w-14 text-2xl font-black">{l.total}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {slide === 4 && (
            <div className="flex h-full flex-col">
              <h2 className="mb-6 text-center text-3xl font-bold text-slate-300 md:text-4xl">Últimos reclamos</h2>
              <div className="mx-auto w-full max-w-5xl space-y-3">
                {datos.recientes.slice(0, 8).map((r) => (
                  <div key={r.codigo} className="flex items-center gap-4 rounded-2xl bg-slate-800/70 px-6 py-4">
                    <span className="h-4 w-4 shrink-0 rounded-full" style={{ backgroundColor: r.color }} />
                    <p className="min-w-0 flex-1 truncate text-xl font-semibold md:text-2xl">{r.titulo}</p>
                    <span className={`shrink-0 rounded-full px-4 py-1 text-base font-bold text-white ${estadoColor[r.estado] || "bg-slate-500"}`}>
                      {estadoLabel[r.estado] || r.estado}
                    </span>
                    <span className="shrink-0 text-lg text-slate-400">{r.codigo}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <footer className="mt-8 flex items-center justify-center gap-3">
        {Array.from({ length: totalSlides }).map((_, i) => (
          <span key={i} className={`h-3 rounded-full transition-all ${i === slide ? "w-10 bg-white" : "w-3 bg-slate-600"}`} />
        ))}
      </footer>
    </main>
  );
}
