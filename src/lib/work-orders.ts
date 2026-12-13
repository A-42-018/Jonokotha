import { randomUUID } from "node:crypto";
import { z } from "zod";
import { ApiError, fromDbError, parse, rpc, type Ctx, type Result } from "./api";
import { checkRef } from "./ideas-questions";
import { BUCKET, MAX_UPLOAD_BYTES, PHOTO_URL_SECONDS, prepareImage, scanForMalware } from "./media";
import { redactPii } from "./pii";
import { serviceClient } from "./supabase/service";

/**
 * Engineer office work orders (migration 0320). The database decides: every write is one audited function, which checks who
 * may do it and which stage comes next. This file validates input, stores photos and signs their links.
 */
export const FEATURE = "work_orders";

const uuid = (v: string | undefined) => {
  const r = z.uuid().safeParse(v);
  if (!r.success) throw new ApiError("not_found", "Not found.");
  return r.data;
};
const clean = (s: string | undefined) => (s ? redactPii(s).text : null);

// MP office -------------------------------------------------------------------------------------------------------------------
const ORDER_COLS = "referral_id,stage,instructions,due_date,scheduled_date,completion_note,completed_at,verified_at,return_reason,updated_at";

/**
 * What the office's case page needs: this report's orders, newest first, and the engineer offices that have an account in its
 * area. Row level security limits this to the office that can see the report.
 */
export async function officeOrders(c: Ctx): Promise<Result> {
  const { data: issue } = await c.sb.from("issues").select("id,category,constituencies(key)").eq("ref", checkRef(c.params.ref)).maybeSingle();
  if (!issue) throw new ApiError("not_found", "Issue not found.");
  const { data, error } = await c.sb.from("work_orders").select(`${ORDER_COLS},issue_agency_referrals(agency_name,forwarded_at,visibility)`).eq("issue_id", issue.id).order("updated_at", { ascending: false });
  if (error) throw fromDbError(error);
  const area = (issue.constituencies as unknown as { key: string } | null)?.key;
  return { data: { orders: data ?? [], offices: area ? await rpc(c.sb, "work_offices", { p_constituency: area }) : [], category: issue.category as string } };
}

/** Orders waiting for the office's check (or any one stage), across the caller's areas. */
export async function officeQueue(c: Ctx): Promise<Result> {
  const q = parse(z.object({ stage: z.enum(["sent", "accepted", "inspected", "scheduled", "in_progress", "done", "returned", "declined"]).default("done") }), Object.fromEntries(c.url.searchParams));
  const { data, error } = await c.sb.from("work_orders")
    .select("referral_id,stage,due_date,completed_at,updated_at,issues!work_orders_issue_id_fkey(ref,title),issue_agency_referrals(agency_name)")
    .eq("stage", q.stage).order("updated_at").limit(50);
  if (error) throw fromDbError(error);
  return { data: data ?? [], page: { next_cursor: null, limit: 50 } };
}

const Send = z.strictObject({
  agency_id: z.uuid(), instructions: z.string().trim().max(1000).optional(), due_date: z.iso.date().optional(),
  public: z.boolean().default(true), share_photos: z.boolean().default(true),
});
export async function sendWork(c: Ctx): Promise<Result> {
  const b = parse(Send, c.body);
  const { data: issue } = await c.sb.from("issues").select("id").eq("ref", checkRef(c.params.ref)).maybeSingle();
  if (!issue) throw new ApiError("not_found", "Issue not found.");
  return {
    status: 201,
    data: await rpc(c.sb, "work_send", { p_issue: issue.id, p_agency: b.agency_id, p_instructions: b.instructions ?? null, p_due: b.due_date ?? null, p_public: b.public, p_share_photos: b.share_photos, p_request_id: c.rid }),
  };
}

const Verify = z.strictObject({ note: z.string().trim().min(5, "at least 5 characters").max(1000), photo_ids: z.array(z.uuid()).min(1, "choose a photo").max(8) });
const Reason = z.strictObject({ reason: z.string().trim().min(5, "at least 5 characters").max(500) });
export async function checkWork(c: Ctx): Promise<Result> {
  const referral = uuid(c.params.id);
  switch (c.params.action) {
    case "verify": { const b = parse(Verify, c.body); return { data: await rpc(c.sb, "work_verify", { p_referral: referral, p_note: redactPii(b.note).text, p_photos: b.photo_ids, p_request_id: c.rid }) }; }
    case "return": { const b = parse(Reason, c.body); return { data: await rpc(c.sb, "work_return", { p_referral: referral, p_reason: b.reason }) }; }
    default: throw new ApiError("not_found", "Unknown action.");
  }
}

// Engineer --------------------------------------------------------------------------------------------------------------------
export async function engineerOrders(c: Ctx): Promise<Result> {
  return { data: await rpc(c.sb, "work_mine", {}), page: { next_cursor: null, limit: 200 } };
}

