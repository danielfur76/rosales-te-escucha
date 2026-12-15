"use client";

import { FormEvent, Fragment, type TouchEvent, useCallback, useEffect, useRef, useState } from "react";
import * as L from "leaflet";
import { MarkerClusterGroup } from "leaflet.markercluster";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import type { Categoria, HistorialEstado, Localidad, Reclamo, ResultadoGeocodificacion } from "@/types";
import { CENTROIDES_LOCALIDADES, DISCLAIMER_ESTACIONAMIENTO, ESTADOS_RECLAMO, puntoEnPoligono, SUBTIPOS_ESTACIONAMIENTO } from "@/lib/catalogos";
import {
  compressImage,
  estadoClase,
  estadoLabel,
  formatDate,
  getSessionId,
  prioridadClase,
  prioridadLabel,
} from "@/lib/client";

type ModoMapa = "view" | "create";

const ESTADOS = [
  { value: "", label: "Todos los estados" },
  ...ESTADOS_RECLAMO.map((e) => ({ value: e, label: estadoLabel(e) })),
] as const;

function reclamoIcon(reclamo: Reclamo) {
  const color = reclamo.categoria?.color || "#3692BD";
  const texto = reclamo.adhesiones_count > 0 ? String(reclamo.adhesiones_count) : "";
  return L.divIcon({
    className: "",
    html: `<div class="reclamo-marker" style="background:${color}">${texto}</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

function pendingIcon() {
  return L.divIcon({
    className: "",
    html: '<div class="pending-marker"></div>',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export default function MapaReclamos() {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const clusterRef = useRef<MarkerClusterGroup | null>(null);
  const pendingMarkerRef = useRef<L.Marker | null>(null);
  const loadRef = useRef<(() => Promise<void>) | null>(null);
  const modeRef = useRef<ModoMapa>("view");

  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [localidades, setLocalidades] = useState<Localidad[]>([]);
  const [reclamos, setReclamos] = useState<Reclamo[]>([]);
  const [categoriaFiltro, setCategoriaFiltro] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState("");

  const [selected, setSelected] = useState<(Reclamo & { historial?: HistorialEstado[] }) | null>(null);
  const [modo, setModo] = useState<ModoMapa>("view");
  const [pending, setPending] = useState<{ lat: number; lon: number } | null>(null);
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const [descripcion, setDescripcion] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [subtipo, setSubtipo] = useState("");
  const [localidadId, setLocalidadId] = useState("");
  const [barrio, setBarrio] = useState("");
  const [emailVecino, setEmailVecino] = useState("");
  const [direccion, setDireccion] = useState("");
  const [fotos, setFotos] = useState<{ dataUrl: string; nombre: string }[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [resultadosGeo, setResultadosGeo] = useState<ResultadoGeocodificacion[]>([]);
  const [duplicados, setDuplicados] = useState<Reclamo[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [adheriendo, setAdheriendo] = useState(false);
  const [buscandoGeo, setBuscandoGeo] = useState(false);
  const [geoConsultado, setGeoConsultado] = useState(false);
  const [mostrandoCamara, setMostrandoCamara] = useState(false);
  const [mostrarAyuda, setMostrarAyuda] = useState(false);
  const [mostrarInfo, setMostrarInfo] = useState(false);
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [mostrarBienvenida, setMostrarBienvenida] = useState(
    () => typeof window !== "undefined" && localStorage.getItem("rte_sin_bienvenida") !== "1"
  );
  const [noMostrarBienvenida, setNoMostrarBienvenida] = useState(false);
  const [formOculto, setFormOculto] = useState(false);
  const [metodoUbicacion, setMetodoUbicacion] = useState<"mapa" | "direccion" | "gps" | null>(null);
  const [iosBannerOculto, setIosBannerOculto] = useState(false);
  const [esIOS] = useState(() => {
    if (typeof navigator === "undefined" || typeof window === "undefined") return false;
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    return ios && !standalone && localStorage.getItem("rte_ios_banner") !== "1";
  });
  const [reclamoCreado, setReclamoCreado] = useState<{ id: string; codigo: string } | null>(null);

  const cerrarBienvenida = (crearReclamo = false) => {
    if (noMostrarBienvenida) localStorage.setItem("rte_sin_bienvenida", "1");
    setMostrarBienvenida(false);
    if (crearReclamo) setModo("create");
  };
  const [website, setWebsite] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const refUbicacion = useRef<HTMLDivElement>(null);
  const refCategoria = useRef<HTMLDivElement>(null);
  const refDetalles = useRef<HTMLLabelElement>(null);
  const refPublicar = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const seleccionarPuntoRef = useRef<(p: { lat: number; lon: number }, volverAlForm?: boolean) => void>(() => {});
  const reverseGeoSeq = useRef(0);
  const sheetDragY = useRef<number | null>(null);

  // Gestos tipo bottom-sheet: arrastrar hacia abajo desde el encabezado cierra el panel (móvil)
  const onSheetTouchStart = (e: TouchEvent) => {
    sheetDragY.current = e.touches[0].clientY;
  };
  const onSheetTouchEnd = (e: TouchEvent, cerrar: () => void) => {
    if (sheetDragY.current !== null && e.changedTouches[0].clientY - sheetDragY.current > 60) cerrar();
    sheetDragY.current = null;
  };

  const cargarReclamos = useCallback(async () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const bounds = map.getBounds();
    const bbox = `${bounds.getWest()},${bounds.getSouth()},${bounds.getEast()},${bounds.getNorth()}`;
    const params = new URLSearchParams({ bbox });
    if (categoriaFiltro) params.set("categoria", categoriaFiltro);
    if (estadoFiltro) params.set("estado", estadoFiltro);

    setCargando(true);
    try {
      const res = await fetch(`/api/v1/reclamos?${params.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok) setReclamos(data.reclamos || []);
    } finally {
      setCargando(false);
    }
  }, [categoriaFiltro, estadoFiltro]);

  const abrirDetalle = useCallback(async (id: string) => {
    setModo("view");
    const res = await fetch(`/api/v1/reclamos/${id}`, { cache: "no-store" });
    const data = await res.json();
    if (res.ok) setSelected(data.reclamo);
  }, []);

  useEffect(() => {
    modeRef.current = modo;
  }, [modo]);

  useEffect(() => {
    loadRef.current = cargarReclamos;
  }, [cargarReclamos]);

  useEffect(() => {
    let activo = true;
    fetch("/api/v1/categorias", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (activo) setCategorias(data.categorias || []);
      })
      .catch(() => {});
    fetch("/api/v1/localidades", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (activo) setLocalidades(data.localidades || []);
      })
      .catch(() => {});
    return () => {
      activo = false;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return;

    // Ensure container has dimensions before initializing Leaflet (fixes mobile black screen)
    const initMap = () => {
      if (!mapRef.current || mapInstanceRef.current) return;
      
      const rect = mapRef.current.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        // Container not ready, retry on next frame
        requestAnimationFrame(initMap);
        return;
      }

      const lat = Number(process.env.NEXT_PUBLIC_DEFAULT_LAT || "-38.8805");
      const lon = Number(process.env.NEXT_PUBLIC_DEFAULT_LON || "-62.07503");
      const zoom = Number(process.env.NEXT_PUBLIC_DEFAULT_ZOOM || "13");

      const map = L.map(mapRef.current, {
        zoomControl: false,
        attributionControl: true,
        preferCanvas: true, // Better performance on mobile
      }).setView([lat, lon], zoom);

      L.control.zoom({ position: "topright" }).addTo(map);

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
        spiderfyOnMaxZoom: true,
        showCoverageOnHover: false,
        zoomToBoundsOnClick: true,
      });
      map.addLayer(cluster as unknown as L.Layer);
      clusterRef.current = cluster;
      mapInstanceRef.current = map;

      map.on("moveend", () => loadRef.current?.());
      map.on("zoomend", () => loadRef.current?.());
      map.on("click", (event) => {
        if (modeRef.current === "create") {
          seleccionarPuntoRef.current({ lat: event.latlng.lat, lon: event.latlng.lng });
          setDireccion("");
        }
      });

      loadRef.current?.();

      return () => {
        map.remove();
        mapInstanceRef.current = null;
        clusterRef.current = null;
        pendingMarkerRef.current = null;
      };
    };

    initMap();
  }, []);

  useEffect(() => {
    loadRef.current?.();
  }, [categoriaFiltro, estadoFiltro]);

  useEffect(() => {
    const cluster = clusterRef.current;
    if (!cluster) return;
    cluster.clearLayers();

    reclamos.forEach((reclamo) => {
      const marker = L.marker([reclamo.lat, reclamo.lon], { icon: reclamoIcon(reclamo) });
      marker.on("click", () => abrirDetalle(reclamo.id));
      cluster.addLayer(marker);
    });
  }, [reclamos, abrirDetalle]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || modo !== "create") {
      pendingMarkerRef.current?.remove();
      pendingMarkerRef.current = null;
      return;
    }
    if (!pending) return;

    pendingMarkerRef.current?.remove();
    const marker = L.marker([pending.lat, pending.lon], {
      draggable: true,
      icon: pendingIcon(),
    }).addTo(map);
    marker.on("dragend", () => {
      const position = marker.getLatLng();
      seleccionarPuntoRef.current({ lat: position.lat, lon: position.lng }, false);
      setDireccion("");
    });
    pendingMarkerRef.current = marker;

    return () => {
      marker.remove();
      pendingMarkerRef.current = null;
    };
  }, [modo, pending]);

  useEffect(() => {
    if (!busqueda.trim() || busqueda.trim().length < 3 || modo !== "create") {
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      try {
        setBuscandoGeo(true);
        const res = await fetch(`/api/v1/geocode?q=${encodeURIComponent(busqueda.trim())}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const data = await res.json();
        if (res.ok) setResultadosGeo(data.resultados || []);
      } catch {
        // La búsqueda es best-effort; el usuario puede elegir punto en el mapa.
      } finally {
        setBuscandoGeo(false);
        setGeoConsultado(true);
      }
    }, 600);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [busqueda, modo]);

  const elegirLocalidad = (nuevo: string) => {
    setLocalidadId(nuevo);
    // Si la categoría elegida no aplica en la nueva localidad, se deselecciona
    const cat = categorias.find((c) => String(c.id) === categoriaId);
    if (cat && nuevo && cat.localidades_excluidas?.includes(Number(nuevo))) {
      setCategoriaId("");
      setSubtipo("");
    }
  };

  const seleccionarPunto = (point: { lat: number; lon: number }, volverAlForm = true) => {
    if (!puntoEnPoligono(point.lat, point.lon)) {
      setMensaje("El punto está fuera del Municipio de Coronel Rosales");
      return;
    }
    setPending(point);
    if (volverAlForm) setFormOculto(false);
    let mejorId: number | null = null;
    let mejorDist = Infinity;
    for (const loc of localidades) {
      const centroide = CENTROIDES_LOCALIDADES[loc.nombre];
      if (!centroide) continue;
      const d = (centroide.lat - point.lat) ** 2 + (centroide.lon - point.lon) ** 2;
      if (d < mejorDist) {
        mejorDist = d;
        mejorId = loc.id;
      }
    }
    if (mejorId !== null) elegirLocalidad(String(mejorId));

    reverseGeoSeq.current += 1;
    const seq = reverseGeoSeq.current;
    fetch(`/api/v1/geocode?lat=${point.lat}&lon=${point.lon}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (seq !== reverseGeoSeq.current || !data?.resultado) return;
        const r = data.resultado as ResultadoGeocodificacion;
        setDireccion((prev) => prev || r.display_name);
        if (r.barrio) setBarrio((prev) => prev || r.barrio!);
      })
      .catch(() => {
        // El reverse geocode es best-effort; el usuario puede escribir la dirección a mano.
      });
  };

  useEffect(() => {
    seleccionarPuntoRef.current = seleccionarPunto;
  });

  const centrarEnUbicacion = () => {
    if (!navigator.geolocation) {
      setMensaje("Tu navegador no soporta geolocalización");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point = { lat: position.coords.latitude, lon: position.coords.longitude };
        seleccionarPunto(point);
        setDireccion("");
        mapInstanceRef.current?.flyTo([point.lat, point.lon], 17);
      },
      () => setMensaje("No se pudo obtener la ubicación GPS")
    );
  };

  const seleccionarResultado = (resultado: ResultadoGeocodificacion) => {
    const point = { lat: resultado.lat, lon: resultado.lon };
    seleccionarPunto(point);
    setDireccion(resultado.display_name);
    setBusqueda(resultado.display_name);
    if (resultado.barrio) setBarrio(resultado.barrio);
    setResultadosGeo([]);
    mapInstanceRef.current?.flyTo([point.lat, point.lon], 17);
  };

  const actualizarBusqueda = (value: string) => {
    setBusqueda(value);
    setGeoConsultado(false);
    if (value.trim().length < 3) setResultadosGeo([]);
  };

  const categoriaSeleccionada = categorias.find((c) => String(c.id) === categoriaId) || null;
  const requiereSubtipo = Boolean(categoriaSeleccionada?.subtipo_requerido);

  const pasoActual = !pending ? 1 : !categoriaId ? 2 : (requiereSubtipo && !subtipo) || descripcion.trim().length < 10 ? 3 : 4;
  const PASOS = ["Ubicación", "Categoría", "Detalles", "Publicar"];
  const hintPaso =
    pasoActual === 1
      ? "Marcá el punto en el mapa, usá tu GPS o buscá una dirección"
      : pasoActual === 2
        ? "Ahora elegí la categoría del problema"
        : pasoActual === 3
          ? requiereSubtipo && !subtipo
            ? "Elegí el tipo de infracción"
            : "Contanos qué pasa — cuantos más detalles, mejor"
          : "Todo listo — publicá tu reclamo";
  const esEstacionamiento = categoriaSeleccionada?.nombre === "Estacionamiento indebido";

  const chipPaso = (n: number) => (
    <span
      className={`mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full align-middle text-[10px] font-bold ${
        n < pasoActual
          ? "bg-green-500 text-white"
          : n === pasoActual
            ? "bg-rosales text-white"
            : "bg-slate-300 text-slate-600"
      }`}
    >
      {n < pasoActual ? "✓" : n}
    </span>
  );

  useEffect(() => {
    if (modo !== "create" || formOculto) return;
    const target =
      pasoActual === 1 ? refUbicacion
        : pasoActual === 2 ? refCategoria
          : pasoActual === 3 ? refDetalles
            : refPublicar;
    target.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [pasoActual, modo, formOculto]);

  const agregarFotos = async (files: FileList | null) => {
    if (!files?.length) return;
    const disponibles = 4 - fotos.length;
    if (disponibles <= 0) {
      setMensaje("Máximo 4 fotos por reclamo");
      return;
    }
    const seleccionados = Array.from(files).slice(0, disponibles);
    for (const file of seleccionados) {
      try {
        const dataUrl = await compressImage(file);
        if (dataUrl) setFotos((prev) => [...prev, { dataUrl, nombre: file.name }]);
      } catch {
        setMensaje("No se pudo comprimir una imagen");
      }
    }
  };

  const quitarFoto = (index: number) => {
    setFotos((prev) => prev.filter((_, i) => i !== index));
  };

  const verificarDuplicados = async () => {
    if (!pending || !categoriaId) return [];
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch("/api/v1/reclamos/verificar-cercanos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lat: pending.lat,
          lon: pending.lon,
          categoria_id: Number(categoriaId),
          subtipo: subtipo || null,
          radio: 40,
        }),
        signal: controller.signal,
      });
      const data = await res.json();
      return res.ok ? data.reclamos || [] : [];
    } finally {
      clearTimeout(timeout);
    }
  };

  const crearReclamo = async () => {
    if (!pending || !categoriaId || descripcion.trim().length < 10) return;
    if (requiereSubtipo && !subtipo) return;
    setEnviando(true);
    try {
      let direccionFinal = direccion.trim();
      if (!direccionFinal) {
        try {
          const geoRes = await fetch(`/api/v1/geocode?lat=${pending.lat}&lon=${pending.lon}`);
          const geoData = await geoRes.json();
          if (geoRes.ok && geoData?.resultado?.display_name) {
            direccionFinal = geoData.resultado.display_name;
            setDireccion(direccionFinal);
            if (geoData.resultado.barrio) setBarrio((prev) => prev || geoData.resultado.barrio);
          }
        } catch {
          // Si el reverse falla, el reclamo se envía sin dirección igual.
        }
      }

      const urlsFotos: string[] = [];
      for (const foto of fotos) {
        const upload = await fetch("/api/v1/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image: foto.dataUrl }),
        });
        const uploadData = await upload.json();
        if (!upload.ok) throw new Error(uploadData.error || "No se pudo subir una foto");
        urlsFotos.push(uploadData.url);
      }

      const res = await fetch("/api/v1/reclamos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoria_id: Number(categoriaId),
          titulo: (() => {
            const base = subtipo || categorias.find((c) => String(c.id) === categoriaId)?.nombre || "Reclamo";
            const loc = localidades.find((l) => String(l.id) === localidadId)?.nombre;
            return `${base}${loc ? ` en ${loc}` : ""}`;
          })(),
          descripcion: descripcion.trim(),
          lat: pending.lat,
          lon: pending.lon,
          direccion: direccionFinal || null,
          foto_url: urlsFotos[0] || null,
          fotos: urlsFotos,
          localidad_id: localidadId ? Number(localidadId) : null,
          barrio: barrio || null,
          subtipo: subtipo || null,
          email: emailVecino.trim() || null,
          session_id: getSessionId(),
          website,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo crear el reclamo");

      setDescripcion("");
      setCategoriaId("");
      setSubtipo("");
      setLocalidadId("");
      setBarrio("");
      setDireccion("");
      setEmailVecino("");
      setFotos([]);
      setBusqueda("");
      setMetodoUbicacion(null);
      setPending(null);
      setDuplicados([]);
      setModo("view");
      await cargarReclamos();
      if (data.reclamo?.id) {
        setReclamoCreado({ id: data.reclamo.id, codigo: data.reclamo.codigo });
        await abrirDetalle(data.reclamo.id);
      } else {
        setMensaje("Reclamo creado");
      }
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : "No se pudo crear el reclamo");
    } finally {
      setEnviando(false);
    }
  };

  const submitReclamo = async (event: FormEvent) => {
    event.preventDefault();
    if (!pending || !categoriaId || (requiereSubtipo && !subtipo) || descripcion.trim().length < 10) {
      setMensaje("Completá categoría, subtipo si corresponde, descripción y elegí una ubicación en el mapa");
      return;
    }

    setEnviando(true);
    try {
      const cercanos = await verificarDuplicados();
      if (cercanos.length && !duplicados.length) {
        setDuplicados(cercanos);
        setEnviando(false);
        return;
      }
      await crearReclamo();
    } catch (error) {
      const abortado = error instanceof Error && error.name === "AbortError";
      setMensaje(abortado ? "La verificación tardó demasiado, intentá de nuevo" : "No se pudo verificar duplicados");
      setEnviando(false);
    }
  };

  const adherirseA = async (reclamo: Reclamo) => {
    setAdheriendo(true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(`/api/v1/reclamos/${reclamo.id}/adhesion`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: getSessionId() }),
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo adherir");
      setDescripcion("");
      setCategoriaId("");
      setSubtipo("");
      setLocalidadId("");
      setBarrio("");
      setDireccion("");
      setEmailVecino("");
      setFotos([]);
      setBusqueda("");
      setMetodoUbicacion(null);
      setPending(null);
      setDuplicados([]);
      setModo("view");
      setMensaje(data.ya_adhirio ? "Ya habías confirmado este reclamo" : "Adhesión registrada");
      if (selected?.id === reclamo.id) setSelected(data.reclamo);
      await cargarReclamos();
      await abrirDetalle(reclamo.id);
    } catch (error) {
      const abortado = error instanceof Error && error.name === "AbortError";
      setMensaje(abortado ? "La operación tardó demasiado, probá de nuevo" : error instanceof Error ? error.message : "No se pudo adherir");
    } finally {
      clearTimeout(timeout);
      setAdheriendo(false);
    }
  };

  const adherirseSeleccionado = async () => {
    if (!selected) return;
    setAdheriendo(true);
    try {
      const res = await fetch(`/api/v1/reclamos/${selected.id}/adhesion`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: getSessionId() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo adherir");
      setSelected(data.reclamo);
      setMensaje(data.ya_adhirio ? "Ya habías confirmado este reclamo" : "Confirmaste que sigue igual");
      await cargarReclamos();
    } catch (error) {
      setMensaje(error instanceof Error ? error.message : "No se pudo adherir");
    } finally {
      setAdheriendo(false);
    }
  };

  const tomarFoto = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      setMostrandoCamara(true);
    } catch (e) {
      setMensaje("No se pudo acceder a la cámara");
    }
  };

  const capturarFoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], `foto-${Date.now()}.jpg`, { type: "image/jpeg" });
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      agregarFotos(dataTransfer.files);
      cerrarCamara();
    }, "image/jpeg", 0.8);
  };

  useEffect(() => {
    if (mostrandoCamara && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [mostrandoCamara]);

  const cerrarCamara = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setMostrandoCamara(false);
  };


  return (
    <div className="flex h-[100dvh] w-full flex-col bg-slate-100">
      <header className="z-20 flex flex-wrap items-center gap-3 border-b border-rosales-dark bg-rosales px-4 py-3 text-white shadow-sm">
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold">Rosales Te Escucha</h1>
          <p className="truncate text-xs text-white/80">Participación ciudadana</p>
        </div>
        <div className="ml-auto flex flex-nowrap items-center gap-2 overflow-x-auto whitespace-nowrap [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            className="rounded-lg bg-rosales-accent px-4 py-2 text-sm font-semibold text-white hover:bg-rosales-accentDark"
            onClick={() => {
              setModo("create");
              setSelected(null);
            }}
          >
            Nuevo reclamo
          </button>
          <a className="rounded-lg border border-white/40 bg-white/10 px-3 py-2 text-sm font-medium text-white hover:bg-white/20" href="/seguimiento">
            Mi reclamo
          </a>
          <a className="rounded-lg border border-white/40 bg-white/10 px-3 py-2 text-sm font-medium text-white hover:bg-white/20" href="/transparencia" title="Estadísticas públicas">
            📊
          </a>
          <button
            type="button"
            className="flex items-center rounded-lg border border-white/40 bg-white/10 px-3 py-2 text-sm font-bold text-white hover:bg-white/20"
            onClick={() => setMostrarAyuda(true)}
            title="¿Cómo hacer un reclamo?"
            aria-label="Ayuda: cómo hacer un reclamo"
          >
            ?
          </button>
          <button
            type="button"
            className="flex items-center rounded-lg border border-white/40 bg-white/10 px-3 py-2 text-sm font-bold text-white hover:bg-white/20"
            onClick={() => setMostrarInfo(true)}
            title="Acerca de la aplicación"
            aria-label="Acerca de la aplicación"
          >
            ⓘ
          </button>
          <a
            className="flex items-center rounded-lg border border-white/40 bg-white/10 p-2 text-white hover:bg-white/20"
            href="/admin"
            title="Administración municipal"
            aria-label="Administración municipal"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
              <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
            </svg>
          </a>
        </div>
      </header>

      <div className="relative flex-1 overflow-hidden">
        <div ref={mapRef} className="absolute inset-0 z-0" />

        <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-start gap-2">
          <div className="pointer-events-auto rounded-lg bg-white/95 px-3 py-2 text-sm shadow">
            {cargando ? "Cargando reclamos…" : `${reclamos.length} reclamos visibles`}
          </div>
          <div className="pointer-events-auto relative">
            <button
              type="button"
              className="flex items-center gap-1.5 rounded-lg bg-white/95 px-3 py-2 text-sm font-semibold text-slate-700 shadow hover:bg-white"
              onClick={() => setMostrarFiltros((v) => !v)}
              title="Filtrar reclamos"
              aria-label="Filtrar reclamos"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                <path d="M10 18h4v-2h-4v2zM3 6v2h18V6H3zm3 7h12v-2H6v2z" />
              </svg>
              Filtros
              {(categoriaFiltro || estadoFiltro) && (
                <span className="h-2 w-2 rounded-full bg-rosales-accent" />
              )}
            </button>
            {mostrarFiltros && (
              <div className="absolute left-0 top-11 flex w-64 flex-col gap-2 rounded-xl border bg-white p-3 shadow-xl">
                <select
                  className="w-full rounded-lg border px-3 py-2 text-sm text-slate-900"
                  value={categoriaFiltro}
                  onChange={(e) => setCategoriaFiltro(e.target.value)}
                >
                  <option value="">Todas las categorías</option>
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>{c.nombre}</option>
                  ))}
                </select>
                <select
                  className="w-full rounded-lg border px-3 py-2 text-sm text-slate-900"
                  value={estadoFiltro}
                  onChange={(e) => setEstadoFiltro(e.target.value)}
                >
                  {ESTADOS.map((e) => (
                    <option key={e.value} value={e.value}>{e.label}</option>
                  ))}
                </select>
                {(categoriaFiltro || estadoFiltro) && (
                  <button
                    type="button"
                    className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                    onClick={() => {
                      setCategoriaFiltro("");
                      setEstadoFiltro("");
                    }}
                  >
                    Limpiar filtros
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {modo === "create" && formOculto && (
          <div className="absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-30 flex w-max max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-full bg-white px-3 py-2 text-sm shadow-xl">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4 shrink-0 text-rosales">
              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
            </svg>
            <span className="truncate text-slate-700">Tocá el mapa para marcar el punto</span>
            <button
              type="button"
              className="shrink-0 rounded-full bg-rosales px-3 py-1 text-xs font-semibold text-white hover:bg-rosales-dark"
              onClick={() => setFormOculto(false)}
            >
              Volver
            </button>
          </div>
        )}

        {modo === "create" && !formOculto && (
          <form
            onSubmit={submitReclamo}
            className="absolute z-20 max-h-[82dvh] w-full overflow-y-auto rounded-t-3xl border bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl left-0 right-0 bottom-0 sm:left-auto sm:right-4 sm:top-20 sm:bottom-4 sm:w-[430px] sm:rounded-3xl sm:pb-4 sm:max-h-[78dvh]"
          >
            <div
              className="sticky top-0 z-10 -mx-4 -mt-4 mb-3 bg-white px-4 pt-4 touch-pan-y"
              onTouchStart={onSheetTouchStart}
              onTouchEnd={(e) => onSheetTouchEnd(e, () => setModo("view"))}
            >
              <div className="mx-auto -mt-1.5 mb-3 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden" />
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Nuevo reclamo</h2>
                  <p className="text-xs text-slate-500">Tocá el mapa, arrastrá el pin o buscá una dirección.</p>
                </div>
                <button
                  type="button"
                  className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-200"
                  onClick={() => setModo("view")}
                >
                  Cerrar
                </button>
              </div>

              <div className="mb-2">
                <div className="mb-2 flex items-center">
                  {PASOS.map((label, i) => {
                    const n = i + 1;
                    const done = n < pasoActual;
                    return (
                      <Fragment key={n}>
                        <div
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            done
                              ? "bg-green-500 text-white"
                              : n === pasoActual
                                ? "bg-rosales text-white ring-4 ring-rosales/25"
                                : "bg-slate-200 text-slate-500"
                          }`}
                          title={label}
                        >
                          {done ? "✓" : n}
                        </div>
                        {i < PASOS.length - 1 && (
                          <div className={`h-0.5 flex-1 ${done ? "bg-green-500" : "bg-slate-200"}`} />
                        )}
                      </Fragment>
                    );
                  })}
                </div>
                <p className="text-xs font-semibold text-rosales-dark">
                  Paso {pasoActual} de 4 · {PASOS[pasoActual - 1]} — {hintPaso}
                </p>
              </div>
            </div>

            <div aria-hidden="true" className="absolute -left-[9999px] top-0 h-0 w-0 overflow-hidden">
              <label>
                Website
                <input
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </label>
            </div>

            <div ref={refUbicacion} className="mb-3 scroll-mt-40">
              <p className="mb-1 text-sm font-medium text-slate-700">{chipPaso(1)}¿Dónde está el problema?</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { key: "mapa", label: "En el mapa", icono: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" },
                    { key: "direccion", label: "Dirección", icono: "M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" },
                    { key: "gps", label: "Mi GPS", icono: "M12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4zm8.94 3c-.46-4.17-3.77-7.48-7.94-7.94V1h-2v2.06C6.83 3.52 3.52 6.83 3.06 11H1v2h2.06c.46 4.17 3.77 7.48 7.94 7.94V23h2v-2.06c4.17-.46 7.48-3.77 7.94-7.94H23v-2h-2.06zM12 19c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 transition ${
                      metodoUbicacion === m.key
                        ? "border-rosales bg-rosales-light/50 text-rosales-dark"
                        : "border-slate-200 bg-white text-slate-600 hover:border-rosales/40"
                    }`}
                    onClick={() => {
                      setMetodoUbicacion(m.key);
                      if (m.key === "mapa") setFormOculto(true);
                      if (m.key === "gps") centrarEnUbicacion();
                    }}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
                      <path d={m.icono} />
                    </svg>
                    <span className="text-[11px] font-semibold">{m.label}</span>
                  </button>
                ))}
              </div>

              {metodoUbicacion === "direccion" && (
                <input
                  className="mt-2 w-full rounded-lg border bg-white px-3 py-2 text-slate-900"
                  value={busqueda}
                  onChange={(e) => actualizarBusqueda(e.target.value)}
                  placeholder="Ej: Av. San Martín y Roque Sáenz Peña"
                  autoFocus
                />
              )}
              {metodoUbicacion === "direccion" && buscandoGeo && (
                <p className="mt-2 rounded-lg border bg-white px-3 py-2 text-sm text-slate-500">
                  Buscando…
                </p>
              )}
              {metodoUbicacion === "direccion" && !buscandoGeo && geoConsultado && resultadosGeo.length === 0 && (
                <p className="mt-2 rounded-lg border bg-white px-3 py-2 text-sm text-slate-500">
                  Sin resultados — probá con el nombre del barrio o marcá el punto en el mapa
                </p>
              )}
              {metodoUbicacion === "direccion" && resultadosGeo.length > 0 && (
                <div className="mt-2 max-h-36 overflow-y-auto rounded-lg border bg-white">
                  {resultadosGeo.map((r, i) => (
                    <button
                      key={`${r.lat}-${r.lon}-${i}`}
                      type="button"
                      className="block w-full border-b px-3 py-2 text-left text-sm text-slate-900 last:border-b-0 hover:bg-slate-50"
                      onClick={() => seleccionarResultado(r)}
                    >
                      {r.display_name}
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-2 rounded-lg bg-slate-100 px-3 py-2 text-center text-sm text-slate-600">
                {pending ? direccion || `${pending.lat.toFixed(5)}, ${pending.lon.toFixed(5)}` : "Sin ubicación marcada"}
              </div>
            </div>

            <div ref={refCategoria} className="mb-3 scroll-mt-40">
              <p className="mb-1 text-sm font-medium text-slate-700">{chipPaso(2)}Categoría del problema</p>
              <div className="grid max-h-44 grid-cols-2 gap-1.5 overflow-y-auto rounded-lg border p-2">
                {categorias.map((c) => {
                  const activo = categoriaId === String(c.id);
                  const excluida = !!(localidadId && c.localidades_excluidas?.includes(Number(localidadId)));
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={excluida}
                      title={excluida ? `No aplica en ${localidades.find((l) => String(l.id) === localidadId)?.nombre || "esta localidad"}` : undefined}
                      onClick={() => {
                        setCategoriaId(activo ? "" : String(c.id));
                        setSubtipo("");
                      }}
                      className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-xs font-medium ${
                        excluida
                          ? "cursor-not-allowed border-slate-100 text-slate-300 line-through"
                          : activo ? "border-rosales bg-rosales-light text-rosales-dark" : "border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
                      <span className="truncate">{c.nombre}</span>
                    </button>
                  );
                })}
              </div>
              {localidadId && categorias.some((c) => c.localidades_excluidas?.includes(Number(localidadId))) && (
                <p className="mt-1 text-xs text-slate-400">
                  Las categorías tachadas no aplican en {localidades.find((l) => String(l.id) === localidadId)?.nombre || "esta localidad"}.
                </p>
              )}
            </div>

            {requiereSubtipo && (
              <label ref={refDetalles} className="mb-3 block scroll-mt-40 text-sm font-medium text-slate-700">
                {chipPaso(3)}Tipo de infracción
                <select
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                  value={subtipo}
                  onChange={(e) => setSubtipo(e.target.value)}
                  required
                >
                  <option value="">Seleccionar…</option>
                  {SUBTIPOS_ESTACIONAMIENTO.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </label>
            )}

            {esEstacionamiento && (
              <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
                {DISCLAIMER_ESTACIONAMIENTO}
              </p>
            )}

            <div className="mb-3 grid grid-cols-2 gap-2">
              <label className="block text-sm font-medium text-slate-700">
                Localidad <span className="text-xs font-normal text-slate-500">(se detecta al marcar el punto)</span>
                <select
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                  value={localidadId}
                  onChange={(e) => elegirLocalidad(e.target.value)}
                >
                  <option value="">Seleccionar…</option>
                  {localidades.map((l) => (
                    <option key={l.id} value={l.id}>{l.nombre}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium text-slate-700">
                Barrio (opcional)
                <input
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                  value={barrio}
                  onChange={(e) => setBarrio(e.target.value)}
                  maxLength={120}
                  placeholder="Ej: Centro"
                />
              </label>
            </div>

            <label ref={requiereSubtipo ? undefined : refDetalles} className="mb-3 block scroll-mt-40 text-sm font-medium text-slate-700">
              {chipPaso(3)}Describí el problema
              <p className="mb-1 mt-1 text-xs font-normal text-slate-500">
                Contanos qué pasa, desde cuándo y cualquier detalle útil (mínimo 10 letras)
              </p>
              <textarea
                className="mt-1 min-h-28 w-full rounded-lg border px-3 py-2"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                minLength={10}
                maxLength={2000}
                required
                placeholder="Ej: La luminaria de la esquina está apagada hace una semana y la cuadra queda a oscuras de noche"
              />
            </label>

            <div className="mb-3">
              <p className="mb-1 text-sm font-medium text-slate-700">
                Fotos <span className="text-xs font-normal text-slate-500">(opcional, hasta 4)</span>
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                    <path d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
                  </svg>
                  Elegir archivo
                </button>
                <button
                  type="button"
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                  onClick={tomarFoto}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                    <path d="M12 15.2c1.77 0 3.2-1.43 3.2-3.2s-1.43-3.2-3.2-3.2-3.2 1.43-3.2 3.2 1.43 3.2 3.2 3.2zM9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9z" />
                  </svg>
                  Sacar foto
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  agregarFotos(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>
            <div className="mb-4">
              <label className="mb-1 block text-sm font-semibold text-slate-700">
                Email (opcional)
                <input
                  type="email"
                  value={emailVecino}
                  onChange={(e) => setEmailVecino(e.target.value)}
                  placeholder="tucorreo@ejemplo.com"
                  maxLength={254}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-base font-normal text-slate-900"
                />
              </label>
              <p className="text-xs text-slate-400">Si lo dejás, te avisamos por email cuando tu reclamo cambie de estado.</p>
            </div>
            {mostrandoCamara && (
              <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full rounded-lg bg-black"
                />
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    className="flex-1 rounded-lg bg-rosales px-3 py-2 text-sm font-semibold text-white hover:bg-rosales-dark"
                    onClick={capturarFoto}
                  >
                    Capturar
                  </button>
                  <button
                    type="button"
                    className="flex-1 rounded-lg border px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                    onClick={cerrarCamara}
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
            {fotos.length > 0 && (
              <div className="mb-4 grid grid-cols-2 gap-2">
                {fotos.map((foto, i) => (
                  <div key={`${foto.nombre}-${i}`} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={foto.dataUrl} alt={`Foto ${i + 1}`} className="h-28 w-full rounded-lg border object-cover" />
                    <button
                      type="button"
                      className="absolute right-1 top-1 rounded-full bg-slate-900/70 px-2 py-0.5 text-xs text-white"
                      onClick={() => quitarFoto(i)}
                    >
                      Quitar
                    </button>
                  </div>
                ))}
              </div>
            )}

            {duplicados.length > 0 && (
              <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="text-sm font-semibold text-amber-900">
                  Encontramos {duplicados.length} reclamo{duplicados.length > 1 ? "s" : ""} abierto{duplicados.length > 1 ? "s" : ""} a menos de 40 m
                </p>
                <div className="mt-2 space-y-2">
                  {duplicados.slice(0, 3).map((r) => (
                    <div key={r.id} className="rounded-lg bg-white p-2 text-sm">
                      <div className="font-medium">{r.codigo} · {r.titulo}</div>
                      <div className="text-xs text-slate-500">{Math.round(r.distancia_metros || 0)} m · {r.adhesiones_count} adhesiones</div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    className="flex-1 rounded-lg bg-rosales px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    disabled={adheriendo}
                    onClick={() => adherirseA(duplicados[0])}
                  >
                    {adheriendo ? "Adhiriendo…" : "Adherirme al existente"}
                  </button>
                  <button
                    type="button"
                    className="flex-1 rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200"
                    onClick={() => crearReclamo()}
                  >
                    Crear de todos modos
                  </button>
                </div>
              </div>
            )}

            <div ref={refPublicar} className="scroll-mt-40">
              <p className="mb-1 text-sm font-medium text-slate-700">{chipPaso(4)}Publicar</p>
              <button
                type="submit"
                disabled={enviando || !pending || !categoriaId || (requiereSubtipo && !subtipo) || descripcion.trim().length < 10}
                className="w-full rounded-lg bg-rosales px-4 py-2 text-sm font-bold text-white hover:bg-rosales-dark disabled:opacity-50"
              >
                {enviando ? "Verificando y guardando…" : "Publicar reclamo"}
              </button>
              <p className="mt-2 text-center text-xs text-slate-400">
                Al publicar aceptás la{" "}
                <a href="/privacidad" target="_blank" className="underline hover:text-slate-600">
                  política de privacidad
                </a>{" "}
                — tu reclamo es público; tu email (si lo dejás) nunca se muestra.
              </p>
            </div>
          </form>
        )}

        {selected && (
          <aside className="absolute z-30 max-h-[80dvh] overflow-y-auto rounded-t-3xl border bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl left-0 right-0 bottom-0 sm:left-auto sm:right-4 sm:top-20 sm:bottom-4 sm:w-[420px] sm:rounded-3xl sm:pb-4 sm:max-h-[75dvh]">
            <div
              onTouchStart={onSheetTouchStart}
              onTouchEnd={(e) => onSheetTouchEnd(e, () => setSelected(null))}
            >
              <div className="mx-auto -mt-1.5 mb-3 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden" />
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-600">{selected.codigo}</div>
                  <h2 className="text-xl font-bold text-slate-900">{selected.titulo}</h2>
                </div>
                <button
                  className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-200"
                  onClick={() => setSelected(null)}
                >
                  Cerrar
                </button>
              </div>
            </div>

            <div className="mb-3 flex flex-wrap gap-2">
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold" style={{ color: selected.categoria?.color }}>
                {selected.categoria?.nombre}
              </span>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${estadoClase(selected.estado)}`}>
                {estadoLabel(selected.estado)}
              </span>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${prioridadClase(selected.prioridad)}`}>
                Prioridad {prioridadLabel(selected.prioridad)}
              </span>
            </div>

            {selected.subtipo && (
              <p className="mb-2 text-xs font-semibold text-slate-600">{selected.subtipo}</p>
            )}
            <p className="mb-3 text-sm text-slate-700">{selected.descripcion || "Sin descripción"}</p>
            <dl className="mb-3 grid grid-cols-2 gap-2 text-sm">
              <div><dt className="text-slate-600">Adhesiones</dt><dd className="font-semibold text-slate-900">{selected.adhesiones_count}</dd></div>
              <div><dt className="text-slate-600">Localidad</dt><dd className="font-semibold text-slate-900">{selected.localidad?.nombre || "No informada"}</dd></div>
              <div><dt className="text-slate-600">Barrio</dt><dd className="font-semibold text-slate-900">{selected.barrio || "—"}</dd></div>
              <div><dt className="text-slate-600">Ubicación</dt><dd className="font-semibold text-slate-900">{selected.lat.toFixed(5)}, {selected.lon.toFixed(5)}</dd></div>
              <div className="col-span-2"><dt className="text-slate-600">Dirección</dt><dd className="text-slate-900">{selected.direccion || "No informada"}</dd></div>
              <div className="col-span-2"><dt className="text-slate-600">Creado</dt><dd className="text-slate-900">{formatDate(selected.created_at)}</dd></div>
            </dl>

            {selected.estado === "no_corresponde" && selected.respuesta_publica && (
              <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
                <p className="font-semibold text-slate-800">Respuesta del municipio</p>
                <p className="mt-1 text-slate-700">{selected.respuesta_publica}</p>
              </div>
            )}

            {((selected.fotos && selected.fotos.length > 0) || selected.foto_url) && (
              <div className="mb-3 grid grid-cols-2 gap-2">
                {(selected.fotos?.length
                  ? selected.fotos.map((f) => f.url)
                  : [selected.foto_url as string]
                ).map((url, i) => (
                  <a key={`${url}-${i}`} href={url} target="_blank" rel="noreferrer">
                    <img src={url} alt={`Foto ${i + 1}`} className="h-28 w-full rounded-xl border object-cover" />
                  </a>
                ))}
              </div>
            )}

            {selected.estado !== "resuelto" && selected.estado !== "no_corresponde" && (
              <button
                className="mb-4 w-full rounded-lg bg-rosales px-4 py-2 text-sm font-bold text-white hover:bg-rosales-dark disabled:opacity-50"
                onClick={adherirseSeleccionado}
                disabled={adheriendo}
              >
                Confirmar que sigue igual / Sumar adhesión
              </button>
            )}

            <h3 className="mb-2 text-sm font-bold text-slate-900">Historial</h3>
            <div className="space-y-2">
              {(selected.historial || []).map((h) => (
                <div key={h.id} className="rounded-lg bg-slate-50 p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{estadoLabel(h.estado)}</span>
                    <span className="text-xs text-slate-600">{formatDate(h.created_at)}</span>
                  </div>
                  {h.nota && <p className="mt-1 text-slate-700">{h.nota}</p>}
                </div>
              ))}
              {!(selected.historial || []).length && <p className="text-sm text-slate-400">Sin historial</p>}
            </div>
          </aside>
        )}

        {mostrarBienvenida && (
          <div
            className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
            onClick={() => cerrarBienvenida()}
          >
            <div
              className="flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white/95 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="shrink-0 bg-rosales px-5 py-4 text-white">
                <h2 className="text-xl font-bold">Bienvenido a Rosales Te Escucha</h2>
                <p className="mt-0.5 text-sm text-white/85">Tu voz cuenta</p>
              </div>
              <div className="overflow-y-auto p-5">
                <p className="mb-3 text-sm font-semibold text-slate-800">Con esta app podés:</p>
                <ul className="space-y-2.5 text-sm text-slate-700">
                  <li className="flex gap-2.5">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="mt-0.5 h-4 w-4 shrink-0 text-rosales">
                      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
                    </svg>
                    <span><strong>Reportar problemas urbanos</strong> marcando el punto en el mapa: baches, luminarias, basura, animales sueltos y más.</span>
                  </li>
                  <li className="flex gap-2.5">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="mt-0.5 h-4 w-4 shrink-0 text-rosales">
                      <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
                    </svg>
                    <span><strong>Adherirte a reclamos</strong> de otros vecinos — cuanta más gente confirma un problema, más prioridad tiene.</span>
                  </li>
                  <li className="flex gap-2.5">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="mt-0.5 h-4 w-4 shrink-0 text-rosales">
                      <path d="M21 6h-7.59l3.29-3.29L16 2l-4 4-4-4-.71.71L10.59 6H3c-1.1 0-2 .89-2 2v12c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V8c0-1.11-.9-2-2-2zm0 14H3V8h18v12z" />
                    </svg>
                    <span><strong>Seguir tu reclamo</strong> con el código que te damos al publicar — desde “Mi reclamo”.</span>
                  </li>
                </ul>

                <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    className="flex-1 rounded-lg bg-rosales-accent px-4 py-2.5 text-sm font-bold text-white hover:bg-rosales-accentDark"
                    onClick={() => cerrarBienvenida(true)}
                  >
                    Hacer mi primer reclamo
                  </button>
                  <button
                    type="button"
                    className="flex-1 rounded-lg border border-slate-300 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200"
                    onClick={() => cerrarBienvenida()}
                  >
                    Explorar el mapa
                  </button>
                </div>

                <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-slate-500">
                  <input
                    type="checkbox"
                    checked={noMostrarBienvenida}
                    onChange={(e) => setNoMostrarBienvenida(e.target.checked)}
                    className="rounded"
                  />
                  No mostrar de nuevo
                </label>
              </div>
            </div>
          </div>
        )}

        {mostrarAyuda && (
          <div
            className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
            onClick={() => setMostrarAyuda(false)}
          >
            <div
              className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <h2 className="text-lg font-bold text-slate-900">¿Cómo hacer un reclamo?</h2>
                <button
                  type="button"
                  className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-200"
                  onClick={() => setMostrarAyuda(false)}
                >
                  Cerrar
                </button>
              </div>
              <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-700">
                <li>Tocá el botón <strong>“Nuevo reclamo”</strong> (magenta, arriba a la derecha).</li>
                <li><strong>Marcá el punto en el mapa</strong> tocando el lugar del problema. Podés arrastrar el pin, usar <strong>“Usar mi GPS”</strong> o buscar una dirección.</li>
                <li>La <strong>localidad, dirección y barrio se detectan solas</strong> — podés corregirlas si hace falta.</li>
                <li>Elegí la <strong>categoría</strong> del problema (baches, luminarias, basura…).</li>
                <li>Poné un <strong>título</strong> y describí el problema. Podés sumar <strong>hasta 4 fotos</strong>.</li>
                <li>Si ya existe un reclamo igual cerca, te avisamos: podés <strong>adherirte</strong> al existente para darle más peso.</li>
                <li>Publicá — te damos un <strong>código de seguimiento</strong>. Consultalo después en <strong>“Mi reclamo”</strong>.</li>
              </ol>
              <p className="mt-4 rounded-lg bg-rosales-light/40 p-3 text-xs text-slate-600">
                Consejo: cuanta más gente se adhiera a un reclamo, más prioridad tiene para el municipio.
              </p>
            </div>
          </div>
        )}

        {mostrarInfo && (
          <div
            className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
            onClick={() => setMostrarInfo(false)}
          >
            <div
              className="w-full max-w-sm overflow-hidden rounded-2xl bg-white text-center shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-rosales px-5 py-5 text-white">
                <h2 className="text-xl font-bold">Rosales Te Escucha</h2>
                <p className="mt-0.5 text-sm text-white/85">Participación ciudadana</p>
              </div>
              <div className="p-5">
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Versión</dt>
                    <dd className="font-semibold text-slate-900">v{process.env.NEXT_PUBLIC_APP_VERSION || "0.1.0"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Desarrollado por</dt>
                    <dd className="font-semibold text-slate-900">Daniel Fernando Furno</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Cobertura</dt>
                    <dd className="font-semibold text-slate-900">Distrito de Coronel Rosales</dd>
                  </div>
                </dl>
                <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
                  Idea y desarrollo independiente · © 2025 — Todos los derechos reservados
                </p>
                <div className="mt-4 flex gap-2">
                  <a
                    href="/privacidad"
                    className="flex-1 rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                  >
                    Privacidad
                  </a>
                  <button
                    type="button"
                    className="flex-1 rounded-lg bg-rosales px-3 py-2 text-xs font-bold text-white hover:bg-rosales-dark"
                    onClick={() => setMostrarInfo(false)}
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {reclamoCreado && (
          <div
            className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
            onClick={() => setReclamoCreado(null)}
          >
            <div
              className="max-h-[85dvh] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-6 text-center shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-8 w-8 text-emerald-600">
                  <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                </svg>
              </div>
              <h2 className="text-lg font-bold text-slate-900">¡Reclamo publicado!</h2>
              <div className="my-3 flex items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 py-3">
                <span className="text-2xl font-bold tracking-wide text-rosales">{reclamoCreado.codigo}</span>
                <button
                  type="button"
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200"
                  onClick={() => {
                    navigator.clipboard?.writeText(reclamoCreado.codigo);
                    setMensaje("Código copiado");
                  }}
                  title="Copiar código"
                >
                  Copiar
                </button>
              </div>
              <p className="text-sm text-slate-600">
                Guardá este número — con él podés seguir los avances desde <strong>“Mi reclamo”</strong>.
              </p>
              <div className="mt-4 flex gap-2">
                <a
                  href={`/seguimiento?codigo=${encodeURIComponent(reclamoCreado.codigo)}`}
                  className="flex-1 rounded-lg bg-rosales px-4 py-2.5 text-sm font-bold text-white hover:bg-rosales-dark"
                >
                  Seguir mi reclamo
                </a>
                <button
                  type="button"
                  className="flex-1 rounded-lg border border-slate-300 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200"
                  onClick={() => setReclamoCreado(null)}
                >
                  Ver en el mapa
                </button>
              </div>
            </div>
          </div>
        )}

        {esIOS && !iosBannerOculto && modo === "view" && !selected && (
          <div className="absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-40 w-[92%] max-w-md -translate-x-1/2 rounded-2xl border bg-white/95 p-3 shadow-xl backdrop-blur">
            <button
              className="absolute right-2 top-2 rounded-full px-2 text-lg leading-none text-slate-400 hover:text-slate-600"
              onClick={() => {
                setIosBannerOculto(true);
                try {
                  localStorage.setItem("rte_ios_banner", "1");
                } catch { /* sin almacenamiento disponible */ }
              }}
              aria-label="Cerrar"
            >
              ×
            </button>
            <p className="pr-6 text-sm font-bold text-slate-900">📲 Instalá la app en tu iPhone</p>
            <p className="mt-0.5 text-xs text-slate-600">
              Tocá <b>Compartir</b> (el cuadrado con flecha ↑) → <b>«Agregar a pantalla de inicio»</b> para usarla como aplicación.
            </p>
          </div>
        )}

        {mensaje && (
          <div className="absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-40 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-sm text-white shadow-lg">
            {mensaje}
          </div>
        )}
      </div>
    </div>
  );
}
