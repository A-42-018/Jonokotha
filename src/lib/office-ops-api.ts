import { api } from "@/lib/api-client";
import type { AgainData, BatchAction, BatchOutcome, CoverageGap, IssueStep, NudgeData, QueueMapData } from "@/lib/office-ops";

const enc = encodeURIComponent;

export const fetchQueueMap = () => api<QueueMapData>("/office/queue-map").then((r) => r.data);
export const fetchCoverageGap = (constituency: string, days: number) => api<CoverageGap>(`/office/coverage-gap?${new URLSearchParams({ constituency, days: String(days) })}`).then((r) => r.data);
export const fetchQueueFlags = (constituency: string) => api<{ again: AgainData; nudge: NudgeData }>(`/office/queue-flags?${new URLSearchParams({ constituency })}`).then((r) => r.data);

/** One confirmed batch. The caller has already shown the count and got a yes; the server refuses a body without `confirm: true`. */
export const runBatchAction = (action: BatchAction, refs: string[]) => api<BatchOutcome>("/office/batch", { body: { action, refs, confirm: true } }).then((r) => r.data);

export const fetchSteps = (ref: string) => api<IssueStep[]>(`/office/issues/${enc(ref)}/steps`).then((r) => r.data);
export const addStepTo = (ref: string, title: string, agencyName?: string) => api<unknown>(`/office/issues/${enc(ref)}/steps`, { body: { title: title.trim(), ...(agencyName?.trim() ? { agency_name: agencyName.trim() } : {}) } });
export const setStepDone = (ref: string, id: string, done: boolean) => api<unknown>(`/office/issues/${enc(ref)}/steps/${enc(id)}`, { body: { done } });
export const removeStepFrom = (ref: string, id: string) => api<unknown>(`/office/issues/${enc(ref)}/steps/${enc(id)}`, { method: "DELETE" });
export const fetchPhotoMatches = (ref: string) => api<{ refs: string[] }>(`/office/issues/${enc(ref)}/photo-matches`).then((r) => r.data.refs);
