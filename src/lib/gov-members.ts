import { z } from "zod";
import { ApiError, parse, rpc, type Ctx, type Result } from "./api";
import { GOV_ACTIONS, GOV_ROLES, govCheck, type GovAction } from "./auth";
import { SLUG_RE } from "./gov-rules";

/**
 * Publisher accounts (NT-G2, migration 0303). Administrators invite, a different administrator verifies, the member publishes with a two-step session.
 * Every rule (single-use token, matching confirmed email, two people, MFA) is the database's; this file validates input, calls the audited functions
 * and turns refusals into the API's stable codes.
 */
const SLUG = z.string().regex(SLUG_RE, "invalid").max(80);
const Role = z.enum(GOV_ROLES as [string, ...string[]]);
const needAdmin = (c: Ctx) => { if (c.actor?.role !== "admin") throw new ApiError("forbidden", "Administrators only."); };
const idOf = (c: Ctx, name = "id") => { const r = z.uuid().safeParse(c.params[name]); if (!r.success) throw new ApiError("not_found", "Not found."); return r.data; };
const NO_STORE = { "Cache-Control": "private, no-store" };

export interface GovMembershipView {
  member_id: string; status: "pending" | "active" | "suspended"; gov_role: string; needs_countersign: boolean;
  body: { id: string; slug: string; kind: string; level: string; name_bn: string; name_en: string; self_publish: boolean };
  actions: GovAction[]; mfa_actions: GovAction[];
}

/** GET /office/gov/me: the caller's publisher memberships (also pending and suspended ones) and whether this session already has the second step. */
export async function govMe(c: Ctx): Promise<Result> {
  const [memberships, mfaOk] = await Promise.all([rpc<GovMembershipView[]>(c.sb, "gov_my_memberships"), rpc<boolean>(c.sb, "gov_mfa_ok")]);
  return { data: { memberships: memberships ?? [], mfa_ok: mfaOk === true, aal: c.actor?.aal ?? "aal1" }, headers: NO_STORE };
}

/** POST /gov-invitations/accept {token}: the invited person, signed in with the invited, confirmed address. The result is a pending membership. */
export async function acceptGovInvitation(c: Ctx): Promise<Result> {
  const b = parse(z.strictObject({ token: z.string().regex(/^[0-9a-f]{48}$/, "invalid") }), c.body);
  return { data: await rpc(c.sb, "gov_accept_invitation", { p_token: b.token }), headers: NO_STORE };
}

/** GET /admin/gov/members?body=: members and pending invitations (administrators). No verification notes: only the method and who checked. */
export async function adminListMembers(c: Ctx): Promise<Result> {
  needAdmin(c);
  const body = c.url.searchParams.get("body");
  if (body && !SLUG_RE.test(body)) throw new ApiError("validation_failed", "Invalid body.", { body: "invalid" });
  return { data: await rpc(c.sb, "gov_admin_members", { p_body: body || null }), headers: NO_STORE };
}

const Invite = z.strictObject({ body: SLUG, email: z.email().max(200), role: Role, exception_reason: z.string().trim().min(10).max(300).optional() });
/** POST /admin/gov/members: invite. The token is in the answer once; share it only with the invited person. No email is sent from here. */
export async function adminInviteMember(c: Ctx): Promise<Result> {
  needAdmin(c);
  const b = parse(Invite, c.body);
  const out = await rpc<{ id: string; token: string; expires_at: string }>(c.sb, "gov_invite", { p_body: b.body, p_email: b.email, p_role: b.role, p_exception_reason: b.exception_reason ?? null });
  return { status: 201, data: { id: out.id, expires_at: out.expires_at, invite_token: out.token, note: "The token is shown once; hand it over only through the checked channel." }, headers: NO_STORE };
}

/** POST /admin/gov/members/invitations/{id}/revoke */
export async function adminRevokeInvitation(c: Ctx): Promise<Result> {
  needAdmin(c);
  return { data: await rpc(c.sb, "gov_invitation_revoke", { p_id: idOf(c) }) };
}

const Verify = z.strictObject({ method: z.enum(["official_letter", "callback", "in_person", "other_documented"]).optional(), note: z.string().trim().min(10).max(500) });
/** POST /admin/gov/members/{id}/verify: record the out-of-band check. A different person than the member and the inviter; ministries need a second signature (call again). */
export async function adminVerifyMember(c: Ctx): Promise<Result> {
  needAdmin(c);
  const b = parse(Verify, c.body);
  return { data: await rpc(c.sb, "gov_member_verify", { p_member: idOf(c), p_method: b.method ?? null, p_note: b.note }) };
}

const Status = z.strictObject({ status: z.enum(["active", "suspended", "removed"]), reason: z.string().trim().min(5).max(500) });
/** POST /admin/gov/members/{id}/status: suspend, reinstate (a different administrator than the one who suspended) or remove. */
export async function adminSetMemberStatus(c: Ctx): Promise<Result> {
  needAdmin(c);
  const b = parse(Status, c.body);
  return { data: await rpc(c.sb, "gov_member_set_status", { p_member: idOf(c), p_status: b.status, p_reason: b.reason }) };
}

const SelfPublish = z.strictObject({ value: z.boolean(), reason: z.string().trim().min(10).max(500).optional() });
/** POST /admin/gov/bodies/{slug}/self-publish: let a body publish without a second approver (weakens a check; a reason and a different administrator than the creator). */
export async function adminSetSelfPublish(c: Ctx): Promise<Result> {
  needAdmin(c);
  const slug = SLUG.safeParse(c.params.slug);
  if (!slug.success) throw new ApiError("not_found", "Body not found.");
  const b = parse(SelfPublish, c.body);
  if (b.value && !b.reason) throw new ApiError("validation_failed", "A reason is needed.", { reason: "required_or_invalid" });
  return { data: await rpc(c.sb, "gov_body_set_self_publish", { p_slug: slug.data, p_value: b.value, p_reason: b.reason ?? null }) };
}

/**
 * For the notice routes of the next package: refuses unless the signed-in publisher may do `action` for `bodyId`, with the reason in `field_errors._`
 * (`mfa_required` makes the browser start the second step, `no_permission` is a plain refusal). The database decides (gov_can_explain); the in-memory
 * check only saves the round trip for the clear cases. Publishing needs an aal2 session whatever `enforce_mfa` says.
 */
export async function requireGovAction(c: Ctx, bodyId: string, action: GovAction): Promise<void> {
  if (!GOV_ACTIONS.includes(action)) throw new ApiError("forbidden", "Unknown action.");
  if (c.actor && govCheck(c.actor, bodyId, action) === "no_permission" && c.actor.role !== "admin") throw new ApiError("forbidden", "You are not allowed to do this.", { _: "no_permission" });
  const why = await rpc<string>(c.sb, "gov_can_explain", { p_body: bodyId, p_action: action });
  if (why === "mfa_required") throw new ApiError("forbidden", "Two-factor sign-in is required for this action.", { _: "mfa_required" });
  if (why !== "ok") throw new ApiError("forbidden", "You are not allowed to do this.", { _: "no_permission" });
}
