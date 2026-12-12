/** Browser calls of the AI priority sort. In demo mode nothing is sent anywhere: a sample is made from the rules and labelled as a sample. */
import type { AiChoice, AiPriority, AiSortResult } from "./ai-sort";
import type { Level } from "./ai/triage";
import { api } from "./api-client";
import { demoOnBrowser } from "./demo-mode";
import type { CaseRecord } from "./types";

export async function requestAiSort(constituency: string, cases: readonly CaseRecord[], redo?: string[]): Promise<AiSortResult> {
  if (demoOnBrowser()) return (await import("./demo/ai-sort")).sampleAiSort(cases, redo);
  return (await api<AiSortResult>("/office/ai-sort", { body: { constituency, ...(redo ? { redo } : {}) } })).data;
}

export async function decideAiPriority(ref: string, current: AiPriority, decision: AiChoice, level?: Level): Promise<AiPriority> {
  const next = (d: AiPriority["decision"], finalLevel: Level | null, decidedAt: string): AiPriority => ({ ...current, decision: d, finalLevel, decidedAt });
  const stored = ({ accept: "accepted", change: "changed", ignore: "ignored" } as const);
  const action = ({ accepted: "accept", changed: "change", ignored: "ignore" } as const)[decision];
  // Demo mode saves nothing: the choice is shown on this page view only.
  if (current.sample || demoOnBrowser()) return next(stored[action], action === "change" ? level ?? null : null, new Date().toISOString());
  const r = (await api<{ decision: AiChoice; final_level: Level | null; decided_at: string }>(`/office/ai-sort/${encodeURIComponent(ref)}/decision`, { body: { decision: action, ...(action === "change" ? { level } : {}) } })).data;
  return next(r.decision, r.final_level, r.decided_at);
}
