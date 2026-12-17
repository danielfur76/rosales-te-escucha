export interface Categoria {
  id: number;
  nombre: string;
  color: string;
  icono: string;
  activa: boolean;
  subtipo_requerido: boolean;
  localidades_excluidas?: number[];
  area?: string;
}

export interface Localidad {
  id: number;
  nombre: string;
  activa: boolean;
}

export interface FotoReclamo {
  id: number;
  reclamo_id: string;
  url: string;
  orden: number;
  created_at: string;
}

export interface Novedad {
  id: number;
  reclamo_id: string;
  texto: string;
  autor: string;
  created_at: string;
}

export interface HistorialEstado {
  id: number;
  reclamo_id: string;
  estado: string;
  nota: string | null;
  created_at: string;
}

export interface Reclamo {
  id: string;
  codigo: string;
  categoria_id: number;
  titulo: string;
  descripcion: string;
  estado: string;
  prioridad: number;
  lat: number;
  lon: number;
  direccion: string | null;
  foto_url: string | null;
  fotos?: FotoReclamo[];
  adhesiones_count: number;
  localidad_id: number | null;
  barrio: string | null;
  subtipo: string | null;
  respuesta_publica: string | null;
  email?: string | null;
  foto_resolucion_url?: string | null;
  asignado_a?: number | null;
  asignado?: { id: number; nombre: string; area: string } | null;
  area?: string | null;
  created_at: string;
  updated_at: string;
  categoria?: Categoria;
  localidad?: Localidad | null;
  historial?: HistorialEstado[];
  novedades?: Novedad[];
  distancia_metros?: number;
}

export interface ResultadoGeocodificacion {
  display_name: string;
  lat: number;
  lon: number;
  barrio?: string | null;
}
