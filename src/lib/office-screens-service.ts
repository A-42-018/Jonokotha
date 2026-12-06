import { z } from "zod";
import { ApiError, parse, rpc, type Ctx } from "./api";
import { redactPii } from "./pii";

/**
 * WP 15 (c) to (f): thin handlers over the audited SQL functions of migrations 0112 and 0113. The database decides who may do what
 * (office_can, is_admin); these only check the shape of the input. Nothing here is a second copy of a permission rule.
 */
const KEY = z.string().max(60).regex(/^[a-z0-9-]+$/, "invalid");
const UUID = z.uuid();
const REF = /^[A-Za-z0-9-]{3,40}$/;
const uid = (c: Ctx) => { const r = UUID.safeParse(c.params.id); if (!r.success) throw new ApiError("not_found", "Not found."); return r.data; };

// (e) Staff ---------------------------------------------------------------------------------------------------------------------
export async function staffList(c: Ctx) {
  const q = parse(z.object({ constituency: KEY }), Object.fromEntries(c.url.searchParams));
  return { data: await rpc(c.sb, "office_staff_list", { p_constituency: q.constituency }) };
}
export const STAFF_ROLES = ["case_officer", "office_manager", "mp", "agency_liaison"] as const;
export async function staffSetRole(c: Ctx) {
  const b = parse(z.strictObject({ role: z.enum(STAFF_ROLES), reason: z.string().trim().min(5, "at least 5 characters").max(300) }), c.body);
  return { data: await rpc(c.sb, "office_set_role", { p_member: uid(c), p_role: b.role, p_reason: redactPii(b.reason).text }) };
}
export async function staffSetStatus(c: Ctx) {
  const b = parse(z.strictObject({ status: z.enum(["active", "suspended"]), reason: z.string().trim().min(5, "at least 5 characters").max(300) }), c.body);
  return { data: await rpc(c.sb, "office_set_member_status", { p_member: uid(c), p_status: b.status, p_reason: redactPii(b.reason).text }) };
}

// (c) Approvals -----------------------------------------------------------------------------------------------------------------
export async function approvalQueue(c: Ctx) {
  const q = parse(z.object({ constituency: KEY, status: z.enum(["pending", "approved", "rejected"]).optional() }), Object.fromEntries(c.url.searchParams));
  return { data: await rpc(c.sb, "office_approval_queue", { p_constituency: q.constituency, p_status: q.status ?? null }) };
}
export async function approvalState(c: Ctx) {
  const q = parse(z.object({ constituency: KEY }), Object.fromEntries(c.url.searchParams));
  return { data: await rpc(c.sb, "office_approval_state", { p_constituency: q.constituency }) };
}

// (d) Project evidence ----------------------------------------------------------------------------------------------------------
export async function evidenceList(c: Ctx) {
  const ref = c.params.ref ?? "";
  if (!REF.test(ref)) throw new ApiError("not_found", "Project not found.");
  const { data: p } = await c.sb.from("projects").select("id").eq("ref", ref).maybeSingle();
  if (!p) throw new ApiError("not_found", "Project not found.");
  const { data, error } = await c.sb.from("project_evidence").select("id,note,url,created_at").eq("project_id", (p as { id: string }).id).order("created_at", { ascending: false }).limit(50);
  if (error) throw new ApiError("internal_error", "Something went wrong.");
  return { data: data ?? [] };
}
export async function evidenceAdd(c: Ctx) {
  const ref = c.params.ref ?? "";
  if (!REF.test(ref)) throw new ApiError("not_found", "Project not found.");
  const b = parse(z.strictObject({ note: z.string().trim().min(5, "at least 5 characters").max(500), url: z.url({ protocol: /^https?$/ }).max(500).optional() }), c.body);
  return { status: 201, data: await rpc(c.sb, "project_evidence_add", { p_ref: ref, p_note: redactPii(b.note).text, p_url: b.url ?? null }) };
}

// (f) Office audit trail --------------------------------------------------------------------------------------------------------
export async function auditLog(c: Ctx) {
  const q = parse(z.object({ constituency: KEY, before: z.iso.datetime({ offset: true }).optional(), limit: z.coerce.number().int().min(1).max(100).default(50) }), Object.fromEntries(c.url.searchParams));
  return { data: await rpc(c.sb, "office_audit_log", { p_constituency: q.constituency, p_before: q.before ?? null, p_limit: q.limit }) };
}
