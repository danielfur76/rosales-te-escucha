export const ESTADOS_RECLAMO = [
  "recibido",
  "en_evaluacion",
  "derivado",
  "en_proceso",
  "resuelto",
  "no_corresponde",
] as const;

export type EstadoReclamo = (typeof ESTADOS_RECLAMO)[number];

export const ESTADO_LABELS: Record<EstadoReclamo, string> = {
  recibido: "Recibido",
  en_evaluacion: "En evaluación",
  derivado: "Derivado al área correspondiente",
  en_proceso: "En proceso de solución",
  resuelto: "Resuelto",
  no_corresponde: "No corresponde",
};

export const ESTADO_CORTO: Record<EstadoReclamo, string> = {
  recibido: "Recibido",
  en_evaluacion: "En evaluación",
  derivado: "Derivado",
  en_proceso: "En proceso",
  resuelto: "Resuelto",
  no_corresponde: "No corresponde",
};

export const SUBTIPOS_ESTACIONAMIENTO = [
  "Vehículo sobre rampa para personas con discapacidad",
  "Vehículo que bloquea acceso a rampas peatonales",
  "Vehículo en lugar con cartel de prohibido estacionar",
  "Vehículo estacionado en ochava",
  "Vehículo sobre senda peatonal",
  "Vehículo estacionado sobre vereda",
  "Vehículo que obstruye garaje",
  "Vehículo que bloquea parada de colectivo",
  "Vehículo en espacio reservado para personas con discapacidad",
  "Vehículo que obstruye salida de emergencia",
] as const;

export const DISCLAIMER_ESTACIONAMIENTO =
  "El reclamo será remitido al área competente para su evaluación e intervención. No se expondrán públicamente datos personales del denunciante.";

export const CENTROIDES_LOCALIDADES: Record<string, { lat: number; lon: number }> = {
  "Punta Alta": { lat: -38.8805, lon: -62.07503 },
  "Pehuen Co": { lat: -38.9971, lon: -61.5546 },
  "Villa del Mar": { lat: -38.85244, lon: -62.11655 },
  "Villa Arias": { lat: -38.8069, lon: -62.095 },
  "Bajo Hondo": { lat: -38.7667, lon: -61.9 },
  "Calderón": { lat: -38.7231, lon: -62.0603 },
  "Puerto Belgrano": { lat: -38.88716, lon: -62.1046 },
};

export const POLIGONO_ROSALES: [number, number][] = [
  [-38.665, -62.115],
  [-38.685, -61.88],
  [-38.75, -61.64],
  [-38.87, -61.48],
  [-39.04, -61.5],
  [-38.96, -61.8],
  [-38.93, -62.06],
  [-38.905, -62.175],
  [-38.845, -62.19],
  [-38.72, -62.14],
];

export function puntoEnPoligono(lat: number, lon: number, poligono: [number, number][] = POLIGONO_ROSALES): boolean {
  let dentro = false;
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const [latI, lonI] = poligono[i];
    const [latJ, lonJ] = poligono[j];
    if (lonI > lon !== lonJ > lon && lat < ((latJ - latI) * (lon - lonI)) / (lonJ - lonI) + latI) {
      dentro = !dentro;
    }
  }
  return dentro;
}
