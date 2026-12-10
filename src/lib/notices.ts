import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { ApiError, fromDbError, parse, rpc, type Ctx, type Result } from "./api";
import { KEY_RE } from "./constituency";
import { country } from "./country";
import { requireGovAction } from "./gov-members";
import { SLUG_RE } from "./gov-rules";
import { prepareImage, scanForMalware } from "./media";
import { draftAndSave } from "./notice-ai";
import {
  closingInstant, FIELD_MAX, isPdfBytes, MAX_AREAS, MAX_FILE_BYTES, MAX_TOPICS, NOTICE_KINDS, NOTICE_STATUSES, NOTICE_TOPICS, plainTextProblem, REVIEW_DECISIONS, SCOPE_LEVELS, SUFFIX_RE,
} from "./notice-rules";
import { serviceClient } from "./supabase/service";

/**
 * Notices core services (NT-N1, migration 0304). Routes are one-line `run()` calls; this file validates input, checks who may act, calls the audited database
 * functions and turns refusals into the API's stable codes. The rules (two people, self-publish, the daily cap, the domain check, the state machine) are the
 * database's: nothing here decides them again, it only saves a round trip for the clear cases.
 *
 * Every write calls `requireGovAction` (office routes) or `needReviewer` / `needAdmin` (admin routes) BEFORE it writes. Publishing, withdrawing and
 * correcting need a two-step (aal2) session while the setting gov_publish_requires_mfa is true: `requireGovAction` answers `mfa_required` for a body's
 * members, `requireReviewerMfa` does the same for administrators and moderators.
 */
export const NOTICE_BUCKET = "notice-files";
const NO_STORE = { "Cache-Control": "private, no-store" };
const REF_RE = /^NT-\d{4}-\d{1,9}$/;

const NOTICE_COLS = "id,ref,origin,status,hidden_from,issuer_body_id,kind,topics,title_bn,title_en,summary_bn,summary_en,summary_source,body_bn,body_en,memo_no,issued_on,closes_at,closing_note,expires_at,published_at,is_urgent,scope_level,source_url,source_checked_at,ai_flags,duplicate_of,correction_of,correction_note,superseded_by,created_by,last_edited_by,submitted_by,submitted_at,approved_by,self_published,withdraw_reason,withdrawn_at,hidden_reason,review_note,is_demo,created_at,updated_at";
export interface NoticeRow {
  id: string; ref: string; origin: "collector" | "office" | "admin"; status: string; issuer_body_id: string | null; kind: string; title_bn: string | null;
  source_url: string | null; created_by: string | null; [k: string]: unknown;
}

// ---- input --------------------------------------------------------------------------------------------------------------------------------------------------

const SLUG = z.string().regex(SLUG_RE, "invalid").max(80);
const HTTPS = z.string().trim().max(FIELD_MAX.url).regex(/^https:\/\/\S+$/, "https only");
const Day = z.iso.date();
const When = z.union([z.iso.date(), z.iso.datetime({ offset: true })]);
const text = (max: number) => z.string().trim().max(max).refine((v) => plainTextProblem(v, max) === null, "plain text only");
const Area = z.strictObject({ admin_unit_id: z.uuid().optional(), constituency_id: z.uuid().optional() })
  .refine((a) => !!a.admin_unit_id !== !!a.constituency_id, "name a unit or a constituency");
const Areas = z.array(Area).max(MAX_AREAS);

/** The editable fields of a notice; every key is optional (a PATCH sends only what changed) and null clears a text. */
const FieldShape = {
  kind: z.enum(NOTICE_KINDS).optional(),
  topics: z.array(z.enum(NOTICE_TOPICS)).max(MAX_TOPICS).optional(),
  title_bn: text(FIELD_MAX.title).nullable().optional(), title_en: text(FIELD_MAX.title).nullable().optional(),
  summary_bn: text(FIELD_MAX.summary).nullable().optional(), summary_en: text(FIELD_MAX.summary).nullable().optional(),
  body_bn: text(FIELD_MAX.body).nullable().optional(), body_en: text(FIELD_MAX.body).nullable().optional(),
  memo_no: text(FIELD_MAX.memo).nullable().optional(),
  issued_on: Day.nullable().optional(), closes_at: When.nullable().optional(), closing_note: text(FIELD_MAX.closingNote).nullable().optional(), expires_at: When.nullable().optional(),
  scope_level: z.enum(SCOPE_LEVELS).optional(),
  source_url: HTTPS.nullable().optional(), source_checked_at: Day.nullable().optional(),
  is_urgent: z.boolean().optional(),
};
/** Seats may be named by key (the screens know keys, not ids); they replace `areas` and make the notice seat-scoped. */
const Seats = z.array(z.string().regex(KEY_RE, "invalid")).min(1).max(MAX_AREAS);
const Fields = z.strictObject({ ...FieldShape, areas: Areas.optional(), constituencies: Seats.optional() });
type FieldsIn = z.infer<typeof Fields>;
const Create = z.strictObject({ ...FieldShape, body: SLUG, areas: Areas.optional(), constituencies: Seats.optional() });

