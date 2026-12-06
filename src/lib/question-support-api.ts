import { api, ApiError } from "@/lib/api-client";

export interface QuestionSupport { ref: string; support_count: number | null; has_supporters: boolean; mine: boolean }

export const fetchQuestionSupports = (constituency: string) =>
  api<QuestionSupport[]>(`/question-supports?${new URLSearchParams({ constituency })}`).then((r) => (Array.isArray(r.data) ? r.data : []));
export const setQuestionSupport = (ref: string, on: boolean) =>
  api<{ mine: boolean; support_count: number | null }>(`/questions/${encodeURIComponent(ref)}/support`, { method: on ? "POST" : "DELETE" }).then((r) => r.data);

/** Why a join failed, from the server's code. */
export function supportProblem(e: unknown): "auth" | "own" | "closed" | "limit" | "fail" {
  if (!(e instanceof ApiError)) return "fail";
  const d = e.fieldErrors._ ?? "";
  if (e.status === 401) return "auth";
  if (/own_question/.test(d)) return "own";
  if (/not_open/.test(d)) return "closed";
  if (e.status === 429 || /support_limit/.test(d)) return "limit";
  return "fail";
}
