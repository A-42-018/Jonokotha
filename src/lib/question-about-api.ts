import { api } from "@/lib/api-client";

export type AboutKind = "project" | "budget_entry" | "event";
export interface About { kind: AboutKind; ref: string }
export interface QuestionAbout { question_ref: string; title: string; status: string; created_at: string; last_office_reply: string | null; last_office_reply_at: string | null; is_sample?: boolean }

export const fetchQuestionsAbout = (a: About) => api<QuestionAbout[]>(`/question-about?${new URLSearchParams({ kind: a.kind, ref: a.ref })}`).then((r) => (Array.isArray(r.data) ? r.data : []));

/** `/ask?about=project:PR-2026-1001&label=...`. The label is only text shown on the form; the server checks the kind and the item. */
export function aboutHref(a: About, label?: string): string {
  const q = new URLSearchParams({ about: `${a.kind}:${a.ref}` });
  if (label) q.set("label", label.slice(0, 80));
  return `/ask?${q}`;
}
export function parseAbout(v: string | string[] | undefined): About | null {
  const s = Array.isArray(v) ? v[0] : v;
  const m = /^(project|budget_entry|event):([A-Za-z0-9-]{3,60})$/.exec(s ?? "");
  return m ? { kind: m[1] as AboutKind, ref: m[2] } : null;
}
