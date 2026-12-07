import { useMemo } from "react";
import { qrSvg } from "@/lib/receipt/qr";

/** A QR code drawn as one inline SVG path (no image request, no library). `value` must be at most 271 bytes. */
export default function QrCode({ value, label, size = 176 }: { value: string; label: string; size?: number }) {
  const q = useMemo(() => { try { return qrSvg(value); } catch { return null; } }, [value]);
  if (!q) return null;
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${q.size} ${q.size}`} width={size} height={size} shapeRendering="crispEdges" className="bg-[#fff]">
      <path d={q.path} fill="#000" />
    </svg>
  );
}
