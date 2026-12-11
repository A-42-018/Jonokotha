import { z } from "zod";
import { ApiError, fromDbError, parse, rpc, type Ctx, type Result } from "./api";
import { redactPii } from "./pii";

/**
 * What was decided at a public meeting (migration 0314). The public reads only `public_event_outcomes`; the office writes only through the audited functions
 * `save_event_outcome` and `withdraw_event_outcome`, which also apply the MP's approval rule. The text is cleaned of phone, email and ID numbers first.
 */
const REF = /^[A-Za-z0-9._-]{1,64}$/;
const NO_STORE = { "Cache-Control": "private, no-store" };
const MISSING = new Set(["42P01", "42883", "PGRST202", "PGRST205"]);
const refOf = (c: Ctx) => { const v = c.params.id; if (!REF.test(v ?? "")) throw new ApiError("not_found", "Not found."); return v; };

/** GET /office/area-events/{id}/outcome: the saved outcome (draft or published), or null. */
export async function officeGetOutcome(c: Ctx): Promise<Result> {
  const ref = refOf(c);
  const { data, error } = await c.sb.from("area_event_outcomes").select("decided,follow_up,status,published_at,updated_at,area_events!inner(ref)").eq("area_events.ref", ref).maybeSingle();
  if (error) {
    if (MISSING.has(error.code ?? "")) return { data: { available: false, outcome: null }, headers: NO_STORE };
    throw fromDbError(error);
  }
  const { area_events: _e, ...outcome } = (data ?? {}) as Record<string, unknown>;
  void _e;
  return { data: { available: true, outcome: data ? outcome : null }, headers: NO_STORE };
}

const Save = z.strictObject({ decided: z.string().trim().min(10).max(1500), follow_up: z.string().trim().max(500).optional(), publish: z.boolean().default(false) });
const Withdraw = z.strictObject({ withdraw: z.literal(true) });

/** POST /office/area-events/{id}/outcome {decided, follow_up?, publish?} or {withdraw: true}. */
export async function officeSaveOutcome(c: Ctx): Promise<Result> {
  const ref = refOf(c);
  if (c.body && typeof c.body === "object" && "withdraw" in c.body) {
    parse(Withdraw, c.body);
    return { data: await rpc(c.sb, "withdraw_event_outcome", { p_ref: ref }), headers: NO_STORE };
  }
  const b = parse(Save, c.body);
  return { data: await rpc(c.sb, "save_event_outcome", { p_ref: ref, p_decided: redactPii(b.decided).text, p_follow_up: b.follow_up ? redactPii(b.follow_up).text : null, p_publish: b.publish }), headers: NO_STORE };
}
