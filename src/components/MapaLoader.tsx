"use client";

import dynamic from "next/dynamic";

const MapaReclamos = dynamic(() => import("./MapaReclamos"), { ssr: false });

export default function MapaLoader() {
  return <MapaReclamos />;
}
