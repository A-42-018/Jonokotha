import { api } from "@/lib/api-client";

const enc = encodeURIComponent;

// (e) Staff ------------------------------------------------------------------------------------------------------------------
export type StaffRole = "case_officer" | "office_manager" | "mp" | "agency_liaison";
export type MemberStatus = "active" | "suspended";
export interface StaffMember { id: string; name: string | null; office_role: StaffRole; status: MemberStatus; is_me: boolean; since: string; has_agency: boolean; can_edit: boolean }
export interface StaffList { members: StaffMember[]; viewer: { is_admin: boolean; can_manage: boolean }; is_sample?: boolean }
export const fetchStaff = (constituency: string) => api<StaffList>(`/office/staff?${new URLSearchParams({ constituency })}`).then((r) => r.data);
export const setStaffRole = (id: string, role: StaffRole, reason: string) => api<unknown>(`/office/staff/${enc(id)}/role`, { body: { role, reason: reason.trim() } });
export const setStaffStatus = (id: string, status: MemberStatus, reason: string) => api<unknown>(`/office/staff/${enc(id)}/status`, { body: { status, reason: reason.trim() } });
export const REASON_MIN = 5;
export const reasonTooShort = (s: string) => s.trim().length < REASON_MIN;

/**
 * Roles the screen offers for one member. A hint only: the database refuses anything else (migration 0112).
 * A manager moves a member between case officer and agency liaison; an administrator may use all four. Never the member's current role.
 */
export function roleChoices(member: Pick<StaffMember, "office_role" | "has_agency">, viewer: StaffList["viewer"]): StaffRole[] {
  const all: StaffRole[] = viewer.is_admin ? ["case_officer", "office_manager", "mp", "agency_liaison"] : ["case_officer", "agency_liaison"];
  return all.filter((r) => r !== member.office_role && (r !== "agency_liaison" || member.has_agency));
}

// (c) Approvals ----------------------------------------------------------------------------------------------------------------
export type ApprovalStatus = "pending" | "approved" | "rejected";
export interface ApprovalItem {
  id: string; target_type: "announcement" | "public_reply" | "project_change" | "event"; target_ref: string; status: ApprovalStatus; requested_at: string; decided_at: string | null;
  decision_note: string | null; mine: boolean; title: string | null; body: string | null; change: Record<string, unknown> | null;
}
export interface ApprovalState { required: boolean; mp_active: boolean; in_effect: boolean; can_decide: boolean; can_switch: boolean; pending: number }
export const fetchApprovalQueue = (constituency: string, status?: ApprovalStatus) => api<{ requests: ApprovalItem[] }>(`/office/approval-queue?${new URLSearchParams({ constituency, ...(status ? { status } : {}) })}`).then((r) => r.data.requests);
export const fetchApprovalState = (constituency: string) => api<ApprovalState>(`/office/approval-state?${new URLSearchParams({ constituency })}`).then((r) => r.data);
export const decideApprovalRequest = (id: string, decision: "approve" | "reject", note: string) => api<unknown>(`/office/approvals/${enc(id)}/decision`, { body: { decision, ...(note.trim() ? { note: note.trim() } : {}) } });
export const setApprovalRequired = (constituency: string, required: boolean) => api<unknown>(`/office/constituencies/${enc(constituency)}/mp-approval`, { body: { required } });
/** A rejection needs a reason of 5 characters (database rule); an approval needs none. */
export const rejectNeedsReason = (note: string) => note.trim().length < REASON_MIN;

// (d) Project evidence ---------------------------------------------------------------------------------------------------------
export interface EvidenceItem { id: string; note: string; url: string | null; created_at: string }
export const fetchEvidence = (ref: string) => api<EvidenceItem[]>(`/office/projects/${enc(ref)}/evidence`).then((r) => r.data);
export const addEvidence = (ref: string, note: string, url: string) => api<unknown>(`/office/projects/${enc(ref)}/evidence`, { body: { note: note.trim(), ...(url.trim() ? { url: url.trim() } : {}) } });
export const evidenceLinkOk = (url: string) => !url.trim() || /^https?:\/\/[^\s]+$/i.test(url.trim());

// (f) Office audit trail -------------------------------------------------------------------------------------------------------
export interface AuditItem { id: string; created_at: string; action: string; actor_kind: string | null; actor_role: string | null; actor_office_role: StaffRole | null; resource_type: string; resource_id: string | null }
export interface AuditPage { items: AuditItem[]; has_more: boolean }
export const fetchOfficeAudit = (constituency: string, before?: string) => api<AuditPage>(`/office/audit-log?${new URLSearchParams({ constituency, ...(before ? { before } : {}) })}`).then((r) => r.data);

// (b) Agency liaison ---------------------------------------------------------------------------------------------------------
export interface LiaisonCase {
  referral_id: string; ref: string; title: string; category: string; description: string; area: string | null; constituency_key: string;
  forwarded_at: string | null; acknowledged_at: string | null; task_status: "open" | "acknowledged" | "closed"; registration_status: string;
  external_reference: string | null; contact_channel: string | null; closure_evidence: string | null;
}
export const fetchLiaisonCases = () => api<LiaisonCase[]>("/liaison/cases").then((r) => r.data);
const lp = (id: string, action: string) => `/liaison/referrals/${enc(id)}/${action}`;
export const liaisonAcknowledge = (id: string) => api<unknown>(lp(id, "acknowledge"), { body: {} });
export const liaisonUpdate = (id: string, note: string, isPublic: boolean) => api<unknown>(lp(id, "updates"), { body: { note: note.trim(), public: isPublic } });
export const liaisonReference = (id: string, external_reference: string, channel: string) =>
  api<unknown>(lp(id, "reference"), { body: { ...(external_reference.trim() ? { external_reference: external_reference.trim() } : {}), ...(channel.trim() ? { channel: channel.trim() } : {}) } });
export const liaisonClose = (id: string, evidence: string, note: string) => api<unknown>(lp(id, "close"), { body: { evidence: evidence.trim(), ...(note.trim() ? { note: note.trim() } : {}) } });
export const EVIDENCE_MIN = 5;

