import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { ApiError, parse, rpc, type Ctx } from "./api";
import { loadAiSort } from "./ai/priority-service";
import { triage, type TriageInput } from "./ai/triage";
import type { AgainData, NudgeData } from "./office-ops";
import { NO_SIGNALS, type QueueSignals, type QueueState, type Satisfaction, type Suggested } from "./office-queue";

const KEY = z.string().max(60).regex(/^[a-z0-9-]+$/, "invalid");
const ISSUE_COLS = "id,ref,title,description,area,category,lat,duration_text,affected_who";
type Row = { id: string; ref: string; title: string; description: string; area: string | null; category: string; lat: number | null; duration_text: string | null; affected_who: string | null };

/** Runs one read and gives `null` when it fails, so one broken part never blanks the whole queue and is never replaced by a made-up value. */
async function soft<T>(fn: () => Promise<T>): Promise<T | null> {
  try { return await fn(); } catch { return null; }
}

/**
 * The extra facts for the office queue (WP 15 a): timers and exact counts, the satisfaction figure, the rule-based suggested level
 * (WP 4, no model call, nothing stored) and the two WP 9 flags. Row-level security and the database functions limit everything to the
 * caller's own office; the function never widens that. Each part that cannot be read is `null`.
 * With `ai` it also reads the stored AI suggestions. It only reads: no model is ever called from here.
 */
export async function loadQueueSignals(sb: SupabaseClient, constituency: string, { ai = false }: { ai?: boolean } = {}): Promise<QueueSignals> {
  const key = KEY.safeParse(constituency);
  if (!key.success) return NO_SIGNALS;
  const [state, satisfaction, again, nudge, suggested, aiSort] = await Promise.all([
    soft(() => rpc<QueueState>(sb, "office_queue_state", { p_constituency: key.data })),
    soft(async () => {
      const s = await rpc<{ ratings: number | null; suppressed: boolean; average: number | null; days: number }>(sb, "satisfaction_summary", { p_constituency: key.data, p_days: 90 });
      return { ratings: s.ratings ?? null, suppressed: !!s.suppressed, average: typeof s.average === "number" ? s.average : null, days: s.days ?? 90 } satisfies Satisfaction;
    }),
    soft(() => rpc<AgainData>(sb, "office_reported_again", { p_constituency: key.data })),
    soft(() => rpc<NudgeData>(sb, "office_nudge_ladder", { p_constituency: key.data })),
    soft(() => suggestedLevels(sb, key.data)),
    ai ? soft(() => loadAiSort(sb, key.data)) : undefined,
  ]);
  return { state, satisfaction, again, nudge, suggested: suggested ?? {}, ...(ai ? { ai: aiSort ?? null } : {}) };
}

/** Rule-based levels for the newest open cases of the area. Reads the same columns the case page reads for its gauges. */
async function suggestedLevels(sb: SupabaseClient, constituency: string): Promise<Record<string, Suggested>> {
  const { data: c } = await sb.from("constituencies").select("id").eq("key", constituency).maybeSingle();
  if (!c) return {};
  const { data } = await sb.from("issues").select(ISSUE_COLS).eq("constituency_id", (c as { id: string }).id)
    .not("status", "in", "(resolved,closed,rejected,duplicate,out_of_jurisdiction)").order("created_at", { ascending: false }).limit(100);
  const rows = (data ?? []) as unknown as Row[];
  if (rows.length === 0) return {};
  const [media, counts] = await Promise.all([
    sb.from("issue_media").select("issue_id").in("issue_id", rows.map((r) => r.id)),
    sb.rpc("issue_affected_counts", { p_refs: rows.map((r) => r.ref) }),
  ]);
  const photos = new Map<string, number>();
  for (const m of (media.data ?? []) as { issue_id: string }[]) photos.set(m.issue_id, (photos.get(m.issue_id) ?? 0) + 1);
  const affected = new Map<string, number>();
  for (const r of (counts.data ?? []) as { ref: string; affected_count: number }[]) affected.set(r.ref, r.affected_count);
  const out: Record<string, Suggested> = {};
  for (const r of rows) {
    const input: TriageInput = { title: r.title, description: r.description, category: r.category, area: r.area, hasLocation: r.lat != null, photos: photos.get(r.id) ?? 0, affectedCount: affected.get(r.ref) ?? 0, durationText: r.duration_text, affectedWho: r.affected_who, modelConfidence: null };
    const t = triage(input);
    out[r.ref] = { level: t.level, serious: t.serious, sure: t.sure, withheld: t.withheld };
  }
  return out;
}

/** GET /api/v1/office/queue-overview?constituency=: the same signals as the queue page, for a client that refreshes them. Read-only. */
export async function queueOverview(c: Ctx) {
  const q = parse(z.object({ constituency: KEY }), Object.fromEntries(c.url.searchParams));
  if (!c.actor || (c.actor.role !== "admin" && c.actor.offices.length === 0)) throw new ApiError("forbidden", "Office access is required.");
  return { data: await loadQueueSignals(c.sb, q.constituency) };
}