/** The jsonb the database function reads: only the keys the caller sent; a plain closing day becomes the end of that day in the country's time zone. */
function dbFields(f: Omit<FieldsIn, "areas">): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(f)) {
    if (v === undefined) continue;
    if ((k === "closes_at" || k === "expires_at") && typeof v === "string") {
      const t = closingInstant(v, country().timezone);
      if (!t) throw new ApiError("validation_failed", "Some fields are missing or invalid.", { [k]: "invalid" });
      out[k] = t;
    } else out[k] = v;
  }
  return out;
}
const splitAreas = <T extends { areas?: unknown }>(o: T): [Omit<T, "areas">, unknown[] | null] => { const { areas, ...rest } = o; return [rest, (areas as unknown[] | undefined) ?? null]; };

const refOf = (c: Ctx) => { const r = c.params.ref; if (!r || !REF_RE.test(r)) throw new ApiError("not_found", "Notice not found."); return r; };
const idOf = (c: Ctx, name: string) => { const r = z.uuid().safeParse(c.params[name]); if (!r.success) throw new ApiError("not_found", "Not found."); return r.data; };

async function loadRow(c: Ctx, ref: string): Promise<NoticeRow> {
  const { data, error } = await c.sb.from("notices").select(NOTICE_COLS).eq("ref", ref).maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError("not_found", "Notice not found.");
  return data as unknown as NoticeRow;
}

// ---- who may act --------------------------------------------------------------------------------------------------------------------------------------------

const needAdmin = (c: Ctx) => { if (c.actor?.role !== "admin") throw new ApiError("forbidden", "Administrators only."); };
const needReviewer = (c: Ctx) => { if (!c.actor || (c.actor.role !== "admin" && c.actor.role !== "moderator")) throw new ApiError("forbidden", "Administrators and moderators only."); };
/** Publishing, hiding and reviewing by staff also need the second step while the setting is on (the database refuses too; this gives the stable code first). */
async function requireReviewerMfa(c: Ctx) {
  const ok = await rpc<boolean>(c.sb, "gov_mfa_ok");
  if (ok === false) throw new ApiError("forbidden", "Two-factor sign-in is required for this action.", { _: "mfa_required" });
}

/** An office route works on a notice of the caller's own body and only on office posts (collected items and typed links belong to the admin routes). */
async function loadOffice(c: Ctx, action: Parameters<typeof requireGovAction>[2]): Promise<NoticeRow> {
  const row = await loadRow(c, refOf(c));
  if (row.origin !== "office" || !row.issuer_body_id) throw new ApiError("not_found", "Notice not found.");
  await requireGovAction(c, row.issuer_body_id, action);
  return row;
}
async function loadReviewer(c: Ctx): Promise<NoticeRow> {
  needReviewer(c);
  return loadRow(c, refOf(c));
}

async function withAreasAndFiles(c: Ctx, row: NoticeRow) {
  const [areas, files] = await Promise.all([
    c.sb.from("notice_areas").select("id,admin_unit_id,constituency_id").eq("notice_id", row.id),
    c.sb.from("notice_files").select("id,kind,url,mime_type,bytes,scan_status,title,created_at").eq("notice_id", row.id).order("created_at"),
  ]);
  for (const r of [areas, files]) if (r.error) throw fromDbError(r.error);
  return { notice: row, areas: areas.data ?? [], files: files.data ?? [] };
}

// ---- lists --------------------------------------------------------------------------------------------------------------------------------------------------

