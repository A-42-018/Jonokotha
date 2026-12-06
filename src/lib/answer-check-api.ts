import { api } from "@/lib/api-client";

export type AnswerValue = "yes" | "no" | "not_yet";
export interface AnswerSummary { shown: boolean; replies: number | null; yes_count: number | null; no_count: number | null; not_yet_count: number | null; first_at: string | null; last_at: string | null; label: "reported_by_citizens"; is_sample?: boolean }

export const fetchMyAnswer = (ref: string) => api<{ answer: AnswerValue | null }>(`/questions/${encodeURIComponent(ref)}/answer-check`).then((r) => r.data.answer);
export const sendAnswer = (ref: string, answer: AnswerValue) => api<unknown>(`/questions/${encodeURIComponent(ref)}/answer-check`, { body: { answer } });
export const fetchAnswerSummary = (constituency: string) => api<AnswerSummary>(`/answer-check?${new URLSearchParams({ constituency })}`).then((r) => r.data);

/** The summary is shown only when the server says so AND every number is there: a hidden group is never shown as zero. */
export const summaryVisible = (s: AnswerSummary): boolean =>
  s.shown && [s.replies, s.yes_count, s.no_count, s.not_yet_count].every((n) => typeof n === "number") && !!s.first_at && !!s.last_at;
