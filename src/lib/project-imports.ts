import { z } from "zod";
import { ApiError, fromDbError, parse, rpc, type Ctx, type Result } from "./api";

/** NT-W2: the review of staged `gov_projects` records. Administrators only; every write goes through the audited functions of migration 0311. */
const NO_STORE = { "Cache-Control": "private, no-store" };
const admin = (c: Ctx) => { if (c.actor?.role !== "admin") throw new ApiError("forbidden", "Administrators only."); };
const recordId = (c: Ctx) => { const r = z.uuid().safeParse(c.params.id); if (!r.success) throw new ApiError("not_found", "Not found."); return r.data; };

export const ApplyImport = z.strictObject({
  ref: z.string().regex(/^[A-Za-z0-9._-]{1,64}$/).optional(),
  constituency: z.string().max(60).regex(/^[a-z0-9-]+$/).optional(),
  title: z.string().trim().min(3).max(200).optional(),
  status: z.enum(["planned", "in_progress", "completed", "paused", "cancelled"]).optional(),
  source_url: z.string().trim().max(500).regex(/^https:\/\/\S+$/, "https only"),
  checked_at: z.iso.date(),
}).refine((b) => (b.ref ? !b.constituency && !b.title && !b.status : !!b.constituency && !!b.title), "link a project, or name the area and the title");

export interface ImportRecord { id: string; record_key: string; payload: Record<string, unknown>; status: string; applied_ref: string | null; budget_confirmed: boolean; created_at: string }

/** GET /admin/project-imports?status=staged|applied */
export async function listProjectImports(c: Ctx): Promise<Result> {
  admin(c);
  const q = parse(z.object({ status: z.enum(["staged", "applied"]).default("staged") }), Object.fromEntries(c.url.searchParams));
  const src = await c.sb.from("ingestion_sources").select("id").eq("kind", "gov_projects");
  if (src.error) throw fromDbError(src.error);
  const ids = (src.data ?? []).map((s) => s.id as string);
  if (!ids.length) return { data: [], headers: NO_STORE };
  const rows = await c.sb.from("ingestion_records").select("id,record_key,payload,status,applied_ref,created_at").in("source_id", ids).eq("status", q.status).order("created_at", { ascending: false }).limit(50);
  if (rows.error) throw fromDbError(rows.error);
  const refs = (rows.data ?? []).flatMap((r) => (r.applied_ref ? [r.applied_ref as string] : []));
  let confirmed = new Set<string>();
  if (refs.length) {
    const p = await c.sb.from("public_projects").select("ref,budget_verified_at").in("ref", refs);
    if (p.error) throw fromDbError(p.error);
    confirmed = new Set((p.data ?? []).filter((x) => x.budget_verified_at).map((x) => x.ref as string));
  }
  return { data: (rows.data ?? []).map((r) => ({ ...r, budget_confirmed: !!r.applied_ref && confirmed.has(r.applied_ref as string) })), headers: NO_STORE };
}

export async function applyProjectImport(c: Ctx): Promise<Result> {
  admin(c);
  const body = parse(ApplyImport, c.body);
  return { data: await rpc(c.sb, "admin_apply_project_import", { p_record: recordId(c), p: body }) };
}

export async function rejectProjectImport(c: Ctx): Promise<Result> {
  admin(c);
  const b = parse(z.strictObject({ reason: z.string().trim().min(5).max(300) }), c.body);
  return { data: await rpc(c.sb, "admin_reject_project_import", { p_record: recordId(c), p_reason: b.reason }) };
}

export async function confirmImportBudget(c: Ctx): Promise<Result> {
  admin(c);
  const b = parse(z.strictObject({ budget: z.string().trim().min(1).max(200), verified_at: z.iso.date() }), c.body);
  return { data: await rpc(c.sb, "admin_confirm_project_budget", { p_record: recordId(c), p_budget: b.budget, p_verified: b.verified_at }) };
}