const Cursor = z.string().regex(/^[0-9T:.+-]+Z?_[0-9a-f-]{36}$/, "invalid");
const ListQuery = z.object({
  body: SLUG.optional(), status: z.enum(NOTICE_STATUSES).optional(), origin: z.enum(["collector", "office", "admin"]).optional(), kind: z.enum(NOTICE_KINDS).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50), after: Cursor.optional(),
});
function listParams(c: Ctx) {
  const sp = c.url.searchParams;
  const get = (k: string) => sp.get(k) ?? undefined;
  return parse(ListQuery, { body: get("body"), status: get("status"), origin: get("origin"), kind: get("kind"), limit: get("limit"), after: get("after") });
}
function pageOf(rows: unknown[], limit: number): Result["page"] {
  const items = rows.slice(0, limit) as { updated_at: string; id: string }[];
  const last = items[items.length - 1];
  return { next_cursor: rows.length > limit && last ? `${last.updated_at}_${last.id}` : null, limit };
}
function pagedSelect(c: Ctx, q: z.infer<typeof ListQuery>) {
  let sel = c.sb.from("notices").select(NOTICE_COLS).order("updated_at", { ascending: false }).order("id", { ascending: false }).limit(q.limit + 1);
  if (q.status) sel = sel.eq("status", q.status);
  if (q.origin) sel = sel.eq("origin", q.origin);
  if (q.kind) sel = sel.eq("kind", q.kind);
  if (q.after) { const [ts, id] = q.after.split("_"); sel = sel.or(`updated_at.lt.${ts},and(updated_at.eq.${ts},id.lt.${id})`); }
  return sel;
}

/** GET /office/gov/notices: the notices of the caller's bodies (an administrator names one with ?body=). Also the allowlisted link suffixes, for the form's own check. */
export async function officeListNotices(c: Ctx): Promise<Result> {
  const q = listParams(c);
  const mine = (c.actor?.gov ?? []).map((g) => g.bodyId);
  const admin = c.actor?.role === "admin";
  if (!q.body && !admin && !mine.length) return { data: { items: [], source_suffixes: [] }, page: { next_cursor: null, limit: q.limit }, headers: NO_STORE };
  let bodyId: string | null = null;
  if (q.body) {
    const { data: b, error } = await c.sb.from("gov_bodies").select("id").eq("slug", q.body).maybeSingle();
    if (error) throw fromDbError(error);
    bodyId = (b as { id: string } | null)?.id ?? null;
    if (!bodyId || (!admin && !mine.includes(bodyId))) throw new ApiError("not_found", "Body not found.");
  }
  let sel = pagedSelect(c, q).neq("status", "collected");
  if (bodyId) sel = sel.eq("issuer_body_id", bodyId);
  else if (!admin) sel = sel.in("issuer_body_id", mine);
  const [{ data, error }, suffixes] = await Promise.all([sel, rpc<string[]>(c.sb, "notice_source_suffixes")]);
  if (error) throw fromDbError(error);
  const rows = data ?? [];
  return { data: { items: rows.slice(0, q.limit), source_suffixes: suffixes ?? [] }, page: pageOf(rows, q.limit), headers: NO_STORE };
}

/** GET /admin/notices?status=&origin=&kind=: the review queue (collected by default) and every other state, for administrators and moderators. */
export async function adminListNotices(c: Ctx): Promise<Result> {
  needReviewer(c);
  const q = listParams(c);
  let sel = pagedSelect(c, { ...q, status: q.status ?? "collected" });
  if (q.body) {
    const { data: b, error } = await c.sb.from("gov_bodies").select("id").eq("slug", q.body).maybeSingle();
    if (error) throw fromDbError(error);
    if (!b) throw new ApiError("not_found", "Body not found.");
    sel = sel.eq("issuer_body_id", (b as { id: string }).id);
  }
  const { data, error } = await sel;
  if (error) throw fromDbError(error);
  const rows = data ?? [];
  return { data: rows.slice(0, q.limit), page: pageOf(rows, q.limit), headers: NO_STORE };
}

// ---- one notice ---------------------------------------------------------------------------------------------------------------------------------------------

/** GET /office/gov/notices/{ref}: the notice with its areas and files. Reading needs only the body's `view` right. */
export async function officeGetNotice(c: Ctx): Promise<Result> {
  const row = await loadRow(c, refOf(c));
  if (row.origin === "collector" && c.actor?.role !== "admin" && c.actor?.role !== "moderator") throw new ApiError("not_found", "Notice not found.");
  return { data: await withAreasAndFiles(c, row), headers: NO_STORE };
}

