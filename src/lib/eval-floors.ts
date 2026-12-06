/**
 * Floors for the scheduled real-model run (WP 1c). Set a few points below the one measured model run (2026-11-16, docs/aibc/eval-results.md:
 * category 96.6%, routing 97.5%), so noise does not raise an alarm and a real drop does. A metric without a floor has not been measured often
 * enough to set one: the held-out abuse result gets a floor only after the scheduled run has recorded a few results. Raise a floor on purpose.
 */
export const EVAL_FLOORS: Record<string, number> = { dev_category_pct: 90, dev_routing_pct: 90 };

/** Names of metrics in `metrics` that are below their floor. Non-numeric or missing values are never counted as a drop. */
export function belowFloor(metrics: Record<string, number | string | null>): string[] {
  return Object.entries(EVAL_FLOORS).filter(([k, floor]) => typeof metrics[k] === "number" && (metrics[k] as number) < floor).map(([k]) => k);
}
