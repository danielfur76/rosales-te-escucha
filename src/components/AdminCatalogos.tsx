"use client";

import { useCallback, useEffect, useState } from "react";
import type { Categoria, Localidad } from "@/types";

type Cat = Categoria & { reclamos_count: number };
type Loc = Localidad & { reclamos_count: number };

const INPUT = "rounded-lg border bg-white px-3 py-2 text-sm text-slate-900";
const BTN = "rounded-lg bg-rosales px-3 py-2 text-sm font-semibold text-white disabled:opacity-50";
const BTN_GHOST = "rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200";

export default function AdminCatalogos({ onCambio }: { onCambio?: () => void }) {
  const [categorias, setCategorias] = useState<Cat[]>([]);
  const [localidades, setLocalidades] = useState<Loc[]>([]);
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const [nuevaCat, setNuevaCat] = useState({ nombre: "", color: "#3692BD", subtipo: false });
  const [nuevaLoc, setNuevaLoc] = useState("");
  const [editCat, setEditCat] = useState<Cat | null>(null);
  const [editLoc, setEditLoc] = useState<Loc | null>(null);

  const cargar = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/admin/catalogos", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudieron cargar los catálogos");
      setCategorias(data.categorias || []);
      setLocalidades(data.localidades || []);
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : "Error cargando catálogos");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(cargar, 0);
    return () => window.clearTimeout(timeout);
  }, [cargar]);

  const avisar = async (fn: () => Promise<Response>, exito: string) => {
    setGuardando(true);
    setMensaje(null);
    try {
      const res = await fn();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo guardar");
      setMensaje(exito);
      await cargar();
      onCambio?.();
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : "No se pudo guardar");
    } finally {
      setGuardando(false);
    }
  };

  const crearCategoria = () =>
    avisar(
      () =>
        fetch("/api/v1/admin/catalogos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tipo: "categoria",
            nombre: nuevaCat.nombre,
            color: nuevaCat.color,
            subtipo_requerido: nuevaCat.subtipo,
          }),
        }),
      "Categoría creada"
    ).then(() => setNuevaCat({ nombre: "", color: "#3692BD", subtipo: false }));

  const crearLocalidad = () =>
    avisar(
      () =>
        fetch("/api/v1/admin/catalogos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tipo: "localidad", nombre: nuevaLoc }),
        }),
      "Localidad creada"
    ).then(() => setNuevaLoc(""));

  const toggleActiva = (tipo: "categoria" | "localidad", id: number, activa: boolean) =>
    avisar(
      () =>
        fetch("/api/v1/admin/catalogos", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tipo, id, activa }),
        }),
      activa ? "Activada" : "Desactivada — ya no se muestra en el formulario público"
    );

  const guardarCat = () => {
    if (!editCat) return;
    avisar(
      () =>
        fetch("/api/v1/admin/catalogos", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tipo: "categoria",
            id: editCat.id,
            nombre: editCat.nombre,
            color: editCat.color,
            subtipo_requerido: editCat.subtipo_requerido,
          }),
        }),
      "Categoría actualizada"
    ).then(() => setEditCat(null));
  };

  const guardarLoc = () => {
    if (!editLoc) return;
    avisar(
      () =>
        fetch("/api/v1/admin/catalogos", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tipo: "localidad", id: editLoc.id, nombre: editLoc.nombre }),
        }),
      "Localidad actualizada"
    ).then(() => setEditLoc(null));
  };

  return (
    <div>
      {mensaje && (
        <div className="mb-4 rounded-xl bg-rosales-light p-3 text-sm text-rosales-dark">{mensaje}</div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border bg-white p-4">
          <h2 className="text-lg font-bold">Categorías</h2>
          <p className="mb-3 text-xs text-slate-500">
            Se muestran en el formulario público. Desactivar una categoría no borra sus reclamos.
          </p>

          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-2">
            <input
              className={`${INPUT} min-w-32 flex-1`}
              placeholder="Nueva categoría…"
              value={nuevaCat.nombre}
              onChange={(e) => setNuevaCat({ ...nuevaCat, nombre: e.target.value })}
              maxLength={80}
            />
            <input
              type="color"
              className="h-9 w-10 cursor-pointer rounded-lg border bg-white p-1"
              value={nuevaCat.color}
              onChange={(e) => setNuevaCat({ ...nuevaCat, color: e.target.value })}
              title="Color"
            />
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                checked={nuevaCat.subtipo}
                onChange={(e) => setNuevaCat({ ...nuevaCat, subtipo: e.target.checked })}
              />
              Pide subtipo
            </label>
            <button
              className={BTN}
              disabled={guardando || nuevaCat.nombre.trim().length < 2}
              onClick={crearCategoria}
            >
              Agregar
            </button>
          </div>

          <div className="divide-y">
            {categorias.map((c) =>
              editCat?.id === c.id ? (
                <div key={c.id} className="flex flex-wrap items-center gap-2 py-2">
                  <input
                    className={`${INPUT} min-w-32 flex-1`}
                    value={editCat.nombre}
                    onChange={(e) => setEditCat({ ...editCat, nombre: e.target.value })}
                    maxLength={80}
                  />
                  <input
                    type="color"
                    className="h-9 w-10 cursor-pointer rounded-lg border bg-white p-1"
                    value={editCat.color}
                    onChange={(e) => setEditCat({ ...editCat, color: e.target.value })}
                  />
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                    <input
                      type="checkbox"
                      checked={editCat.subtipo_requerido}
                      onChange={(e) => setEditCat({ ...editCat, subtipo_requerido: e.target.checked })}
                    />
                    Pide subtipo
                  </label>
                  <button className={BTN} disabled={guardando} onClick={guardarCat}>
                    Guardar
                  </button>
                  <button className={BTN_GHOST} onClick={() => setEditCat(null)}>
                    Cancelar
                  </button>
                </div>
              ) : (
                <div key={c.id} className={`flex items-center gap-2 py-2 ${c.activa ? "" : "opacity-50"}`}>
                  <span className="h-3.5 w-3.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
                  <div className="min-w-0 flex-1">
                    <span className="font-medium">{c.nombre}</span>
                    <span className="ml-2 text-xs text-slate-400">
                      {c.reclamos_count} reclamo{c.reclamos_count !== 1 ? "s" : ""}
                    </span>
                    {c.subtipo_requerido && (
                      <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                        pide subtipo
                      </span>
                    )}
                    {!c.activa && (
                      <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                        inactiva
                      </span>
                    )}
                  </div>
                  <button className={BTN_GHOST} onClick={() => setEditCat({ ...c })}>
                    Editar
                  </button>
                  <button
                    className={BTN_GHOST}
                    disabled={guardando}
                    onClick={() => toggleActiva("categoria", c.id, !c.activa)}
                  >
                    {c.activa ? "Desactivar" : "Activar"}
                  </button>
                </div>
              )
            )}
            {!cargando && !categorias.length && (
              <p className="py-4 text-center text-sm text-slate-400">Sin categorías.</p>
            )}
          </div>
        </section>

        <section className="rounded-2xl border bg-white p-4">
          <h2 className="text-lg font-bold">Localidades</h2>
          <p className="mb-3 text-xs text-slate-500">
            Localidades del distrito disponibles para filtrar y autodetectar.
          </p>

          <div className="mb-3 flex gap-2 rounded-xl bg-slate-50 p-2">
            <input
              className={`${INPUT} flex-1`}
              placeholder="Nueva localidad…"
              value={nuevaLoc}
              onChange={(e) => setNuevaLoc(e.target.value)}
              maxLength={80}
            />
            <button
              className={BTN}
              disabled={guardando || nuevaLoc.trim().length < 2}
              onClick={crearLocalidad}
            >
              Agregar
            </button>
          </div>

          <div className="divide-y">
            {localidades.map((l) =>
              editLoc?.id === l.id ? (
                <div key={l.id} className="flex items-center gap-2 py-2">
                  <input
                    className={`${INPUT} flex-1`}
                    value={editLoc.nombre}
                    onChange={(e) => setEditLoc({ ...editLoc, nombre: e.target.value })}
                    maxLength={80}
                  />
                  <button className={BTN} disabled={guardando} onClick={guardarLoc}>
                    Guardar
                  </button>
                  <button className={BTN_GHOST} onClick={() => setEditLoc(null)}>
                    Cancelar
                  </button>
                </div>
              ) : (
                <div key={l.id} className={`flex items-center gap-2 py-2 ${l.activa ? "" : "opacity-50"}`}>
                  <div className="min-w-0 flex-1">
                    <span className="font-medium">{l.nombre}</span>
                    <span className="ml-2 text-xs text-slate-400">
                      {l.reclamos_count} reclamo{l.reclamos_count !== 1 ? "s" : ""}
                    </span>
                    {!l.activa && (
                      <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                        inactiva
                      </span>
                    )}
                  </div>
                  <button className={BTN_GHOST} onClick={() => setEditLoc({ ...l })}>
                    Editar
                  </button>
                  <button
                    className={BTN_GHOST}
                    disabled={guardando}
                    onClick={() => toggleActiva("localidad", l.id, !l.activa)}
                  >
                    {l.activa ? "Desactivar" : "Activar"}
                  </button>
                </div>
              )
            )}
            {!cargando && !localidades.length && (
              <p className="py-4 text-center text-sm text-slate-400">Sin localidades.</p>
            )}
          </div>
        </section>
      </div>
      {cargando && <p className="mt-4 text-center text-sm text-slate-500">Cargando catálogos…</p>}
    </div>
  );
}