/** GET /admin/notices/{ref}: the same, plus likely duplicates for the reviewer. */
export async function adminGetNotice(c: Ctx): Promise<Result> {
  const row = await loadReviewer(c);
  const [detail, dups] = await Promise.all([withAreasAndFiles(c, row), rpc<unknown[]>(c.sb, "notice_possible_duplicates", { p_ref: row.ref })]);
  return { data: { ...detail, possible_duplicates: dups ?? [] }, headers: NO_STORE };
}

// ---- the office: draft, change, submit, return, publish, withdraw, correct -----------------------------------------------------------------------------------

/** POST /office/gov/notices {body, ...fields, areas?}: a new draft for a body the caller may draft for. */
export async function officeCreateDraft(c: Ctx): Promise<Result> {
  const b = parse(Create, c.body);
  const { data: body, error } = await c.sb.from("gov_bodies").select("id").eq("slug", b.body).maybeSingle();
  if (error) throw fromDbError(error);
  if (!body) throw new ApiError("not_found", "Body not found.");
  await requireGovAction(c, (body as { id: string }).id, "draft");
  const { body: slug, constituencies, ...rest } = b;
  let [fields, areas] = splitAreas(rest);
  if (constituencies) { areas = await seatAreas(c, constituencies); fields = { ...fields, scope_level: "constituency" }; }
  return { status: 201, data: await rpc(c.sb, "notice_save_draft", { p_ref: null, p_body: slug, p_fields: dbFields(fields), p_areas: areas }), headers: NO_STORE };
}

/** PATCH /office/gov/notices/{ref}: change a draft (only the keys sent). */
export async function officeUpdateDraft(c: Ctx): Promise<Result> {
  const row = await loadOffice(c, "draft");
  const { constituencies, ...rest } = parse(Fields, c.body);
  let [fields, areas] = splitAreas(rest);
  if (constituencies) { areas = await seatAreas(c, constituencies); fields = { ...fields, scope_level: "constituency" }; }
  return { data: await rpc(c.sb, "notice_save_draft", { p_ref: row.ref, p_body: null, p_fields: dbFields(fields), p_areas: areas }), headers: NO_STORE };
}

/** POST .../submit: draft to submitted (an editor or an approver). */
export async function officeSubmit(c: Ctx): Promise<Result> {
  const row = await loadOffice(c, "submit");
  return { data: await rpc(c.sb, "notice_submit", { p_ref: row.ref }), headers: NO_STORE };
}

const NoteBody = z.strictObject({ note: z.string().trim().min(5).max(FIELD_MAX.note) });
/** POST .../return {note}: an approver sends a submitted notice back to draft with a note. */
export async function officeReturn(c: Ctx): Promise<Result> {
  const row = await loadOffice(c, "return");
  const b = parse(NoteBody, c.body);
  return { data: await rpc(c.sb, "notice_return", { p_ref: row.ref, p_note: b.note }), headers: NO_STORE };
}

/** POST .../publish: an approver who did not write it (or any approver where the body may self-publish). Needs the second step. */
export async function officePublish(c: Ctx): Promise<Result> {
  const row = await loadOffice(c, "publish");
  return { data: await rpc(c.sb, "notice_publish", { p_ref: row.ref }), headers: NO_STORE };
}

const ReasonBody = z.strictObject({ reason: z.string().trim().min(10).max(FIELD_MAX.reason) });
/** POST .../withdraw {reason}: the notice stays as a tombstone with the public reason. Needs the second step. */
export async function officeWithdraw(c: Ctx): Promise<Result> {
  const row = await loadOffice(c, "withdraw");
  const b = parse(ReasonBody, c.body);
  return { data: await rpc(c.sb, "notice_withdraw", { p_ref: row.ref, p_reason: b.reason }), headers: NO_STORE };
}

const CorrectBody = z.strictObject({ note: z.string().trim().min(5).max(FIELD_MAX.note), fields: z.strictObject(FieldShape).optional() });
/** POST .../correct {note, fields?}: a new draft that starts as a copy; publishing it marks this notice superseded. Needs the second step. */
export async function officeCorrect(c: Ctx): Promise<Result> {
  const row = await loadOffice(c, "correct");
  const b = parse(CorrectBody, c.body);
  return { status: 201, data: await rpc(c.sb, "notice_correct", { p_ref: row.ref, p_note: b.note, p_fields: dbFields(b.fields ?? {}) }), headers: NO_STORE };
}

