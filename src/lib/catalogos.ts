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