interface PhotoRow { id: string; path: string; phase: "report" | "progress" | "completion"; caption: string | null; width: number | null; height: number | null }
/** work_photos() says which files this engineer may see; only those are signed. */
export async function engineerPhotos(c: Ctx): Promise<Result> {
  const rows = await rpc<PhotoRow[]>(c.sb, "work_photos", { p_referral: uuid(c.params.id) });
  const svc = serviceClient();
  if (!svc || !rows.length) return { data: [] };
  const { data: signed } = await svc.storage.from(BUCKET).createSignedUrls(rows.map((r) => r.path), PHOTO_URL_SECONDS);
  const url = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  return { data: rows.map(({ path, ...r }) => ({ ...r, url: url.get(path) ?? null })) };
}

const Stage = z.strictObject({ stage: z.enum(["accepted", "inspected", "scheduled", "in_progress"]), note: z.string().trim().max(1000).optional(), scheduled_date: z.iso.date().optional() });
const Submit = z.strictObject({ note: z.string().trim().min(5, "at least 5 characters").max(1000) });
export async function engineerAction(c: Ctx): Promise<Result> {
  const referral = uuid(c.params.id);
  switch (c.params.action) {
    case "stage": { const b = parse(Stage, c.body); return { data: await rpc(c.sb, "work_set_stage", { p_referral: referral, p_stage: b.stage, p_note: clean(b.note), p_scheduled: b.scheduled_date ?? null }) }; }
    case "decline": { const b = parse(Reason, c.body); return { data: await rpc(c.sb, "work_decline", { p_referral: referral, p_reason: b.reason }) }; }
    case "submit": { const b = parse(Submit, c.body); return { data: await rpc(c.sb, "work_submit", { p_referral: referral, p_note: redactPii(b.note).text }) }; }
    default: throw new ApiError("not_found", "Unknown action.");
  }
}

/** Multipart: file, phase (progress | completion), caption?. Re-encoded like a citizen's photo, so no location data is kept. */
export async function engineerAddPhoto(c: Ctx): Promise<Result> {
  const referral = uuid(c.params.id);
  const form = await c.req.formData().catch(() => null);
  const file = form?.get("file");
  const phase = parse(z.enum(["progress", "completion"]), form?.get("phase") ?? "completion");
  const caption = String(form?.get("caption") ?? "").trim().slice(0, 200);
  if (!(file instanceof File)) throw new ApiError("validation_failed", "Send the photo as the multipart field 'file'.", { file: "required" });
  if (file.size < 100 || file.size > MAX_UPLOAD_BYTES) throw new ApiError("validation_failed", "A photo must be between 100 bytes and 8 MB.", { file: "size" });

  // The caller's own order list proves the order is theirs before anything is stored.
  const mine = await rpc<{ referral_id: string; ref: string }[]>(c.sb, "work_mine", {});
  const order = mine.find((o) => o.referral_id === referral);
  if (!order) throw new ApiError("not_found", "Not found.");
  const svc = serviceClient();
  if (!svc) throw new ApiError("unavailable", "Photo storage is not configured on this server.");
  const { data: issue } = await svc.from("issues").select("id").eq("ref", order.ref).single();
  if (!issue) throw new ApiError("not_found", "Not found.");

  const img = await prepareImage(new Uint8Array(await file.arrayBuffer()));
  const scan = await scanForMalware(img.bytes);
  const path = `${issue.id}/${randomUUID()}.jpg`;
  const up = await svc.storage.from(BUCKET).upload(path, img.bytes, { contentType: "image/jpeg", upsert: false });
  if (up.error) throw new ApiError("internal_error", "The photo could not be stored.");
  const { data, error } = await c.sb.rpc("work_photo_add", {
    p_referral: referral, p_path: path, p_phase: phase, p_caption: clean(caption), p_bytes: img.bytes.length,
    p_width: img.width, p_height: img.height, p_hash: img.hash, p_scan: scan,
  });
  if (error) {
    await svc.storage.from(BUCKET).remove([path]);
    throw fromDbError(error);
  }
  return { status: 201, data: { id: data as string, phase, width: img.width, height: img.height } };
}

export async function engineerRemovePhoto(c: Ctx): Promise<Result> {
  const path = await rpc<string>(c.sb, "work_photo_remove", { p_media: uuid(c.params.photo) });
  await serviceClient()?.storage.from(BUCKET).remove([path]);
  return { data: { removed: true } };
}

// Citizen ---------------------------------------------------------------------------------------------------------------------
export interface ProgressStep {
  agency_name: string; stage: string; note: string | null; created_at: string; scheduled_date: string | null; due_date: string | null; current_stage: string;
}
/** The dated work history of one report: public reports for anyone, a private one for its reporter. Never names a person. */
export async function workProgress(c: Ctx): Promise<Result> {
  const { data, error } = await c.sb.from("public_work_progress").select("agency_name,stage,note,created_at,scheduled_date,due_date,current_stage")
    .eq("case_ref", checkRef(c.params.ref)).order("created_at");
  if (error) throw fromDbError(error);
  return { data: (data ?? []) as ProgressStep[] };
}