// ---- administrators and moderators ----------------------------------------------------------------------------------------------------------------------------

const Issuer = z.object({ issuer: SLUG.optional() });
const ReviewBody = z.strictObject({
  decision: z.enum(REVIEW_DECISIONS), note: z.string().trim().max(FIELD_MAX.note).optional(), duplicate_of: z.string().regex(REF_RE).optional(),
  changes: z.strictObject({ ...FieldShape, ...Issuer.shape, areas: Areas.optional() }).optional(),
  /** Parliamentary seats by key (the screen knows seats by key, not id): approving with them makes a seat-scoped notice. */
  constituencies: z.array(z.string().regex(KEY_RE, "invalid")).min(1).max(MAX_AREAS).optional(),
});

async function seatAreas(c: Ctx, keys: string[]): Promise<{ constituency_id: string }[]> {
  const wanted = [...new Set(keys)];
  const { data, error } = await c.sb.from("constituencies").select("id,key").in("key", wanted);
  if (error) throw fromDbError(error);
  const rows = (data ?? []) as { id: string; key: string }[];
  if (rows.length !== wanted.length) throw new ApiError("validation_failed", "A seat was not found.", { constituencies: "unknown" });
  return rows.map((r) => ({ constituency_id: r.id }));
}
/** POST /admin/notices/{ref}/review: approve (with the reviewer's corrections), reject (a reason) or mark a duplicate. Nothing collected is public before this. */
export async function adminReview(c: Ctx): Promise<Result> {
  const row = await loadReviewer(c);
  const b = parse(ReviewBody, c.body);
  if (b.decision === "reject" && (!b.note || b.note.length < 5)) throw new ApiError("validation_failed", "A reason is needed.", { note: "required_or_invalid" });
  if (b.decision === "duplicate" && !b.duplicate_of) throw new ApiError("validation_failed", "Name the notice this duplicates.", { duplicate_of: "required_or_invalid" });
  if (b.decision === "approve") await requireReviewerMfa(c);
  let [changes, areas] = splitAreas(b.changes ?? {});
  if (b.constituencies) {
    areas = await seatAreas(c, b.constituencies);
    changes = { ...changes, scope_level: "constituency" };
  }
  const { issuer, ...fields } = changes as Omit<FieldsIn, "areas"> & { issuer?: string };
  return {
    data: await rpc(c.sb, "notice_review_collected", {
      p_ref: row.ref, p_decision: b.decision, p_note: b.note ?? null, p_duplicate_of: b.duplicate_of ?? null,
      p_changes: { ...dbFields(fields), ...(issuer ? { issuer } : {}) }, p_areas: areas,
    }),
    headers: NO_STORE,
  };
}

const FromLink = z.strictObject({ issuer: SLUG, source_url: HTTPS, fields: z.strictObject({ ...FieldShape }).omit({ source_url: true }).optional(), areas: Areas.optional() });
/** POST /admin/notices/from-link: an administrator types a notice from an official page that cannot be collected. A different person publishes it. */
export async function adminFromLink(c: Ctx): Promise<Result> {
  needAdmin(c);
  const b = parse(FromLink, c.body);
  return { status: 201, data: await rpc(c.sb, "notice_from_link", { p_issuer: b.issuer, p_source_url: b.source_url, p_fields: dbFields(b.fields ?? {}), p_areas: b.areas ?? null }), headers: NO_STORE };
}

/** PATCH /admin/notices/{ref}: change a draft the administrator typed from a link (the database refuses any other notice). */
export async function adminUpdateDraft(c: Ctx): Promise<Result> {
  needAdmin(c);
  const row = await loadRow(c, refOf(c));
  const [fields, areas] = splitAreas(parse(Fields, c.body));
  return { data: await rpc(c.sb, "notice_save_draft", { p_ref: row.ref, p_body: null, p_fields: dbFields(fields), p_areas: areas }), headers: NO_STORE };
}

/** POST /admin/notices/{ref}/publish: a typed-from-link draft, published by a different administrator or moderator (the database refuses the typist). */
export async function adminPublish(c: Ctx): Promise<Result> {
  const row = await loadReviewer(c);
  await requireReviewerMfa(c);
  return { data: await rpc(c.sb, "notice_publish", { p_ref: row.ref }), headers: NO_STORE };
}

