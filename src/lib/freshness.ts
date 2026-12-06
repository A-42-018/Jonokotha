/** Freshness of a sourced fact (WP 1e). A source checked within FRESH_DAYS is "fresh"; older is "old"; no date is "unknown". The limit is a house rule, not a legal one. */
export const FRESH_DAYS = 180;
export type Freshness = "fresh" | "old" | "unknown";

export function freshness(checkedAt: string | null | undefined, now = Date.now()): { state: Freshness; days: number | null; date: string | null } {
  if (!checkedAt) return { state: "unknown", days: null, date: null };
  const t = Date.parse(checkedAt);
  if (!Number.isFinite(t)) return { state: "unknown", days: null, date: null };
  const days = Math.max(0, Math.floor((now - t) / 86_400_000));
  return { state: days <= FRESH_DAYS ? "fresh" : "old", days, date: new Date(t).toISOString().slice(0, 10) };
}
