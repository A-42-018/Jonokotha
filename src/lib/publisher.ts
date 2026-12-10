import { api } from "./api-client";
import type { GovMembershipView } from "./gov-members";
import { noticeProblems, type NoticeKind } from "./notice-rules";

/** The publisher workspace (NT-M2): the browser calls and the plain rules of its forms. The server and the database decide again. */
export interface PubNotice {
  ref: string; status: string; kind: NoticeKind; title_bn: string | null; title_en: string | null; summary_bn: string | null; summary_en: string | null; body_bn: string | null; body_en: string | null;
  memo_no: string | null; issued_on: string | null; closes_at: string | null; closing_note: string | null; scope_level: string; source_url: string | null; issuer_body_id: string | null;
  review_note: string | null; withdraw_reason: string | null; correction_of: string | null; correction_note: string | null; created_at: string; updated_at: string; published_at?: string | null;
}
export interface PubDetail { notice: PubNotice; areas: { id: string; admin_unit_id: string | null; constituency_id: string | null }[]; files: { id: string; url: string | null; title: string | null }[] }
export interface PubList { items: PubNotice[]; source_suffixes: string[] }
export interface GovMe { memberships: GovMembershipView[]; mfa_ok: boolean }

const q = encodeURIComponent;
export const fetchGovMe = () => api<GovMe>("/office/gov/me").then((r) => r.data);
export const fetchMine = (status: string, body?: string) => api<PubList>(`/office/gov/notices?status=${q(status)}&limit=20${body ? `&body=${q(body)}` : ""}`).then((r) => r.data);
export const fetchOne = (ref: string) => api<PubDetail>(`/office/gov/notices/${q(ref)}`).then((r) => r.data);
export const createDraft = (body: Record<string, unknown>) => api<{ ref: string }>("/office/gov/notices", { body }).then((r) => r.data);
export const saveDraft = (ref: string, body: Record<string, unknown>) => api<{ ref: string }>(`/office/gov/notices/${q(ref)}`, { method: "PATCH", body }).then((r) => r.data);
export type Step = "submit" | "return" | "publish" | "withdraw" | "correct";
export const takeStep = (ref: string, step: Step, body: Record<string, unknown> = {}) => api<{ ref: string; status?: string }>(`/office/gov/notices/${q(ref)}/${step}`, { body }).then((r) => r.data);
export const addLink = (ref: string, url: string, title: string) => api<unknown>(`/office/gov/notices/${q(ref)}/files`, { body: { url, ...(title ? { title } : {}) } });
export const addUpload = (ref: string, file: File) => { const form = new FormData(); form.set("file", file); return api<unknown>(`/office/gov/notices/${q(ref)}/files`, { form }); };
export const removeAttachment = (ref: string, id: string) => api<unknown>(`/office/gov/notices/${q(ref)}/files/${q(id)}`, { method: "DELETE" });

/** The scopes the form can name today: the whole country or chosen seats. Other levels need the area data files, which do not exist yet. */
export const FORM_SCOPES = ["national", "constituency"] as const;
export type FormScope = (typeof FORM_SCOPES)[number] | "keep";

export interface Form {
  kind: NoticeKind; title_bn: string; title_en: string; summary_bn: string; summary_en: string; body_bn: string; body_en: string;
  memo_no: string; issued_on: string; closes: string; closing_note: string; source_url: string; scope: FormScope;
}
export const emptyForm = (): Form => ({ kind: "notice", title_bn: "", title_en: "", summary_bn: "", summary_en: "", body_bn: "", body_en: "", memo_no: "", issued_on: "", closes: "", closing_note: "", source_url: "", scope: "national" });
export const formOf = (n: PubNotice): Form => ({
  kind: n.kind, title_bn: n.title_bn ?? "", title_en: n.title_en ?? "", summary_bn: n.summary_bn ?? "", summary_en: n.summary_en ?? "", body_bn: n.body_bn ?? "", body_en: n.body_en ?? "",
  memo_no: n.memo_no ?? "", issued_on: n.issued_on ?? "", closes: n.closes_at ? n.closes_at.slice(0, 10) : "", closing_note: n.closing_note ?? "", source_url: n.source_url ?? "", scope: "keep",
});

const TEXTS = ["title_bn", "title_en", "summary_bn", "summary_en", "body_bn", "body_en", "memo_no", "issued_on", "closing_note", "source_url"] as const;
/** The request body: for a new draft what was filled in, for a change only what differs (an emptied text is sent as null). */
export function payload(f: Form, before: Form | null, seats: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of TEXTS) {
    const v = f[k].trim();
    if (before ? v !== before[k].trim() : v) out[k] = v || null;
  }
  if (before ? f.closes !== before.closes : f.closes) out.closes_at = f.closes || null;
  if (!before || f.kind !== before.kind) out.kind = f.kind;
  if (f.scope === "national") { out.scope_level = "national"; out.areas = []; }
  if (f.scope === "constituency" && seats.length) out.constituencies = seats;
  return out;
}

/**
 * What is wrong in the form, with the same rules as the server (`noticeProblems`). A draft may be saved unfinished, so a short or empty Bangla title or
 * summary is only reported when the person wants to send it for approval.
 */
export function formProblems(f: Form, suffixes: readonly string[], seats: string[], forApproval: boolean): string[] {
  const scope = f.scope === "keep" ? "national" : f.scope;
  const bad = noticeProblems(
    { origin: "office", issuer: "x", kind: f.kind, title_bn: f.title_bn, title_en: f.title_en, summary_bn: f.summary_bn, summary_en: f.summary_en, body_bn: f.body_bn, body_en: f.body_en,
      memo_no: f.memo_no, issued_on: f.issued_on || null, closes_at: f.closes || null, closing_note: f.closing_note, scope_level: scope, source_url: f.source_url },
    suffixes, scope === "constituency" ? seats.map((s) => ({ constituencyId: s })) : [],
  );
  return forApproval ? bad : bad.filter((k) => !((k === "title_bn" && !f.title_bn.trim()) || (k === "summary_bn" && !f.summary_bn.trim())));
}

/** The buttons a person may be offered for one notice. The database still checks two people and the second step. */
export function stepsFor(status: string, actions: readonly string[]): (Step | "edit")[] {
  const can = (a: string) => actions.includes(a);
  if (status === "draft") return [...(can("draft") ? (["edit"] as const) : []), ...(can("submit") ? (["submit"] as const) : []), ...(can("publish") ? (["publish"] as const) : [])];
  if (status === "submitted") return [...(can("return") ? (["return"] as const) : []), ...(can("publish") ? (["publish"] as const) : [])];
  if (status === "published") return [...(can("withdraw") ? (["withdraw"] as const) : []), ...(can("correct") ? (["correct"] as const) : [])];
  return [];
}
