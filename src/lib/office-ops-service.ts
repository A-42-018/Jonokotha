import { z } from "zod";
import { ApiError, fromDbError, parse, rpc, type Ctx } from "./api";
import { BATCH_ACTIONS, BATCH_MAX, batchEligible, type BatchOutcome, type BatchResult, type IssueStep, type QueueMapData, type QueuePoint } from "./office-ops";
import { performOfficeAction } from "./office-endpoints";
import { TERMINAL_STATUSES } from "./transitions";
import type { IssueStatus } from "./types";

const REF = /^[A-Za-z0-9-]{3,40}$/;
const KEY = z.string().max(60).regex(/^[a-z0-9-]+$/, "invalid");
const requireOffice = (c: Ctx) => { if (!c.actor || (c.actor.role !== "admin" && c.actor.offices.length === 0)) throw new ApiError("forbidden", "Office access is required."); };

/** Open cases with a position, for the office map. Row-level security limits the rows to the caller's offices. */
export async function queueMap(c: Ctx): Promise<{ data: QueueMapData }> {
  requireOffice(c);
  const { data, error } = await c.sb.from("issues").select("ref,title,category,status,priority,area,lat,lng,public_lat,public_lng,assigned_to")
    .not("status", "in", `(${[...TERMINAL_STATUSES, "resolved"].join(",")})`).order("created_at", { ascending: false }).limit(501);
  if (error) throw fromDbError(error);
  type Row = { ref: string; title: string; category: string; status: IssueStatus; priority: string; area: string | null; lat: number | null; lng: number | null; public_lat: number | null; public_lng: number | null; assigned_to: string | null };
  const rows = (data ?? []) as unknown as Row[];
  const truncated = rows.length > 500;
  const points: QueuePoint[] = [];
  let without = 0;
  for (const r of rows.slice(0, 500)) {
    const lat = r.lat ?? r.public_lat, lng = r.lng ?? r.public_lng;
    if (lat == null || lng == null) { without += 1; continue; }
    points.push({ ref: r.ref, title: r.title, category: r.category, status: r.status, priority: r.priority, area: r.area ?? "", lat, lng, mine: r.assigned_to === c.user?.id, assigned: r.assigned_to != null });
  }
  return { data: { points, without_position: without, truncated } };
}

const Gap = z.object({ constituency: KEY, days: z.coerce.number().int().min(7).max(365).default(90), cell_m: z.coerce.number().int().min(500).max(5000).default(1000) });
export async function coverageGap(c: Ctx) {
  const q = parse(Gap, Object.fromEntries(c.url.searchParams));
  return { data: await rpc(c.sb, "office_coverage_gap", { p_constituency: q.constituency, p_days: q.days, p_cell_m: q.cell_m }) };
}

export async function queueFlags(c: Ctx) {
  const q = parse(z.object({ constituency: KEY }), Object.fromEntries(c.url.searchParams));
  const [again, nudge] = await Promise.all([rpc(c.sb, "office_reported_again", { p_constituency: q.constituency }), rpc(c.sb, "office_nudge_ladder", { p_constituency: q.constituency })]);
  return { data: { again, nudge } };
}

const Batch = z.strictObject({
  action: z.enum(BATCH_ACTIONS),
  refs: z.array(z.string().regex(REF, "must be an issue reference")).min(1).max(BATCH_MAX),
  /** The person saw the count and confirmed. Without it nothing runs. */
  confirm: z.literal(true, { error: "confirmation is required" }),
});

/**
 * Runs one confirmed batch. Each case goes through the same audited path as a single action (transition_issue / assign_issue), one after the other,
 * so every case keeps its own audit row and its own refusal. A refusal on one case never stops or undoes the others. One extra audit row records the batch.
 */
export async function runBatch(c: Ctx): Promise<{ data: BatchOutcome }> {
  requireOffice(c);
  const b = parse(Batch, c.body);
  const refs = [...new Set(b.refs)];
  const results: BatchResult[] = [];
  for (const ref of refs) {
    const { data: issue } = await c.sb.from("issues").select("id,status").eq("ref", ref).maybeSingle();
    if (!issue) { results.push({ ref, ok: false, code: "not_found" }); continue; }
    const status = (issue as { status: IssueStatus }).status;
    if (!batchEligible(b.action, status)) { results.push({ ref, ok: false, code: "invalid_transition" }); continue; }
    try {
      const sub: Ctx = { ...c, params: { ref }, body: b.action === "acknowledge" ? {} : { assignee: c.user!.id, reason: "batch" } };
      await performOfficeAction(sub, b.action === "acknowledge" ? "acknowledge" : "assign", issue as { id: string; status: IssueStatus });
      results.push({ ref, ok: true });
    } catch (e) {
      results.push({ ref, ok: false, code: e instanceof ApiError ? e.code : "internal_error" });
    }
  }
  const ok = results.filter((r) => r.ok).length;
  await rpc(c.sb, "office_batch_audit", { p_action: b.action, p_refs: refs, p_ok: ok, p_failed: results.length - ok });
  return { data: { action: b.action, ok, failed: results.length - ok, results } };
}

// Steps ---------------------------------------------------------------------------------------------------------------------
async function issueId(c: Ctx, ref: string) {
  if (!REF.test(ref)) throw new ApiError("not_found", "Issue not found.");
  const { data } = await c.sb.from("issues").select("id").eq("ref", ref).maybeSingle();
  if (!data) throw new ApiError("not_found", "Issue not found.");
  return (data as { id: string }).id;
}
export async function listSteps(c: Ctx): Promise<{ data: IssueStep[] }> {
  const id = await issueId(c, c.params.ref);
  const { data, error } = await c.sb.from("issue_steps").select("id,position,title,agency_name,note,done_at").eq("issue_id", id).order("position", { ascending: true });
  if (error) throw fromDbError(error);
  return { data: (data ?? []) as IssueStep[] };
}
const AddStep = z.strictObject({ title: z.string().trim().min(3).max(160), agency_id: z.uuid().optional(), agency_name: z.string().trim().max(200).optional() });
export async function addStep(c: Ctx) {
  const b = parse(AddStep, c.body);
  const id = await issueId(c, c.params.ref);
  return { status: 201, data: await rpc(c.sb, "issue_step_add", { p_issue: id, p_title: b.title, p_agency_id: b.agency_id ?? null, p_agency_name: b.agency_name ?? null }) };
}
const SetStep = z.strictObject({ done: z.boolean(), note: z.string().trim().max(500).optional() });
export async function setStep(c: Ctx) {
  const b = parse(SetStep, c.body);
  if (!z.uuid().safeParse(c.params.id).success) throw new ApiError("not_found", "Step not found.");
  return { data: await rpc(c.sb, "issue_step_set", { p_step: c.params.id, p_done: b.done, p_note: b.note ?? null }) };
}
export async function removeStep(c: Ctx) {
  if (!z.uuid().safeParse(c.params.id).success) throw new ApiError("not_found", "Step not found.");
  return { data: await rpc(c.sb, "issue_step_remove", { p_step: c.params.id }) };
}

/** Other reports with a photo identical to one on this case (same content hash). Staff only; a hint, nothing is changed. */
export async function photoMatches(c: Ctx): Promise<{ data: { refs: string[] } }> {
  requireOffice(c);
  const id = await issueId(c, c.params.ref);
  const r = await rpc<{ refs?: string[] }>(c.sb, "issue_photo_matches", { p_issue: id });
  return { data: { refs: Array.isArray(r?.refs) ? r.refs : [] } };
}
