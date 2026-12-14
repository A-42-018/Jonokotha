import { country, inCountryBox } from "./country/ui";
import type { Lang } from "./i18n";

/**
 * Finds a place by name on OpenStreetMap's search service (Nominatim), the same data the report map is drawn from.
 * Called only when a person presses "find on the map" (never while they type), one request at a time, so it stays
 * inside Nominatim's usage policy (about one request a second, no autocomplete). The typed words go to that service,
 * and the form says so next to the button. The sample list in places.ts is still searched first, on the device.
 */
export interface Found { id: string; label: string; lat: number; lng: number }

const ENDPOINT = "https://nominatim.openstreetmap.org/search";
/** Nominatim asks for at most one request a second. */
const GAP_MS = 1100;
const MAX_TRIES = 3;

/**
 * What to ask, most specific first. A whole line like "আশুলিয়া,খাগান" often finds nothing, because the service wants one
 * recognisable name; so after the whole text come its separate parts, the last part first (people write the wider area, then the small one).
 */
export function queryVariants(q: string): string[] {
  const whole = q.replace(/\s+/g, " ").trim();
  if (!whole) return [];
  const parts = whole.split(/[,،;、|/\n]+/).map((s) => s.trim()).filter(Boolean);
  const out = [whole];
  for (const p of [...parts].reverse()) if (!out.includes(p)) out.push(p);
  if (parts.length === 1) {
    const words = whole.split(" ");
    if (words.length > 1) for (const w of [...words].reverse()) if (w.length > 1 && !out.includes(w)) out.push(w);
  }
  return out.slice(0, MAX_TRIES);
}

interface Raw { place_id?: number | string; lat?: string; lon?: string; display_name?: string; name?: string }

/** Turns the service's answer into short labels, drops points outside the country and repeats of the same place. */
export function parseResults(json: unknown): Found[] {
  if (!Array.isArray(json)) return [];
  const seen = new Set<string>();
  const out: Found[] = [];
  for (const r of json as Raw[]) {
    const lat = Number(r.lat), lng = Number(r.lon);
    if (!r.display_name || !inCountryBox(lat, lng)) continue;
    const label = r.display_name.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 3).join(", ");
    const key = `${label}|${lat.toFixed(3)}|${lng.toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ id: String(r.place_id ?? key), label, lat, lng });
  }
  return out.slice(0, 6);
}

const wait = (ms: number, signal?: AbortSignal) => new Promise<void>((res, rej) => {
  const id = setTimeout(res, ms);
  signal?.addEventListener("abort", () => { clearTimeout(id); rej(new DOMException("aborted", "AbortError")); }, { once: true });
});

/** Throws when the service cannot be reached; returns [] when it answered and knew nothing of the name. */
export async function findPlaces(q: string, lang: Lang, signal?: AbortSignal): Promise<Found[]> {
  const variants = queryVariants(q);
  for (let i = 0; i < variants.length; i++) {
    if (i > 0) await wait(GAP_MS, signal);
    const url = `${ENDPOINT}?${new URLSearchParams({ format: "jsonv2", limit: "6", countrycodes: country().code.toLowerCase(), "accept-language": lang, q: variants[i] })}`;
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`geocode ${res.status}`);
    const found = parseResults(await res.json());
    if (found.length > 0) return found;
  }
  return [];
}
