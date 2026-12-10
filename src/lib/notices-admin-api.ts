import { api } from "@/lib/api-client";

/** Browser client of the collector screens (NT-C1): sources under /api/v1/admin/ingestion and the review queue under /api/v1/admin/notices. */
const q = encodeURIComponent;

export interface Source {
  key: string; name: string; kind: string; url: string; license: string; license_ok: boolean; license_checked_at: string | null; enabled: boolean; last_run_at: string | null;
  parser?: string | null; issuer?: string | null; refresh_hours: number;
}
export interface SourceInput { key: string; name: string; kind: string; url: string; license: string; parser: string; issuer?: string; refresh_hours?: number; fetch_detail?: boolean }
export interface PreviewItem { url: string; title: string; memo_no: string | null; issued_on: string | null; closes_at: string | null; kind: string | null }
export interface Preview { outcome: string; total: number; items: PreviewItem[] }
export interface RunResult { status: string; staged?: number; merged?: number; deferred?: number; error?: string }

export interface QueueNotice {
  ref: string; kind: string; origin: string; status: string; title_bn: string | null; title_en: string | null; summary_bn: string | null; summary_en: string | null; memo_no: string | null;
  issued_on: string | null; closes_at: string | null; source_url: string | null; issuer_body_id: string | null; scope_level: string; created_at: string;
  ai_flags?: { code: string; field?: string; value?: string }[];
}
export interface AiDraft { ref: string; used_model: boolean; original_text: string; quotes: string[]; action_needed: string }
export interface QueueDetail {
  notice: QueueNotice;
  files: { id: string; url: string | null; title: string | null; mime_type: string | null }[];
  possible_duplicates: { ref: string; status: string; reason: "same_page" | "same_page_other_source" | "same_memo" | "same_title" }[];
}
export interface ReviewInput { decision: "approve" | "reject" | "duplicate"; note?: string; duplicate_of?: string; changes?: Record<string, unknown>; constituencies?: string[] }

export const fetchSources = () => api<Source[]>("/admin/ingestion/sources").then((r) => r.data);
export const registerSource = (s: SourceInput) => api<unknown>("/admin/ingestion/sources", { body: s });
export const confirmLicence = (key: string, ok: boolean) => api<unknown>(`/admin/ingestion/sources/${q(key)}/licence`, { body: { license_ok: ok, enable: ok } });
export const toggleSource = (key: string, enabled: boolean) => api<unknown>(`/admin/ingestion/sources/${q(key)}/toggle`, { body: { enabled } });
export const previewSource = (key: string) => api<Preview>(`/admin/ingestion/sources/${q(key)}/preview`, { body: {} }).then((r) => r.data);
export const fetchSourceNow = (key: string) => api<RunResult>(`/admin/ingestion/sources/${q(key)}/run`, { body: {} }).then((r) => r.data);

export const fetchQueue = (after?: string) => api<QueueNotice[]>(`/admin/notices?status=collected&limit=20${after ? `&after=${q(after)}` : ""}`);
export const fetchQueueDetail = (ref: string) => api<QueueDetail>(`/admin/notices/${q(ref)}`).then((r) => r.data);
export const makeAiDraft = (ref: string) => api<AiDraft>(`/admin/notices/${q(ref)}/ai-draft`, { body: {} }).then((r) => r.data);
export const reviewNotice = (ref: string, body: ReviewInput) => api<{ ref: string; status: string }>(`/admin/notices/${q(ref)}/review`, { body }).then((r) => r.data);
