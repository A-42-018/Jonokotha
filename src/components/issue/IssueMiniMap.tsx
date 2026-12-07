"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef } from "react";
import { osmStyle, WORKER } from "@/lib/map";

/** A small, still map with one pin. No panning or zooming here: "view larger" opens a full map. Tile errors (offline) leave the box blank. */
export default function IssueMiniMap({ lat, lng, label }: { lat: number; lng: number; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false;
    let map: import("maplibre-gl").Map | undefined;
    (async () => {
      try {
        const ml = await import("maplibre-gl");
        if (cancelled || !box.current) return;
        ml.setWorkerUrl(WORKER);
        map = new ml.Map({ container: box.current, center: [lng, lat], zoom: 15, interactive: false, attributionControl: { compact: true }, style: osmStyle() });
        map.on("error", () => {});
        const pin = document.createElement("div");
        pin.className = "jk-ip-pin";
        pin.innerHTML = '<svg viewBox="0 0 24 32" width="30" height="40" aria-hidden="true"><path d="M12 31s10-11.2 10-19A10 10 0 0 0 2 12c0 7.8 10 19 10 19Z" fill="#006a4e" stroke="#fff" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="#fff"/></svg>';
        new ml.Marker({ element: pin, anchor: "bottom" }).setLngLat([lng, lat]).addTo(map);
      } catch { /* no WebGL: the place line under the box still says where */ }
    })();
    return () => { cancelled = true; map?.remove(); };
  }, [lat, lng]);
  return <div ref={box} role="img" aria-label={label} className="h-44 w-full overflow-hidden rounded-xl bg-[#e9efe6]" />;
}