/** POST /admin/notices/{ref}/withdraw {reason}: for a notice that no body's account wrote (collected or typed from a link). */
export async function adminWithdraw(c: Ctx): Promise<Result> {
  const row = await loadReviewer(c);
  await requireReviewerMfa(c);
  const b = parse(ReasonBody, c.body);
  return { data: await rpc(c.sb, "notice_withdraw", { p_ref: row.ref, p_reason: b.reason }), headers: NO_STORE };
}

/** POST /admin/notices/{ref}/hide {reason}: legal or moderation reason; the public page disappears (it is not a tombstone). */
export async function adminHide(c: Ctx): Promise<Result> {
  const row = await loadReviewer(c);
  await requireReviewerMfa(c);
  const b = parse(ReasonBody, c.body);
  return { data: await rpc(c.sb, "notice_hide", { p_ref: row.ref, p_reason: b.reason }), headers: NO_STORE };
}

/** POST /admin/notices/{ref}/unhide {reason}: administrators only. */
export async function adminUnhide(c: Ctx): Promise<Result> {
  needAdmin(c);
  const row = await loadRow(c, refOf(c));
  await requireReviewerMfa(c);
  const b = parse(ReasonBody, c.body);
  return { data: await rpc(c.sb, "notice_unhide", { p_ref: row.ref, p_reason: b.reason }), headers: NO_STORE };
}

const DRAFT_REFUSAL: Record<string, string> = {
  no_key: "No model provider is configured.", nothing_to_read: "The official page could not be read.", timeout: "The model took too long.", refused: "The model refused.",
  invalid_output: "The model's answer could not be used.", error: "The model could not be reached.", not_logged: "The run could not be recorded, so nothing was stored.", not_saved: "The draft could not be stored.",
};
/** POST /admin/notices/{ref}/ai-draft: an AI draft of a collected item, for the reviewer to check. Publishes nothing. */
export async function adminAiDraft(c: Ctx): Promise<Result> {
  const row = await loadReviewer(c);
  if (row.status !== "collected") throw new ApiError("invalid_transition", "Only a collected notice gets an AI draft.");
  const service = serviceClient();
  if (!service) throw new ApiError("unavailable", "AI drafts are not set up on this server.", { _: "not_configured" });
  const out = await draftAndSave(service, row, { actorId: c.actor?.id ?? null, requestId: c.rid });
  if (!out.ok) throw new ApiError("unavailable", DRAFT_REFUSAL[out.reason], { _: out.reason });
  return { data: { ref: out.ref, fields: out.fields, flags: out.flags, used_model: out.used_model, original_text: out.original_text, quotes: out.quotes, action_needed: out.action_needed }, headers: NO_STORE };
}

// ---- files --------------------------------------------------------------------------------------------------------------------------------------------------

const LinkFile = z.strictObject({ url: HTTPS, title: z.string().trim().max(FIELD_MAX.fileTitle).optional() });

/**
 * What an uploaded file must pass before it is stored: a PDF starts with `%PDF-` (a web page renamed .pdf is refused); an image is decoded and re-encoded
 * (type decided by content, metadata removed) through `prepareImage`; anything else is refused. The malware scan fails closed: with a scanner set, anything but
 * a clean answer rejects the file, and an unreachable scanner answers 503. With no scanner the file is stored marked `not_scanned`.
 */
export async function checkUpload(raw: Uint8Array): Promise<{ bytes: Uint8Array; mime: "application/pdf" | "image/jpeg"; ext: "pdf" | "jpg"; scan: "clean" | "not_scanned" }> {
  if (raw.length < 5 || raw.length > MAX_FILE_BYTES) throw new ApiError("validation_failed", "A file must be 10 MB or smaller.", { file: "size" });
  let bytes: Uint8Array, mime: "application/pdf" | "image/jpeg", ext: "pdf" | "jpg";
  if (isPdfBytes(raw)) { bytes = raw; mime = "application/pdf"; ext = "pdf"; }
  else {
    try { bytes = (await prepareImage(raw)).bytes; } catch (e) {
      if (e instanceof ApiError && e.fieldErrors.file === "type") throw new ApiError("validation_failed", "Only PDF, JPEG or PNG files are accepted.", { file: "type" });
      throw e;
    }
    mime = "image/jpeg"; ext = "jpg";
  }
  if (bytes.length > MAX_FILE_BYTES) throw new ApiError("validation_failed", "A file must be 10 MB or smaller.", { file: "size" });
  return { bytes, mime, ext, scan: await scanForMalware(bytes) };
}

