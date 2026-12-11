"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef } from "react";
import { CENTER, osmStyle, WORKER } from "@/lib/map";

export interface Place { title: string; lat: number; lng: number }

/** Approximate places only: the public view already rounds them. MapLibre is loaded here, so only the map tab carries it. */
export default function WorksMap({ places, label }: { places: Place[]; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: import("maplibre-gl").Map | undefined;
    let gone = false;
    void import("maplibre-gl").then((ml) => {
      if (gone || !box.current) return;
      ml.setWorkerUrl(WORKER);
      map = new ml.Map({ container: box.current, center: places[0] ? [places[0].lng, places[0].lat] : CENTER, zoom: 12, style: osmStyle() });
      for (const p of places) new ml.Marker().setLngLat([p.lng, p.lat]).setPopup(new ml.Popup().setText(p.title)).addTo(map);
    }).catch(() => {});
    return () => { gone = true; map?.remove(); };
  }, [places]);
  return <div ref={box} role="region" aria-label={label} className="h-80 w-full rounded-lg border border-line" />;
}
