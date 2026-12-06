import { api } from "@/lib/api-client";
import type { OfficeTheme, PublicTheme } from "./service";

/** Browser-side calls for the themes feature (WP 11). Types only are imported from the server file, so no server code reaches the bundle. */
export type { OfficeTheme, PublicTheme };
export interface PublicThemes { themes: PublicTheme[]; label: "ai_assisted_staff_approved"; is_sample?: boolean }
export interface OfficeThemes { themes: OfficeTheme[]; items: number }
export interface GenerateResult { created: number; items: number; method?: "ai" | "baseline"; reason?: "too_few" | "no_themes"; fallback_reason?: string }

export const fetchPublicThemes = (constituency: string) => api<PublicThemes>(`/themes?${new URLSearchParams({ constituency })}`).then((r) => r.data);
export const fetchOfficeThemes = (constituency: string) => api<OfficeThemes>(`/office/themes?${new URLSearchParams({ constituency })}`).then((r) => r.data);
export const generateThemeDrafts = (constituency: string) => api<GenerateResult>("/office/themes/generate", { body: { constituency } }).then((r) => r.data);
export const decideThemeDraft = (ref: string, b: { decision: "approve" | "reject" | "withdraw"; note?: string; title?: string; summary?: string }) =>
  api<{ ref: string; status: string }>(`/office/themes/${encodeURIComponent(ref)}/decision`, { body: b }).then((r) => r.data);
