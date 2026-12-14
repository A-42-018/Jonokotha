/**
 * A ceiling on model calls, so that a script or a stuck loop cannot run up the bill (docs/aibc/ai-security.md). Counted per hour, for each
 * signed-in person and for the whole platform, in the counter that server instances already share (rate-limit-shared.ts, migration 0148).
 * Without that database counter the count is per server instance. This limits the number of calls; each call is separately limited in size.
 * It is not a money limit: set a monthly spend limit in the provider's console as well.
 *
 * There is also a daily ceiling, counted over the last 24 hours from the run log (ai_runs), so it needs the service key; without it,
 * or if the log cannot be read, only the hourly ceiling applies. Calls made at the same moment can pass it by a few.
 *
 * AI_USER_CALLS_PER_HOUR (default 60), AI_CALLS_PER_HOUR (600), AI_USER_CALLS_PER_DAY (200), AI_CALLS_PER_DAY (3000) and
 * AI_EMBED_CALLS_PER_HOUR (3000, platform only) change the numbers.
 */
import { sharedRateLimit } from "../rate-limit-shared";
import { serviceClient } from "../supabase/service";

const HOUR = 3_600_000;
const positive = (v: string | undefined, fallback: number) => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : fallback; };

export type AiBudget = "ok" | "user" | "platform" | "user_day" | "platform_day";

/** Model calls logged in the last 24 hours, or null when that cannot be known. Refused calls and duplicate searches (no language model) are not counted. */
async function callsToday(actorId: string | null): Promise<number | null> {
  try {
    const svc = serviceClient();
    if (!svc) return null;
    let q = svc.from("ai_runs").select("id", { count: "exact", head: true })
      .gte("created_at", new Date(Date.now() - 24 * HOUR).toISOString())
      .neq("agent", "duplicate")
      .or("error_class.is.null,error_class.not.like.budget_*");
    if (actorId) q = q.eq("actor_id", actorId);
    const { count, error } = await q.abortSignal(AbortSignal.timeout(800));
    return error ? null : count;
  } catch {
    return null;
  }
}

/**
 * Counts one call and says whether it may go ahead. A person over their own limit does not use up the platform's.
 * Each check is a trip to the database, and they used to run one after the other (four in a row before every model call). The person's hourly count
 * and the two daily reads (which only read) now go out together, then the platform's hourly count (which must wait, so that a person over their own limit
 * leaves it alone): two trips instead of four, with the same answers.
 */
export async function takeAiCall(actorId?: string | null): Promise<AiBudget> {
  const [user, mineToday, allToday] = await Promise.all([
    actorId ? sharedRateLimit("ai-user", actorId, positive(process.env.AI_USER_CALLS_PER_HOUR, 60), HOUR) : null,
    actorId ? callsToday(actorId) : null,
    callsToday(null),
  ]);
  if (user && !user.ok) return "user";
  if (!(await sharedRateLimit("ai-all", "platform", positive(process.env.AI_CALLS_PER_HOUR, 600), HOUR)).ok) return "platform";
  if (actorId && (mineToday ?? 0) >= positive(process.env.AI_USER_CALLS_PER_DAY, 200)) return "user_day";
  return (allToday ?? 0) >= positive(process.env.AI_CALLS_PER_DAY, 3000) ? "platform_day" : "ok";
}

/** The same kind of ceiling for embedding calls, which are cheaper and have no language model behind them. */
export async function takeEmbedCall(): Promise<boolean> {
  return (await sharedRateLimit("ai-embed", "platform", positive(process.env.AI_EMBED_CALLS_PER_HOUR, 3000), HOUR)).ok;
}