async function addFile(c: Ctx, row: NoticeRow): Promise<Result> {
  const type = c.req.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("multipart/form-data")) {
    const json = await c.req.json().catch(() => { throw new ApiError("invalid_json", "Body must be valid JSON."); });
    const b = parse(LinkFile, json);
    return { status: 201, data: await rpc(c.sb, "notice_file_add", { p_ref: row.ref, p_kind: "link", p_url: b.url, p_title: b.title ?? null }), headers: NO_STORE };
  }
  const svc = serviceClient();
  if (!svc) throw new ApiError("unavailable", "File storage is not configured on this server.");
  const form = await c.req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new ApiError("validation_failed", "Send the file as the multipart field 'file'.", { file: "required" });
  const title = form?.get("title");
  const t = typeof title === "string" && title.trim() ? title.trim().slice(0, FIELD_MAX.fileTitle) : null;
  const up = await checkUpload(new Uint8Array(await file.arrayBuffer()));
  const path = `${row.id}/${randomUUID()}.${up.ext}`;
  const put = await svc.storage.from(NOTICE_BUCKET).upload(path, up.bytes, { contentType: up.mime, upsert: false });
  if (put.error) throw new ApiError("internal_error", "The file could not be stored.");
  try {
    const out = await rpc<{ id: string; kind: string }>(c.sb, "notice_file_add", {
      p_ref: row.ref, p_kind: "upload", p_storage_path: path, p_mime: up.mime, p_bytes: up.bytes.length, p_sha256: createHash("sha256").update(up.bytes).digest("hex"), p_title: t, p_scan: up.scan,
    });
    return { status: 201, data: { ...out, mime_type: up.mime, bytes: up.bytes.length, scan_status: up.scan }, headers: NO_STORE };
  } catch (e) {
    await svc.storage.from(NOTICE_BUCKET).remove([path]);
    throw e;
  }
}
async function removeFile(c: Ctx, row: NoticeRow): Promise<Result> {
  const out = await rpc<{ id: string; delete_path: string | null }>(c.sb, "notice_file_remove", { p_ref: row.ref, p_file: idOf(c, "id") });
  if (out.delete_path) await serviceClient()?.storage.from(NOTICE_BUCKET).remove([out.delete_path]);
  return { data: { id: out.id, removed: true }, headers: NO_STORE };
}
/** POST /office/gov/notices/{ref}/files: a multipart `file` (PDF, JPEG or PNG, 10 MB at most) or JSON {url, title?} for an official link. Drafts only. */
export async function officeAddFile(c: Ctx): Promise<Result> { return addFile(c, await loadOffice(c, "draft")); }
/** DELETE /office/gov/notices/{ref}/files/{id} */
export async function officeRemoveFile(c: Ctx): Promise<Result> { return removeFile(c, await loadOffice(c, "draft")); }
/** POST /admin/notices/{ref}/files: the same for a collected item or a notice typed from a link. */
export async function adminAddFile(c: Ctx): Promise<Result> { return addFile(c, await loadReviewer(c)); }
/** DELETE /admin/notices/{ref}/files/{id} */
export async function adminRemoveFile(c: Ctx): Promise<Result> { return removeFile(c, await loadReviewer(c)); }

// ---- official domains ---------------------------------------------------------------------------------------------------------------------------------------

/** GET /admin/notice-domains: the allowlist (administrators and moderators). */
export async function adminListDomains(c: Ctx): Promise<Result> {
  needReviewer(c);
  const { data, error } = await c.sb.from("gov_source_domains").select("id,suffix,reason,is_default,active,updated_at").order("suffix");
  if (error) throw fromDbError(error);
  return { data: data ?? [], headers: NO_STORE };
}
const DomainBody = z.strictObject({ suffix: z.string().trim().toLowerCase().max(100).regex(SUFFIX_RE, "invalid"), reason: z.string().trim().min(10).max(300), active: z.boolean().default(true) });
/** POST /admin/notice-domains {suffix, reason, active?}: add an exception (a reason is always recorded) or switch one off. The default suffix cannot be switched off. */
export async function adminSetDomain(c: Ctx): Promise<Result> {
  needAdmin(c);
  const b = parse(DomainBody, c.body);
  return { data: await rpc(c.sb, "notice_domain_set", { p_suffix: b.suffix, p_reason: b.reason, p_active: b.active }), headers: NO_STORE };
}
