import type { ReferralInfo } from "./referral";
import type { CaseRecord, Status } from "./types";

/** The four public steps, in order. */
export const STEP_ORDER: readonly Status[] = ["received", "acknowledged", "referred", "resolved"];

/** `skipped`: the report moved on without this step ever being recorded. `untracked`: this step happens elsewhere and this site cannot see it yet. */
export type StepState = "done" | "current" | "pending" | "skipped" | "untracked";

/**
 * The state of each public step (b-headline). A step is `done` only when the public timeline shows it (the first step always counts).
 * Once the office forwarded the report, what the responsible agency does next is not tracked here: without the agency's own registration,
 * the last step says "not tracked here yet" instead of pretending it is simply waiting.
 */
export function issueSteps(c: Pick<CaseRecord, "status" | "timeline">, referral?: ReferralInfo | null): StepState[] {
  const now = Math.max(0, STEP_ORDER.indexOf(c.status));
  const seen = new Set(c.timeline.map((e) => e.status));
  return STEP_ORDER.map((s, i) => {
    if (i === now) return s === "resolved" ? "done" : "current";
    if (i < now) return i === 0 || seen.has(s) ? "done" : "skipped";
    return s === "resolved" && c.status === "referred" && !referral?.registered ? "untracked" : "pending";
  });
}

/** The date the report reached its present step: the latest timeline entry with that status, else the latest entry, else the filing date. */
export function currentStepDate(c: Pick<CaseRecord, "status" | "timeline" | "createdAt">): string {
  const sorted = [...c.timeline].sort((a, b) => a.at.localeCompare(b.at));
  const own = [...sorted].reverse().find((e) => e.status === c.status);
  return own?.at ?? sorted[sorted.length - 1]?.at ?? c.createdAt;
}
