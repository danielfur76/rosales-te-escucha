"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import type { Categoria, HistorialEstado, Localidad, Novedad, Reclamo } from "@/types";
import { ESTADOS_RECLAMO } from "@/lib/catalogos";
import { estadoClase, estadoLabel, esReclamoVencido, formatDate, prioridadClase, prioridadLabel } from "@/lib/client";

const MapaSinSSR = dynamic(() => import("@/components/AdminMapa"), { ssr: false });
const CatalogosSinSSR = dynamic(() => import("@/components/AdminCatalogos"), { ssr: false });

interface Stats {
  por_estado: { estado: string; total: number }[];
  totales: { total: number; resueltos: number; abiertos: number; vencidos: number; adhesiones: number };
  tiempos: { promedio_dias: number | null; mediana_dias: number | null };
  reiterados: { total: number; con_adhesiones: number; tope_categoria: string | null };
  por_localidad: { localidad: string; total: number }[];
  satisfaccion?: { promedio: number | null; total: number };
}

export default function AdminPage() {
  const router = useRouter();
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [localidades, setLocalidades] = useState<Localidad[]>([]);
  const [reclamos, setReclamos] = useState<Reclamo[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState("");
  const [categoria, setCategoria] = useState("");
  const [localidad, setLocalidad] = useState("");
  const [soloReiterados, setSoloReiterados] = useState(false);
  const [soloVencidos, setSoloVencidos] = useState(false);
  const [mostrarMapa, setMostrarMapa] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [guardandoId, setGuardandoId] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [estadosLocales, setEstadosLocales] = useState<Record<string, string>>({});

  const [detalle, setDetalle] = useState<(Reclamo & { historial?: HistorialEstado[] }) | null>(null);
  const [novedades, setNovedades] = useState<Novedad[]>([]);
  const [nuevaNovedad, setNuevaNovedad] = useState("");
  const [guardandoNovedad, setGuardandoNovedad] = useState(false);
  const [codigoPrincipal, setCodigoPrincipal] = useState("");
  const [fusionando, setFusionando] = useState(false);
  const [fotoResolucion, setFotoResolucion] = useState<string | null>(null);
  const [subiendoFotoRes, setSubiendoFotoRes] = useState(false);
  const [vista, setVista] = useState<"reclamos" | "catalogos" | "auditoria">("reclamos");
  const [auditoriaGlobal, setAuditoriaGlobal] = useState<{ id: number; reclamo_id: string; accion: string; detalle: string | null; operador: string; created_at: string; codigo: string | null; titulo: string | null }[]>([]);
  const [operadoresAudit, setOperadoresAudit] = useState<string[]>([]);
  const [filtroOperador, setFiltroOperador] = useState("");
  const [usuarios, setUsuarios] = useState<{ id: number; nombre: string; area: string; activo: boolean }[]>([]);
  const [areas, setAreas] = useState<string[]>([]);
  const [filtroArea, setFiltroArea] = useState("");
  const [sesion, setSesion] = useState<{ u: number | null; n: string; a?: string; r?: string } | null>(null);
  // null mientras carga la sesión → se asume admin (legacy) hasta saber el rol
  const esAdmin = sesion == null || sesion.u === null || sesion.r === "admin";
  const esJefe = !esAdmin && sesion?.r === "jefe";
  const esOperador = !esAdmin; // sin acceso a administración (operario o jefe)
  // Permisos por área sobre un reclamo puntual (el servidor los valida igual)
  const puedeOperar = (area?: string | null) => esAdmin || !area || sesion?.a === area;
  const puedeAsignar = (area?: string | null) => esAdmin || (esJefe && !!area && sesion?.a === area);
  const puedeDerivar = (area?: string | null) => esAdmin || (esJefe && (!area || sesion?.a === area));
  const [operador, setOperador] = useState(() =>
    typeof window !== "undefined" ? sessionStorage.getItem("rte_operador") || "" : ""
  );
  const [auditoria, setAuditoria] = useState<{ id: number; accion: string; detalle: string | null; operador: string; created_at: string }[]>([]);
  const [asignando, setAsignando] = useState(false);

  const cargarCatalogos = useCallback(async () => {
    try {
      const [resCat, resLoc, resAdmin, resSesion] = await Promise.all([
        fetch("/api/v1/categorias", { cache: "no-store" }),
        fetch("/api/v1/localidades", { cache: "no-store" }),
        fetch("/api/v1/admin/catalogos", { cache: "no-store" }),
        fetch("/api/v1/login", { cache: "no-store" }),
      ]);
      const dataCat = await resCat.json();
      const dataLoc = await resLoc.json();
      if (resCat.ok) setCategorias(dataCat.categorias || []);
      if (resLoc.ok) setLocalidades(dataLoc.localidades || []);
      if (resAdmin.ok) {
        const dataAdmin = await resAdmin.json();
        setUsuarios(dataAdmin.usuarios || []);
        setAreas(dataAdmin.areas || []);
      }
      if (resSesion.ok) {
        const dataSesion = await resSesion.json();
        setSesion(dataSesion.sesion || null);
        // Si la sesión es de un operador (no la clave maestra), fija su identidad
        if (dataSesion.sesion?.u != null) setOperador(dataSesion.sesion.n);
        // Operarios y jefes arrancan filtrados a su área (pueden ver el resto)
        const s = dataSesion.sesion;
        if (s?.u != null && s.r !== "admin" && s.a) {
          setFiltroArea((prev) => prev || s.a);
        }
      }
    } catch {
      // Los catálogos de filtros son complementarios; no bloquean la vista.
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(cargarCatalogos, 0);
    return () => window.clearTimeout(timeout);
  }, [cargarCatalogos]);

  const cargarAuditoria = useCallback(async (operador = "") => {
    try {
      const res = await fetch(`/api/v1/admin/auditoria${operador ? `?operador=${encodeURIComponent(operador)}` : ""}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setAuditoriaGlobal(data.acciones || []);
      setOperadoresAudit(data.operadores || []);
    } catch {
      // La auditoría es complementaria; no bloquea la vista.
    }
  }, []);

  useEffect(() => {
    if (vista !== "auditoria") return;
    const timeout = window.setTimeout(() => cargarAuditoria(filtroOperador), 0);
    return () => window.clearTimeout(timeout);
  }, [vista, filtroOperador, cargarAuditoria]);

  const cargarStats = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/admin/stats", { cache: "no-store" });
      if (res.ok) setStats(await res.json());
    } catch {
      // Las estadísticas son complementarias; no bloquean la tabla.
    }
  }, []);

  const cargarReclamos = useCallback(async () => {
    setCargando(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (estado) params.set("estado", estado);
      if (categoria) params.set("categoria", categoria);
      if (localidad) params.set("localidad", localidad);
      if (filtroArea) params.set("area", filtroArea);
      if (soloReiterados) params.set("reiterados", "1");
      const res = await fetch(`/api/v1/admin/reclamos?${params.toString()}`, { cache: "no-store" });
      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudieron cargar los reclamos");
      setReclamos(data.reclamos || []);
      setEstadosLocales(
        Object.fromEntries((data.reclamos || []).map((r: Reclamo) => [r.id, r.estado]))
      );
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : "Error cargando reclamos");
    } finally {
      setCargando(false);
    }
  }, [q, estado, categoria, localidad, filtroArea, soloReiterados]);

  useEffect(() => {
    const timeout = window.setTimeout(cargarStats, 0);
    return () => window.clearTimeout(timeout);
  }, [cargarStats]);

  useEffect(() => {
    const timeout = window.setTimeout(cargarReclamos, 300);
    return () => window.clearTimeout(timeout);
  }, [cargarReclamos]);

  const exportParams = useMemo(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (estado) params.set("estado", estado);
    if (categoria) params.set("categoria", categoria);
    if (localidad) params.set("localidad", localidad);
    if (filtroArea) params.set("area", filtroArea);
    if (soloReiterados) params.set("reiterados", "1");
    return params.toString();
  }, [q, estado, categoria, localidad, filtroArea, soloReiterados]);

  const actualizarEstado = async (reclamo: Reclamo, estadoForzado?: string, notaForzada?: string | null) => {
    const nuevoEstado = estadoForzado || estadosLocales[reclamo.id] || reclamo.estado;
    if (nuevoEstado === reclamo.estado && !estadoForzado) return;

    let nota = notaForzada ?? null;
    if (notaForzada === undefined && nuevoEstado === "no_corresponde") {
      nota = window.prompt("Explicación para el vecino (obligatoria para 'No corresponde')", "");
      if (nota === null) return;
    }
    if (nuevoEstado === "no_corresponde" && !nota?.trim()) {
      setMensaje("Para 'No corresponde' tenés que escribir una explicación para el vecino");
      return;
    }

    setGuardandoId(reclamo.id);
    try {
      const res = await fetch(`/api/v1/admin/reclamos/${reclamo.id}/estado`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: nuevoEstado, nota, foto_resolucion_url: fotoResolucion, operador: operador || "admin" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo actualizar");
      setReclamos((prev) => prev.map((r) => (r.id === reclamo.id ? { ...r, estado: data.reclamo.estado, respuesta_publica: data.reclamo.respuesta_publica } : r)));
      setEstadosLocales((prev) => ({ ...prev, [reclamo.id]: data.reclamo.estado }));
      if (detalle?.id === reclamo.id) setDetalle((prev) => prev ? { ...prev, estado: data.reclamo.estado, respuesta_publica: data.reclamo.respuesta_publica, foto_resolucion_url: data.reclamo.foto_resolucion_url } : prev);
      setFotoResolucion(null);
      setMensaje(`${reclamo.codigo} actualizado a ${estadoLabel(data.reclamo.estado)}`);
      cargarStats();
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : "No se pudo actualizar");
    } finally {
      setGuardandoId(null);
    }
  };

  const subirFotoResolucion = (file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      setSubiendoFotoRes(true);
      try {
        const res = await fetch("/api/v1/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image: reader.result }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "No se pudo subir la foto");
        setFotoResolucion(data.url);
      } catch (error) {
        setMensaje(error instanceof Error ? error.message : "No se pudo subir la foto");
      } finally {
        setSubiendoFotoRes(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const abrirDetalle = async (id: string) => {
    try {
      const [resDetalle, resNovedades] = await Promise.all([
        fetch(`/api/v1/reclamos/${id}`, { cache: "no-store" }),
        fetch(`/api/v1/admin/reclamos/${id}/novedades`, { cache: "no-store" }),
      ]);
      const dataDetalle = await resDetalle.json();
      const dataNovedades = await resNovedades.json();
      if (!resDetalle.ok) throw new Error(dataDetalle.error || "No se pudo abrir el reclamo");
      const enLista = reclamos.find((r) => r.id === id);
      setDetalle({ ...dataDetalle.reclamo, asignado_a: enLista?.asignado_a ?? null, asignado: enLista?.asignado ?? null, email: enLista?.email ?? null, area: enLista?.area ?? null });
      setEstadosLocales((prev) => ({ ...prev, [id]: dataDetalle.reclamo.estado }));
      setNovedades(dataNovedades.novedades || []);
      setAuditoria(dataNovedades.auditoria || []);
      setNuevaNovedad("");
      setFotoResolucion(null);
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : "No se pudo abrir el reclamo");
    }
  };

  const agregarNovedad = async () => {
    if (!detalle || !nuevaNovedad.trim()) return;
    setGuardandoNovedad(true);
    try {
      const res = await fetch(`/api/v1/admin/reclamos/${detalle.id}/novedades`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texto: nuevaNovedad.trim(), autor: operador || "admin" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo guardar la novedad");
      setNovedades((prev) => [data.novedad, ...prev]);
      setNuevaNovedad("");
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : "No se pudo guardar la novedad");
    } finally {
      setGuardandoNovedad(false);
    }
  };

  const asignar = async (usuarioId: string) => {
    if (!detalle) return;
    setAsignando(true);
    try {
      const res = await fetch("/api/v1/admin/asignacion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reclamo_id: detalle.id, usuario_id: usuarioId ? Number(usuarioId) : null, operador: operador || "admin" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo asignar");
      setReclamos((prev) => prev.map((r) => (r.id === detalle.id ? { ...r, asignado_a: data.asignado_a, asignado: data.asignado_nombre ? { id: data.asignado_a, nombre: data.asignado_nombre, area: usuarios.find((u) => u.id === data.asignado_a)?.area || "" } : null } : r)));
      setDetalle((prev) => prev ? { ...prev, asignado_a: data.asignado_a, asignado: data.asignado_nombre ? { id: data.asignado_a, nombre: data.asignado_nombre, area: usuarios.find((u) => u.id === data.asignado_a)?.area || "" } : null } : prev);
      abrirDetalle(detalle.id); // refresca novedades + auditoría
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : "No se pudo asignar");
    } finally {
      setAsignando(false);
    }
  };

  const derivar = async (nuevaArea: string) => {
    if (!detalle || !nuevaArea) return;
    try {
      const res = await fetch("/api/v1/admin/derivacion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reclamo_id: detalle.id, area: nuevaArea }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo derivar");
      setDetalle((prev) => prev ? { ...prev, area: data.area } : prev);
      setReclamos((prev) => prev.map((r) => (r.id === detalle.id ? { ...r, area: data.area } : r)));
      setMensaje(`${detalle.codigo} derivado al área ${data.area}`);
      abrirDetalle(detalle.id); // refresca novedades + auditoría
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : "No se pudo derivar");
    }
  };

  const fusionar = async () => {
    if (!detalle || !codigoPrincipal.trim()) return;
    const principal = codigoPrincipal.trim().toUpperCase();
    if (!window.confirm(`¿Unir ${detalle.codigo} al reclamo ${principal}? Se trasladan adhesiones, fotos y novedades, y ${detalle.codigo} queda cerrado. Esta acción no se puede deshacer.`)) return;
    setFusionando(true);
    try {
      const res = await fetch("/api/v1/admin/fusion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ duplicado_id: detalle.id, principal, operador: operador || "admin" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo fusionar");
      setMensaje(`Fusión lista: ${data.duplicado_codigo} → ${data.principal_codigo} (+${data.adhesiones_movidas} adhesiones)`);
      setDetalle(null);
      setCodigoPrincipal("");
      cargarReclamos();
      cargarStats();
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : "No se pudo fusionar");
    } finally {
      setFusionando(false);
    }
  };

  const cards = stats ? [
    { label: "Total reclamos", value: stats.totales.total, sub: `${stats.totales.abiertos} abiertos · ${stats.totales.vencidos ?? 0} vencidos` },
    { label: "Resueltos", value: stats.totales.resueltos, sub: `${stats.totales.total ? Math.round((stats.totales.resueltos / stats.totales.total) * 100) : 0}% del total` },
    { label: "Adhesiones", value: stats.totales.adhesiones, sub: `${stats.reiterados.con_adhesiones} reclamos con apoyo` },
    { label: "Tiempo prom. resolución", value: stats.tiempos.promedio_dias == null ? "—" : `${Number(stats.tiempos.promedio_dias).toFixed(1)} días`, sub: stats.tiempos.mediana_dias == null ? "sin datos" : `mediana ${Number(stats.tiempos.mediana_dias).toFixed(1)} días` },
    { label: "Satisfacción vecina", value: stats.satisfaccion?.promedio == null ? "—" : `${"★".repeat(Math.round(stats.satisfaccion.promedio))} ${Number(stats.satisfaccion.promedio).toFixed(1)}`, sub: `${stats.satisfaccion?.total ?? 0} valoraciones` },
  ] : [];

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Panel operativo · Rosales Te Escucha</h1>
            <p className="text-sm text-slate-500">Gestión de estados, novedades, estadísticas y exportación</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link className="rounded-lg border bg-white px-3 py-2 text-sm font-medium" href="/">Ver mapa</Link>
            <Link className="rounded-lg border bg-white px-3 py-2 text-sm font-medium" href="/seguimiento">Seguimiento</Link>
            <button
              className={`rounded-lg px-3 py-2 text-sm font-semibold ${mostrarMapa ? "bg-rosales text-white" : "border bg-white"}`}
              onClick={() => setMostrarMapa((v) => !v)}
            >
              {mostrarMapa ? "Ocultar mapa" : "Ver mapa"}
            </button>
            {!esOperador && (
              <Link className="rounded-lg border bg-white px-3 py-2 text-sm font-medium" href="/admin/reporte">Reporte mensual</Link>
            )}
            <Link className="rounded-lg border bg-white px-3 py-2 text-sm font-medium" href="/cartelera" target="_blank">Cartelera TV</Link>
            {sesion?.u != null ? (
              <span
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800"
                title="Sesión del operador"
              >
                👤 {sesion.n}{sesion.a ? ` · ${sesion.a}` : ""}
                {sesion.r && sesion.r !== "operario" && (
                  <span className="ml-1 rounded-full bg-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-900">
                    {sesion.r === "jefe" ? "JEFE" : "ADMIN"}
                  </span>
                )}
              </span>
            ) : usuarios.length > 0 && (
              <select
                value={operador}
                onChange={(e) => {
                  setOperador(e.target.value);
                  sessionStorage.setItem("rte_operador", e.target.value);
                }}
                title="¿Quién está operando? Queda registrado en la auditoría"
                className="rounded-lg border bg-white px-2 py-2 text-sm font-medium text-slate-900"
              >
                <option value="">👤 Operador…</option>
                {usuarios.filter((u) => u.activo).map((u) => (
                  <option key={u.id} value={u.nombre}>{u.nombre}{u.area ? ` · ${u.area}` : ""}</option>
                ))}
              </select>
            )}
            {!esOperador && (
              <>
                <a className="rounded-lg bg-rosales px-3 py-2 text-sm font-semibold text-white" href={`/api/v1/admin/export?format=csv${exportParams ? `&${exportParams}` : ""}`}>
                  Exportar CSV
                </a>
                <a className="rounded-lg bg-slate-800 px-3 py-2 text-sm font-semibold text-white" href={`/api/v1/admin/export?format=geojson${exportParams ? `&${exportParams}` : ""}`}>
                  Exportar GeoJSON
                </a>
              </>
            )}
            <button
              className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200"
              onClick={async () => {
                await fetch("/api/v1/login", { method: "DELETE" });
                router.push("/");
              }}
            >
              Salir
            </button>
          </div>
        </div>

        <div className="mb-4 inline-flex rounded-lg border bg-white p-1">
          {(esOperador ? (["reclamos"] as const) : (["reclamos", "catalogos", "auditoria"] as const)).map((v) => (
            <button
              key={v}
              className={`rounded-md px-4 py-1.5 text-sm font-semibold ${
                vista === v ? "bg-rosales text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
              onClick={() => setVista(v)}
            >
              {v === "reclamos" ? "Reclamos" : v === "catalogos" ? "Catálogos" : "Auditoría"}
            </button>
          ))}
        </div>

        {vista === "catalogos" && <CatalogosSinSSR onCambio={cargarCatalogos} />}

        {vista === "auditoria" && (
          <div className="rounded-2xl border bg-white p-4">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-800">Historial de acciones</h2>
              <select
                className="ml-auto rounded-lg border bg-white px-2 py-1.5 text-sm text-slate-900"
                value={filtroOperador}
                onChange={(e) => setFiltroOperador(e.target.value)}
              >
                <option value="">Todos los operadores</option>
                {operadoresAudit.map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              {auditoriaGlobal.map((a) => (
                <button
                  key={a.id}
                  onClick={() => a.reclamo_id && abrirDetalle(a.reclamo_id)}
                  className="flex w-full items-baseline justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-left text-xs hover:bg-slate-100"
                  title={a.titulo || undefined}
                >
                  <span className="min-w-0">
                    <span className="font-semibold text-slate-800">{a.operador}</span>
                    <span className="text-slate-600"> · {a.detalle || a.accion}</span>
                    {a.codigo && <span className="text-slate-400"> · {a.codigo}</span>}
                  </span>
                  <span className="shrink-0 text-slate-400">{formatDate(a.created_at)}</span>
                </button>
              ))}
              {!auditoriaGlobal.length && (
                <p className="py-4 text-center text-sm text-slate-400">Sin acciones registradas todavía.</p>
              )}
            </div>
          </div>
        )}

        {vista === "reclamos" && cards.length > 0 && (
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((c) => (
              <div key={c.label} className="rounded-2xl border bg-white p-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">{c.label}</div>
                <div className="mt-1 text-2xl font-bold text-slate-900">{c.value}</div>
                <div className="text-xs text-slate-500">{c.sub}</div>
              </div>
            ))}
          </div>
        )}

        {vista === "reclamos" && mostrarMapa && (
          <div className="mb-4">
            <MapaSinSSR reclamos={reclamos} />
            <p className="mt-1 text-xs text-slate-500">Colores por estado: {ESTADOS_RECLAMO.map((e) => estadoLabel(e)).join(" · ")}</p>
          </div>
        )}

        {vista === "reclamos" && (
        <>
        <div className="mb-4 grid gap-3 rounded-2xl border bg-white p-4 lg:grid-cols-[1fr_170px_200px_170px_160px_auto]">
          <input
            className="rounded-lg border bg-white px-3 py-2 text-slate-900"
            placeholder="Buscar código, título, descripción, dirección, barrio o subtipo"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <select className="rounded-lg border bg-white px-3 py-2 text-slate-900" value={estado} onChange={(e) => setEstado(e.target.value)}>
            <option value="">Todos los estados</option>
            {ESTADOS_RECLAMO.map((e) => (
              <option key={e} value={e}>{estadoLabel(e)}</option>
            ))}
          </select>
          <select className="rounded-lg border bg-white px-3 py-2 text-slate-900" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            <option value="">Todas las categorías</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </select>
          <select className="rounded-lg border bg-white px-3 py-2 text-slate-900" value={localidad} onChange={(e) => setLocalidad(e.target.value)}>
            <option value="">Todas las localidades</option>
            {localidades.map((l) => (
              <option key={l.id} value={l.id}>{l.nombre}</option>
            ))}
          </select>
          <select
            className="rounded-lg border bg-white px-3 py-2 text-slate-900"
            value={filtroArea}
            onChange={(e) => setFiltroArea(e.target.value)}
            title="Área responsable del reclamo"
          >
            <option value="">Todas las áreas</option>
            {areas.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
          <label className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
            <input type="checkbox" checked={soloReiterados} onChange={(e) => setSoloReiterados(e.target.checked)} />
            Solo reiterados
          </label>
          <label className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            <input type="checkbox" checked={soloVencidos} onChange={(e) => setSoloVencidos(e.target.checked)} />
            Vencidos (+7d)
          </label>
        </div>

        {mensaje && <div className="mb-4 rounded-xl bg-rosales-light p-3 text-sm text-rosales-dark">{mensaje}</div>}

        <div className="overflow-hidden rounded-2xl border bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Reclamo</th>
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3">Prioridad</th>
                  <th className="px-4 py-3">Adhesiones</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(soloVencidos ? reclamos.filter(esReclamoVencido) : reclamos).map((r) => {
                  const estadoActual = estadosLocales[r.id] || r.estado;
                  const fotosCount = (r as Reclamo & { fotos_count?: number }).fotos_count ?? 0;
                  const puede = puedeOperar(r.area);
                  return (
                    <tr key={r.id} className="align-top">
                      <td className="px-4 py-3">
                        <div className="font-semibold">
                          {r.codigo}
                          {esReclamoVencido(r) && (
                            <span className="ml-1.5 rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-800">vencido</span>
                          )}
                        </div>
                        <div className="max-w-xs font-medium">{r.titulo}</div>
                        {r.subtipo && <div className="max-w-xs text-xs text-slate-500">{r.subtipo}</div>}
                        <div className="max-w-xs truncate text-xs text-slate-500">
                          {[r.localidad?.nombre, r.barrio, r.direccion].filter(Boolean).join(" · ") || `${r.lat}, ${r.lon}`}
                        </div>
                        {r.asignado && (
                          <div className="mt-0.5 max-w-xs truncate text-xs font-medium text-violet-600" title={r.asignado.area || undefined}>
                            → {r.asignado.nombre}{r.asignado.area ? ` (${r.asignado.area})` : ""}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full px-2 py-1 text-xs font-semibold" style={{ backgroundColor: `${r.categoria?.color}22`, color: r.categoria?.color }}>
                          {r.categoria?.nombre}
                        </span>
                        {r.area && (
                          <div className={`mt-1 text-xs font-semibold ${puede ? "text-sky-600" : "text-orange-600"}`} title={puede ? "Área responsable" : "Fuera de tu área — solo lectura"}>
                            {puede ? "◈" : "🔒"} {r.area}
                          </div>
                        )}
                        {fotosCount > 0 && <div className="mt-1 text-xs text-slate-400">{fotosCount} foto{fotosCount > 1 ? "s" : ""}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${prioridadClase(r.prioridad)}`}>
                          {prioridadLabel(r.prioridad)}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        {r.adhesiones_count}
                        {r.adhesiones_count > 0 && <span className="ml-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">reiterado</span>}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${estadoClase(estadoActual)}`}>
                          {estadoLabel(estadoActual)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{formatDate(r.created_at)}</td>
                      <td className="px-4 py-3">
                        <div className="flex min-w-44 flex-col gap-2">
                          <select
                            className="rounded-lg border bg-white px-2 py-1 text-slate-900 disabled:bg-slate-100 disabled:text-slate-400"
                            value={estadoActual}
                            disabled={!puede}
                            title={puede ? undefined : `Área ${r.area} — solo lectura para tu rol`}
                            onChange={(e) => setEstadosLocales((prev) => ({ ...prev, [r.id]: e.target.value }))}
                          >
                            {ESTADOS_RECLAMO.map((e) => (
                              <option key={e} value={e}>{estadoLabel(e)}</option>
                            ))}
                          </select>
                          <div className="flex gap-2">
                            <button
                              className="flex-1 rounded-lg bg-rosales px-3 py-1 text-xs font-semibold text-white disabled:opacity-50"
                              disabled={!puede || guardandoId === r.id || estadoActual === r.estado}
                              title={puede ? undefined : `Área ${r.area} — solo lectura para tu rol`}
                              onClick={() => actualizarEstado(r)}
                            >
                              {guardandoId === r.id ? "Guardando…" : "Guardar"}
                            </button>
                            <button
                              className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                              onClick={() => abrirDetalle(r.id)}
                            >
                              Ver
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!cargando && reclamos.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      No hay reclamos para los filtros seleccionados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {cargando && <div className="p-4 text-center text-sm text-slate-500">Cargando…</div>}
        </div>
        </>
        )}
      </div>

      {detalle && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40" onClick={() => setDetalle(null)}>
          <aside
            className="h-full w-full max-w-lg overflow-y-auto bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">{detalle.codigo}</div>
                <h2 className="text-xl font-bold">{detalle.titulo}</h2>
              </div>
              <button
                className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-200"
                onClick={() => setDetalle(null)}
              >
                Cerrar
              </button>
            </div>

            <div className="mb-3 flex flex-wrap gap-2">
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold" style={{ color: detalle.categoria?.color }}>{detalle.categoria?.nombre}</span>
              <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-700">Área: {detalle.area || "sin asignar"}</span>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${estadoClase(detalle.estado)}`}>{estadoLabel(detalle.estado)}</span>
              {esReclamoVencido(detalle) && (
                <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-800">Vencido (+7 días)</span>
              )}
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${prioridadClase(detalle.prioridad)}`}>Prioridad {prioridadLabel(detalle.prioridad)}</span>
            </div>

            {!puedeOperar(detalle.area) && (
              <div className="mb-3 rounded-xl border border-orange-200 bg-orange-50 p-3 text-xs font-medium text-orange-800">
                🔒 Este reclamo corresponde al área <b>{detalle.area}</b> — podés verlo pero no modificarlo.
              </div>
            )}
            {detalle.subtipo && <p className="mb-2 text-xs font-semibold text-slate-500">{detalle.subtipo}</p>}
            <p className="mb-3 text-sm text-slate-600">{detalle.descripcion || "Sin descripción"}</p>

            <dl className="mb-3 grid grid-cols-2 gap-2 text-sm">
              <div><dt className="text-slate-400">Localidad</dt><dd className="font-semibold">{detalle.localidad?.nombre || "—"}</dd></div>
              <div><dt className="text-slate-400">Barrio</dt><dd className="font-semibold">{detalle.barrio || "—"}</dd></div>
              <div><dt className="text-slate-400">Adhesiones</dt><dd className="font-semibold">{detalle.adhesiones_count}</dd></div>
              <div><dt className="text-slate-400">Ubicación</dt><dd className="font-semibold">{detalle.lat.toFixed(5)}, {detalle.lon.toFixed(5)}</dd></div>
              <div className="col-span-2"><dt className="text-slate-400">Dirección</dt><dd>{detalle.direccion || "No informada"}</dd></div>
            </dl>

            {detalle.respuesta_publica && (
              <div className="mb-3 rounded-xl border border-rosales/40 bg-rosales-light p-3 text-sm">
                <p className="font-semibold text-rosales-dark">Respuesta pública</p>
                <p className="mt-1 text-rosales-dark/80">{detalle.respuesta_publica}</p>
              </div>
            )}

            {(detalle.fotos?.length || detalle.foto_url) ? (
              <div className="mb-4 grid grid-cols-2 gap-2">
                {(detalle.fotos?.length ? detalle.fotos.map((f) => f.url) : [detalle.foto_url as string]).map((url, i) => (
                  <a key={`${url}-${i}`} href={url} target="_blank" rel="noreferrer">
                    <img src={url} alt={`Foto ${i + 1}`} className="h-32 w-full rounded-xl border object-cover" />
                  </a>
                ))}
              </div>
            ) : (
              <p className="mb-4 text-sm text-slate-400">Sin fotografías.</p>
            )}

            {usuarios.length > 0 && (
              <div className="mb-4">
                <p className="mb-1 text-xs font-semibold uppercase text-slate-400">Asignado a</p>
                {puedeAsignar(detalle.area) ? (
                  <select
                    className="w-full rounded-lg border bg-white px-2 py-2 text-sm text-slate-900"
                    value={detalle.asignado_a ?? ""}
                    disabled={asignando}
                    onChange={(e) => asignar(e.target.value)}
                  >
                    <option value="">Sin asignar</option>
                    {usuarios
                      .filter((u) => (u.activo || u.id === detalle.asignado_a) && (esAdmin || u.area === sesion?.a))
                      .map((u) => (
                        <option key={u.id} value={u.id}>{u.nombre}{u.area ? ` — ${u.area}` : ""}</option>
                      ))}
                  </select>
                ) : (
                  <p className="text-sm font-medium text-slate-700">
                    {detalle.asignado?.nombre || "Sin asignar"}
                    {detalle.asignado?.area ? ` — ${detalle.asignado.area}` : ""}
                  </p>
                )}
              </div>
            )}

            {puedeDerivar(detalle.area) && areas.length > 0 && (
              <div className="mb-4">
                <p className="mb-1 text-xs font-semibold uppercase text-slate-400">Derivar a otra área</p>
                <select
                  className="w-full rounded-lg border bg-white px-2 py-2 text-sm text-slate-900"
                  value={detalle.area || ""}
                  onChange={(e) => e.target.value && e.target.value !== detalle.area && derivar(e.target.value)}
                >
                  <option value="" disabled={!!detalle.area}>{detalle.area ? "Elegir nueva área…" : "Sin área asignada"}</option>
                  {areas.filter((a) => a !== detalle.area).map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="mb-4">
              <p className="mb-1 text-xs font-semibold uppercase text-slate-400">Cambiar estado</p>
              <div className="flex gap-2">
                <select
                  className="flex-1 rounded-lg border bg-white px-2 py-2 text-slate-900 disabled:bg-slate-100 disabled:text-slate-400"
                  value={estadosLocales[detalle.id] || detalle.estado}
                  disabled={!puedeOperar(detalle.area)}
                  onChange={(e) => setEstadosLocales((prev) => ({ ...prev, [detalle.id]: e.target.value }))}
                >
                  {ESTADOS_RECLAMO.map((e) => (
                    <option key={e} value={e}>{estadoLabel(e)}</option>
                  ))}
                </select>
                <button
                  className="rounded-lg bg-rosales px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  disabled={!puedeOperar(detalle.area) || guardandoId === detalle.id || (estadosLocales[detalle.id] || detalle.estado) === detalle.estado}
                  onClick={() => actualizarEstado(detalle)}
                >
                  Guardar
                </button>
              </div>
              <p className="mt-1 text-xs text-slate-400">Si elegís «No corresponde», el motivo queda visible para el vecino.</p>
              {(estadosLocales[detalle.id] || detalle.estado) === "resuelto" && (
                <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2">
                  {fotoResolucion ? (
                    <div className="flex items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={fotoResolucion} alt="Foto de resolución" className="h-14 w-14 rounded-lg object-cover" />
                      <p className="flex-1 text-xs font-medium text-emerald-700">Foto de resolución adjunta — queda visible para el vecino.</p>
                      <button type="button" onClick={() => setFotoResolucion(null)} className="text-xs font-semibold text-slate-500 hover:text-red-600">Quitar</button>
                    </div>
                  ) : detalle.foto_resolucion_url ? (
                    <div className="flex items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={detalle.foto_resolucion_url} alt="Foto de resolución" className="h-14 w-14 rounded-lg object-cover" />
                      <p className="flex-1 text-xs font-medium text-emerald-700">Ya tiene foto de resolución.</p>
                      <label className="cursor-pointer text-xs font-semibold text-rosales hover:underline">
                        Cambiar
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && subirFotoResolucion(e.target.files[0])} />
                      </label>
                    </div>
                  ) : (
                    <label className="flex cursor-pointer items-center justify-center gap-2 text-xs font-semibold text-emerald-700">
                      {subiendoFotoRes ? "Subiendo foto…" : "📷 Adjuntar foto de resolución (opcional)"}
                      <input type="file" accept="image/*" className="hidden" disabled={subiendoFotoRes} onChange={(e) => e.target.files?.[0] && subirFotoResolucion(e.target.files[0])} />
                    </label>
                  )}
                </div>
              )}
              {reclamos.find((r) => r.id === detalle.id)?.email && (
                <p className="mt-1 text-xs text-slate-400">El vecino dejó su email ({reclamos.find((r) => r.id === detalle.id)?.email}) — le llega un aviso con cada cambio de estado.</p>
              )}
            </div>

            <Link
              href={`/admin/orden/${detalle.id}`}
              target="_blank"
              className="mb-4 flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200"
            >
              🖨️ Orden de trabajo para cuadrilla
            </Link>

            {esAdmin && detalle.estado !== "resuelto" && detalle.estado !== "no_corresponde" && (
              <div className="mb-4 rounded-xl border border-orange-200 bg-orange-50 p-3">
                <p className="mb-1 text-xs font-semibold uppercase text-orange-600">Fusionar duplicado</p>
                <p className="mb-2 text-xs text-slate-500">Si este reclamo repite otro, unilo al principal: se traspasan adhesiones, fotos y novedades.</p>
                <div className="flex gap-2">
                  <input
                    value={codigoPrincipal}
                    onChange={(e) => setCodigoPrincipal(e.target.value)}
                    placeholder="Código principal (REC-…)"
                    className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                  <button
                    onClick={fusionar}
                    disabled={fusionando || !codigoPrincipal.trim()}
                    className="rounded-lg bg-orange-600 px-3 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
                  >
                    {fusionando ? "…" : "Unir"}
                  </button>
                </div>
              </div>
            )}

            <h3 className="mb-2 text-sm font-bold text-slate-800">Historial de estados</h3>
            <div className="mb-5 space-y-2">
              {(detalle.historial || []).map((h) => (
                <div key={h.id} className="rounded-lg bg-slate-50 p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{estadoLabel(h.estado)}</span>
                    <span className="text-xs text-slate-400">{formatDate(h.created_at)}</span>
                  </div>
                  {h.nota && <p className="mt-1 text-slate-500">{h.nota}</p>}
                </div>
              ))}
              {!(detalle.historial || []).length && <p className="text-sm text-slate-400">Sin historial</p>}
            </div>

            <h3 className="mb-2 text-sm font-bold text-slate-800">Novedades internas</h3>
            <div className="mb-2 flex gap-2">
              <input
                className="flex-1 rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100"
                placeholder={puedeOperar(detalle.area) ? "Registrar respuesta o novedad…" : "Solo lectura — reclamo de otra área"}
                value={nuevaNovedad}
                disabled={!puedeOperar(detalle.area)}
                onChange={(e) => setNuevaNovedad(e.target.value)}
                maxLength={1000}
              />
              <button
                className="rounded-lg bg-slate-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                disabled={!puedeOperar(detalle.area) || guardandoNovedad || !nuevaNovedad.trim()}
                onClick={agregarNovedad}
              >
                {guardandoNovedad ? "…" : "Agregar"}
              </button>
            </div>
            <div className="space-y-2">
              {novedades.map((n) => (
                <div key={n.id} className="rounded-lg border bg-slate-50 p-3 text-sm">
                  <p className="text-slate-700">{n.texto}</p>
                  <p className="mt-1 text-xs text-slate-400">{n.autor} · {formatDate(n.created_at)}</p>
                </div>
              ))}
              {!novedades.length && <p className="text-sm text-slate-400">Sin novedades registradas.</p>}
            </div>

            {auditoria.length > 0 && (
              <>
                <h3 className="mb-2 mt-5 text-sm font-bold text-slate-800">Auditoría</h3>
                <div className="space-y-1">
                  {auditoria.map((a) => (
                    <div key={a.id} className="flex items-baseline justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                      <span className="text-slate-600">{a.detalle || a.accion}</span>
                      <span className="shrink-0 text-slate-400">{a.operador} · {formatDate(a.created_at)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}
