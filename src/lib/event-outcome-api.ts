import { api } from "@/lib/api-client";

/** Office side of "what was decided at a meeting" (migration 0314). */
export interface Outcome { decided: string; follow_up: string | null; status: "draft" | "published"; published_at: string | null; updated_at: string }
const enc = encodeURIComponent;
export const fetchOutcome = (event: string) => api<{ available: boolean; outcome: Outcome | null }>(`/office/area-events/${enc(event)}/outcome`).then((r) => r.data);
export const saveOutcome = (event: string, body: { decided: string; follow_up?: string; publish: boolean }) =>
  api<{ status: "draft" | "published"; approval_required: boolean }>(`/office/area-events/${enc(event)}/outcome`, { body }).then((r) => r.data);
export const withdrawOutcome = (event: string) => api<unknown>(`/office/area-events/${enc(event)}/outcome`, { body: { withdraw: true } }).then((r) => r.data);
/** A meeting can record an outcome only once it has started. */
export const meetingStarted = (startsAt: string, now = Date.now()) => Date.parse(startsAt) <= now;
