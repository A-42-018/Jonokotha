import { cookies } from "next/headers";
import { cache } from "react";
import { CONSTITUENCY_COOKIE, KEY_RE, type Area } from "./constituency";
import { DEMO_CONSTITUENCY } from "./demo-data";
import { demoOn } from "./demo-mode-server";
import { unlabelText } from "./unlabel";
import { supabaseServer } from "./supabase/server";

/** The saved constituency key (e.g. "bd-017" or "demo-1"), or null when the cookie is missing or not a well-formed key. */
export async function getConstituencyId(): Promise<string | null> {
  // Demo mode always works on the invented area, so an example record is never shown under a real seat.
  if (await demoOn()) return DEMO_CONSTITUENCY.id;
  const v = (await cookies()).get(CONSTITUENCY_COOKIE)?.value;
  return v && KEY_RE.test(v) ? v : null;
}

/** Area names change rarely and every page asks for them, so an instance remembers a found area for a minute (a hit only; a miss is looked up again). */
const AREA_TTL_MS = 60_000;
const areaMemo = new Map<string, { at: number; area: Area }>();
/** One active constituency by key, or null. Public data, so the same answer can serve every visitor. */
export async function areaByKey(key: string): Promise<Area | null> {
  const hit = areaMemo.get(key);
  if (hit && Date.now() - hit.at < AREA_TTL_MS) return hit.area;
  const sb = await supabaseServer();
  const { data } = await sb.from("constituencies").select("key,name_bn,name_en,is_demo,seat_status").eq("key", key).eq("is_active", true).maybeSingle();
  if (!data) return null;
  const area: Area = { id: data.key, nameBn: unlabelText(data.name_bn), nameEn: unlabelText(data.name_en), sample: !!data.is_demo, vacant: data.seat_status === "vacant" };
  areaMemo.set(key, { at: Date.now(), area });
  return area;
}
export const clearAreaMemo = () => areaMemo.clear();

/**
 * The chosen area with its names, read from the database. Falls back to the sample area when nothing valid is chosen or the database is unreachable.
 * cache(): the layout and the page both ask in one render, which is now one lookup (it used to be two trips to the database).
 */
export const getArea = cache(async (): Promise<Area> => {
  const key = await getConstituencyId();
  if (!key || key === DEMO_CONSTITUENCY.id) return { ...DEMO_CONSTITUENCY, sample: true, vacant: false };
  try {
    const area = await areaByKey(key);
    if (area) return area;
  } catch { /* database not reachable: use the sample area */ }
  return { ...DEMO_CONSTITUENCY, sample: true, vacant: false };
});
