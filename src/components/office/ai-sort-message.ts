import { ApiError } from "@/lib/api-client";
import type { Dict } from "@/lib/i18n";

/** Plain words for a failed sort or decision. The order on screen is never changed by a failure. */
export function aiSortError(e: unknown, t: Dict): string {
  if (!(e instanceof ApiError)) return t.aisErr_failed;
  if (e.code === "rate_limited") return t.aisErr_rate_limited;
  if (e.code === "forbidden") return t.aisErr_forbidden;
  if (e.code === "feature_disabled") return t.aisErr_feature_disabled;
  const why = e.fieldErrors?._;
  return why === "not_ready" || why === "no_key" || why === "timeout" || why === "daily_cap" || why === "already_running" ? t[`aisErr_${why}`] : t.aisErr_failed;
}
