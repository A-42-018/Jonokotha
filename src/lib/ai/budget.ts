/**
 * A ceiling on model calls, so that a script or a stuck loop cannot run up the bill (docs/aibc/ai-security.md). Counted per hour, for each
 * signed-in person and for the whole platform, in the counter that server instances already share (rate-limit-shared.ts, migration 0148).
 * Without that database counter the count is per server instance. This limits the number of calls; each call is separately limited in size.
 * It is not a money limit: set a monthly spend limit in the provider's console as well.
 *
 * AI_USER_CALLS_PER_HOUR (default 60) and AI_CALLS_PER_HOUR (default 600) change the two numbers.
 */
import { sharedRateLimit } from "../rate-limit-shared";

const HOUR = 3_600_000;
const positive = (v: string | undefined, fallback: number) => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : fallback; };

export type AiBudget = "ok" | "user" | "platform";

/** Counts one call and says whether it may go ahead. A person over their own limit does not use up the platform's. */
export async function takeAiCall(actorId?: string | null): Promise<AiBudget> {
  if (actorId && !(await sharedRateLimit("ai-user", actorId, positive(process.env.AI_USER_CALLS_PER_HOUR, 60), HOUR)).ok) return "user";
  return (await sharedRateLimit("ai-all", "platform", positive(process.env.AI_CALLS_PER_HOUR, 600), HOUR)).ok ? "ok" : "platform";
}
