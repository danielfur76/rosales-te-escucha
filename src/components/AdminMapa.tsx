"use client";

import { useEffect, useRef, useState } from "react";
import * as L from "leaflet";
import { MarkerClusterGroup } from "leaflet.markercluster";
import { HeatLayer } from "leaflet.heat";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import type { Reclamo } from "@/types";

export const ESTADO_COLORES: Record<string, string> = {
  recibido: "#0ea5e9",
  en_evaluacion: "#f59e0b",
  derivado: "#8b5cf6",
  en_proceso: "#2563eb",
  resuelto: "#16a34a",
  no_corresponde: "#64748b",
};

export default function AdminMapa({ reclamos }: { reclamos: Reclamo[] }) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const clusterRef = useRef<MarkerClusterGroup | null>(null);
  const heatRef = useRef<HeatLayer | null>(null);
  const ajustadoRef = useRef(false);
  const [modo, setModo] = useState<"markers" | "heat">("markers");
  const [catFiltro, setCatFiltro] = useState("");

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return;

    const lat = Number(process.env.NEXT_PUBLIC_DEFAULT_LAT || "-38.8805");
    const lon = Number(process.env.NEXT_PUBLIC_DEFAULT_LON || "-62.07503");
    const zoom = Number(process.env.NEXT_PUBLIC_DEFAULT_ZOOM || "11");

    const map = L.map(mapRef.current, { zoomControl: true, attributionControl: true }).setView([lat, lon], zoom);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap contributors",
    }).addTo(map);

    const cluster = new MarkerClusterGroup({
      iconCreateFunction: (clusterMarker) =>
        L.divIcon({
          className: "",
          html: `<div class="cluster-marker">${clusterMarker.getChildCount()}</div>`,
          iconSize: [38, 38],
          iconAnchor: [19, 19],
        }),
    });
    map.addLayer(cluster as unknown as L.Layer);
    mapInstanceRef.current = map;
    clusterRef.current = cluster;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      clusterRef.current = null;
      heatRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const cluster = clusterRef.current;
    if (!map || !cluster) return;

    if (heatRef.current) {
      map.removeLayer(heatRef.current as unknown as L.Layer);
      heatRef.current = null;
    }

    if (modo === "heat") {
      map.removeLayer(cluster as unknown as L.Layer);
      const puntos = reclamos
        .filter((r) => !catFiltro || r.categoria_id === Number(catFiltro))
        .map((r) => [r.lat, r.lon, 1 + (r.adhesiones_count || 0)] as [number, number, number]);
      const heat = new HeatLayer(puntos, { radius: 30, blur: 24, maxZoom: 15 });
      map.addLayer(heat as unknown as L.Layer);
      heatRef.current = heat;
    } else {
      map.addLayer(cluster as unknown as L.Layer);
    }
  }, [modo, reclamos, catFiltro]);

  useEffect(() => {
    const cluster = clusterRef.current;
    const map = mapInstanceRef.current;
    if (!cluster || !map) return;
    cluster.clearLayers();

    reclamos.forEach((r) => {
      const color = ESTADO_COLORES[r.estado] || "#64748b";
      const marker = L.marker([r.lat, r.lon], {
        icon: L.divIcon({
          className: "",
          html: `<div style="width:16px;height:16px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.45)"></div>`,
          iconSize: [16, 16],
          iconAnchor: [8, 8],
        }),
      });
      marker.bindTooltip(`${r.codigo} · ${r.titulo}`, { direction: "top" });
      cluster.addLayer(marker);
    });

    if (!ajustadoRef.current && reclamos.length) {
      const bounds = L.latLngBounds(reclamos.map((r) => [r.lat, r.lon] as [number, number]));
      map.fitBounds(bounds.pad(0.15));
      ajustadoRef.current = true;
    }
  }, [reclamos]);

  return (
    <div>
      <div className="mb-2 flex gap-1">
        <button
          type="button"
          onClick={() => setModo("markers")}
          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
            modo === "markers" ? "border-rosales bg-rosales text-white" : "bg-white text-slate-600"
          }`}
        >
          Marcadores
        </button>
        <button
          type="button"
          onClick={() => setModo("heat")}
          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
            modo === "heat" ? "border-rosales bg-rosales text-white" : "bg-white text-slate-600"
          }`}
        >
          Mapa de calor
        </button>
        {modo === "heat" && (
          <select
            className="rounded-lg border bg-white px-2 py-1.5 text-xs font-medium text-slate-900"
            value={catFiltro}
            onChange={(e) => setCatFiltro(e.target.value)}
          >
            <option value="">Todas las categorías</option>
            {[...new Map(reclamos.map((r) => [r.categoria_id, r.categoria?.nombre || "Sin categoría"])).entries()]
              .sort((a, b) => a[1].localeCompare(b[1]))
              .map(([id, nombre]) => (
                <option key={id} value={id}>{nombre}</option>
              ))}
          </select>
        )}
      </div>
      <div ref={mapRef} className="h-[420px] w-full overflow-hidden rounded-xl border" />
    </div>
  );
}
