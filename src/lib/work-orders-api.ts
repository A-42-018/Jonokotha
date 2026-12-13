import { api, ApiError } from "@/lib/api-client";
import { compressImage } from "@/lib/image";
import type { Dict } from "@/lib/i18n";

/** Browser side of the engineer office work orders (docs/api-v1.md). */
export type WorkStage = "sent" | "accepted" | "inspected" | "scheduled" | "in_progress" | "done" | "returned" | "verified" | "declined" | "cancelled";
export const OPEN_STAGES: readonly WorkStage[] = ["sent", "accepted", "inspected", "scheduled", "in_progress", "done", "returned"];

export interface WorkOrder {
  referral_id: string; stage: WorkStage; instructions: string | null; due_date: string | null; scheduled_date: string | null; completion_note: string | null;
  completed_at: string | null; verified_at: string | null; return_reason: string | null; updated_at: string;
  issue_agency_referrals: { agency_name: string; forwarded_at: string; visibility: string } | null;
}
export interface WorkOffice { id: string; name_bn: string; name_en: string; categories: string[] }
export interface OfficeWork { orders: WorkOrder[]; offices: WorkOffice[]; category: string }
export interface WaitingOrder { referral_id: string; stage: WorkStage; due_date: string | null; completed_at: string | null; issues: { ref: string; title: string } | null; issue_agency_referrals: { agency_name: string } | null }
export interface EngineerOrder {
  referral_id: string; ref: string; title: string; category: string; description: string; area: string | null; agency_name: string; stage: WorkStage;
  instructions: string | null; due_date: string | null; scheduled_date: string | null; sent_at: string; completed_at: string | null; return_reason: string | null;
  completion_note: string | null; lat: number | null; lng: number | null; exact: boolean;
}
export interface ProgressStep { agency_name: string; stage: WorkStage; note: string | null; created_at: string; scheduled_date: string | null; due_date: string | null; current_stage: WorkStage }
export const fetchWorkProgress = (ref: string) => api<ProgressStep[]>(`/issues/${encodeURIComponent(ref)}/progress`).then((r) => r.data);
export interface WorkPhoto { id: string; phase: "report" | "progress" | "completion"; caption: string | null; width: number | null; height: number | null; url: string | null }

const enc = encodeURIComponent;
export const fetchOfficeWork = (ref: string) => api<OfficeWork>(`/office/issues/${enc(ref)}/work-order`).then((r) => r.data);
export const sendWorkOrder = (ref: string, body: { agency_id: string; instructions?: string; due_date?: string; public: boolean; share_photos: boolean }) => api<unknown>(`/office/issues/${enc(ref)}/work-order`, { body });
export const verifyWork = (id: string, note: string, photo_ids: string[]) => api<unknown>(`/office/work-orders/${enc(id)}/verify`, { body: { note: note.trim(), photo_ids } });
export const returnWork = (id: string, reason: string) => api<unknown>(`/office/work-orders/${enc(id)}/return`, { body: { reason: reason.trim() } });
export const fetchWaitingWork = () => api<WaitingOrder[]>("/office/work-orders?stage=done").then((r) => r.data);

export const fetchEngineerOrders = () => api<EngineerOrder[]>("/engineer/work-orders").then((r) => r.data);
const eng = (id: string, tail: string) => `/engineer/work-orders/${enc(id)}/${tail}`;
export const setWorkStage = (id: string, body: { stage: "accepted" | "inspected" | "scheduled" | "in_progress"; note?: string; scheduled_date?: string }) => api<unknown>(eng(id, "stage"), { body });
export const declineWork = (id: string, reason: string) => api<unknown>(eng(id, "decline"), { body: { reason: reason.trim() } });
export const submitWork = (id: string, note: string) => api<unknown>(eng(id, "submit"), { body: { note: note.trim() } });
export const fetchWorkPhotos = (id: string) => api<WorkPhoto[]>(eng(id, "photos")).then((r) => r.data);
export async function addWorkPhoto(id: string, file: File, phase: "progress" | "completion") {
  // Shrunk on the phone first (weak signal in the field); if the browser cannot, the original goes and the server shrinks it.
  const blob = await compressImage(file).catch(() => file as Blob);
  const form = new FormData();
  form.append("file", blob, "photo.jpg");
  form.append("phase", phase);
  return api<unknown>(eng(id, "photos"), { form });
}
export const removeWorkPhoto = (id: string, photo: string) => api<unknown>(eng(id, `photos/${enc(photo)}`), { method: "DELETE" });

/** Late: past the finish-by date while the office still waits for the work. `today` is YYYY-MM-DD in Bangladesh. */
export const isOverdue = (o: { due_date: string | null; stage: WorkStage }, today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date())) =>
  !!o.due_date && o.due_date < today && !["done", "verified", "declined", "cancelled"].includes(o.stage);

export const stageLabel = (t: Dict, stage: string) => (t as unknown as Record<string, string>)[`wkStage_${stage}`] ?? stage;
/** The refusal in plain words, from the rule name the server sends (`field_errors._`). */
export function workError(t: Dict, e: unknown): string {
  const rule = e instanceof ApiError ? e.fieldErrors._ : undefined;
  return (rule && (t as unknown as Record<string, string>)[`wkErr_${rule}`]) || t.wkFailed;
}
