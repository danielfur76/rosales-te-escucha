"use client";

import type { EstadoReclamo } from "@/lib/catalogos";
import { ESTADO_CORTO, ESTADO_LABELS } from "@/lib/catalogos";

export function getSessionId(): string {
  if (typeof window === "undefined") return "server";
  const key = "rosales_session_id";
  let id = window.localStorage.getItem(key);
  if (!id) {
    id = window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    window.localStorage.setItem(key, id);
  }
  return id;
}

export function estadoLabel(estado: string): string {
  return ESTADO_LABELS[estado as EstadoReclamo] || estado;
}

export function estadoCorto(estado: string): string {
  return ESTADO_CORTO[estado as EstadoReclamo] || estado;
}

export function estadoClase(estado: string): string {
  switch (estado) {
    case "recibido":
      return "bg-sky-100 text-sky-800";
    case "en_evaluacion":
      return "bg-amber-100 text-amber-800";
    case "derivado":
      return "bg-violet-100 text-violet-800";
    case "en_proceso":
      return "bg-blue-100 text-blue-800";
    case "resuelto":
      return "bg-emerald-100 text-emerald-800";
    case "no_corresponde":
      return "bg-slate-200 text-slate-600";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

export function prioridadLabel(prioridad: number): string {
  switch (prioridad) {
    case 4:
      return "Crítica";
    case 3:
      return "Alta";
    case 2:
      return "Media";
    default:
      return "Baja";
  }
}

export function prioridadClase(prioridad: number): string {
  switch (prioridad) {
    case 4:
      return "bg-red-100 text-red-800";
    case 3:
      return "bg-orange-100 text-orange-800";
    case 2:
      return "bg-yellow-100 text-yellow-800";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

export const DIAS_VENCIDO = 7;

export function esReclamoVencido(reclamo: { estado: string; created_at: string }): boolean {
  if (reclamo.estado === "resuelto" || reclamo.estado === "no_corresponde") return false;
  return new Date(reclamo.created_at).getTime() < Date.now() - DIAS_VENCIDO * 24 * 60 * 60 * 1000;
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat("es-AR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function compressImage(file: File): Promise<string | null> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      resolve(null);
      return;
    }

    // Rechazar formatos no soportados (SVG, etc)
    if (file.type === "image/svg+xml" || file.type === "image/svg") {
      resolve(null);
      return;
    }

    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      const maxWidth = 1024;
      const scale = Math.min(1, maxWidth / image.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

      const qualities = [0.75, 0.62, 0.5, 0.38, 0.28];
      let index = 0;
      const tryQuality = () => {
        try {
          // Preferir WebP, fallback a JPEG si WebP no está soportado
          const mimeType = canvas.toDataURL("image/webp").startsWith("data:image/webp") ? "image/webp" : "image/jpeg";
          const dataUrl = canvas.toDataURL(mimeType, qualities[index]);
          const bytes = Math.ceil((dataUrl.length - `data:${mimeType};base64,`.length) * 0.75);
          if (bytes <= 150 * 1024 || index === qualities.length - 1) {
            resolve(dataUrl);
            return;
          }
          index += 1;
          tryQuality();
        } catch (e) {
          // Si WebP falla, intentar con JPEG directamente
          try {
            const dataUrl = canvas.toDataURL("image/jpeg", qualities[index]);
            const bytes = Math.ceil((dataUrl.length - "data:image/jpeg;base64,".length) * 0.75);
            if (bytes <= 150 * 1024 || index === qualities.length - 1) {
              resolve(dataUrl);
              return;
            }
            index += 1;
            tryQuality();
          } catch (e2) {
            resolve(null);
          }
        }
      };
      tryQuality();
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null); // Devolver null en lugar de rechazar para no bloquear el submit
    };
    image.src = url;
  });
}
