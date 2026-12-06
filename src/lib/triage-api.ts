import { api } from "@/lib/api-client";
import type { ShadowDifference, ShadowSummary } from "@/lib/ai/triage-service";
import type { Triage } from "@/lib/ai/triage";

// Types only: the rules and the server code never reach the browser bundle through this file.
export const fetchTriage = (ref: string) => api<Triage>(`/office/issues/${encodeURIComponent(ref)}/triage`).then((r) => r.data);
export const fetchShadow = () => api<{ summary: ShadowSummary; differences: ShadowDifference[]; rules_now: string }>("/shadow/triage").then((r) => r.data);
export const runShadow = (limit = 25) => api<{ checked: number; withheld: number; rules: string }>("/shadow/triage", { method: "POST", body: { limit } }).then((r) => r.data);
export type { ShadowDifference, ShadowSummary, Triage };
