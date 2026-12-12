/**
 * Demo mode of "sort the problems with AI": NO model runs and nothing is sent. The sample levels come from the fixed rules applied to the
 * cases on screen, and every result is marked as a sample so it cannot be mistaken for a model's answer.
 */
import type { AiPriority, AiSortResult } from "../ai-sort";
import { triage } from "../ai/triage";
import type { CaseRecord } from "../types";

const REASON = {
  bn: "নমুনা: নিয়মের হিসাব থেকে বানানো, কোনো এআই চলেনি। আসল ব্যবহারে এখানে এক বাক্যে কারণ থাকবে।",
  en: "Sample: made from the fixed rules, no AI ran. In real use one sentence of reasons appears here.",
};

export async function sampleAiSort(cases: readonly CaseRecord[], redo?: string[]): Promise<AiSortResult> {
  await new Promise((done) => setTimeout(done, 400));
  const open = cases.filter((c) => c.status !== "resolved" && (!redo || redo.includes(c.ref)));
  const picked = [...open].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 40);
  const at = new Date().toISOString();
  const items: Record<string, AiPriority> = {};
  for (const c of picked) {
    const t = triage({ title: c.title, description: c.description, category: c.category, area: c.area ?? null, hasLocation: false, photos: 0, affectedCount: 0, durationText: null, affectedWho: null });
    const words = t.parts.filter((p) => p.id === "danger" && p.hit && p.level !== "emergency").map((p) => p.hit as string);
    items[c.ref] = {
      level: t.level ?? "normal", reason: REASON[/[ঀ-৿]/.test(c.title) ? "bn" : "en"], facts: { danger_words: words, people_at_risk: "", affected: "", evidence: "" },
      emergency: t.emergency !== null, decision: "pending", finalLevel: null, sortedAt: at, decidedAt: null, stale: false, sample: true,
    };
  }
  return { sorted: picked.length, left: open.length - picked.length, items, lastRun: { at, saved: picked.length, model: null } };
}
