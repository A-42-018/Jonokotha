import type { SupabaseClient } from "@supabase/supabase-js";
import { MIN_GROUP, type Loaded } from "./home-data";

/** Monthly counts for the transparency page (WP D). Public data only, read as a visitor. */

const SOLVED = ["resolved", "closed"];
/** Bangladesh is UTC+6 all year, so a month starts at 18:00 UTC on the last day of the month before. */
const OFFSET_MS = 6 * 3_600_000;

export interface MonthRow { month: string; reported: number | null; solved: number | null }
export interface Trend { rows: MonthRow[]; sample: boolean }

/** The last `count` calendar months in Bangladesh, oldest first, with the instants they start and end. */
export function months(now: Date, count = 6): { month: string; from: string; to: string }[] {
  const local = new Date(now.getTime() + OFFSET_MS);
  const start = (back: number) => new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() - back, 1));
  return Array.from({ length: count }, (_, i) => {
    const back = count - 1 - i;
    return { month: start(back).toISOString().slice(0, 7), from: new Date(start(back).getTime() - OFFSET_MS).toISOString(), to: new Date(start(back - 1).getTime() - OFFSET_MS).toISOString() };
  });
}

/**
 * The small-group rule: a count under five is hidden. "Solved" is also hidden when the unsolved rest is one to four,
 * because a reader could get that small number by subtracting.
 */
export function hideSmall(reported: number, solved: number): { reported: number | null; solved: number | null } {
  if (reported < MIN_GROUP) return { reported: null, solved: null };
  const rest = reported - solved;
  return { reported, solved: solved < MIN_GROUP || (rest > 0 && rest < MIN_GROUP) ? null : solved };
}

/** Reports made in each month, and how many of those are solved by now. Sample reports count only for the sample area. */
export async function loadTrend(sb: SupabaseClient, key: string, sample: boolean, now = new Date()): Promise<Loaded<Trend>> {
  try {
    const rows = await Promise.all(months(now).map(async ({ month, from, to }) => {
      const base = () => {
        const q = sb.from("public_cases").select("ref", { count: "exact", head: true }).eq("constituency_key", key).gte("created_at", from).lt("created_at", to);
        return sample ? q : q.eq("is_demo", false);
      };
      const [all, done] = await Promise.all([base(), base().in("status_detail", SOLVED)]);
      if (all.error || done.error) throw new Error("count failed");
      return { month, ...hideSmall(all.count ?? 0, done.count ?? 0) };
    }));
    return { ok: true, data: { rows, sample } };
  } catch { return { ok: false }; }
}
