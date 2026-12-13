import type { DataStatus } from "@/lib/capability";

/**
 * WP 12 (U1): the guided three-minute tour and the replay of one full case.
 * Plain data and small pure helpers so the tour can be tested. Texts live in src/lib/strings/demoKit.ts (keys below).
 * Every step says what it really is: `demo` (simulated in code, nothing stored), `live` (a real page of the build) or `sample`.
 */
export const TOUR_TARGET_SECONDS = 180;

export interface TourStep {
  n: number;
  /** String key prefix in demoKit.ts: `${key}Title`, `${key}Body`. */
  key: "dkTs1" | "dkTs2" | "dkTs3" | "dkTs4" | "dkTs5" | "dkTs6";
  href: string;
  seconds: number;
  status: DataStatus;
  /** True when the page needs a signed-in staff account (demo sign-in exists only on the demo deployment). */
  needsSignIn?: boolean;
}

export const DEMO_CASE_REF = "JKD-2026-0103";

export const TOUR_STEPS: readonly TourStep[] = [
  { n: 1, key: "dkTs1", href: "/settings", seconds: 15, status: "demo" },
  { n: 2, key: "dkTs2", href: "/report", seconds: 45, status: "demo" },
  { n: 3, key: "dkTs3", href: `/issue/${DEMO_CASE_REF}`, seconds: 30, status: "demo" },
  { n: 4, key: "dkTs4", href: "/office", seconds: 45, status: "demo", needsSignIn: true },
  { n: 5, key: "dkTs5", href: "/docs", seconds: 30, status: "live" },
  { n: 6, key: "dkTs6", href: "/metrics", seconds: 15, status: "live" },
];

export const tourSeconds = (steps: readonly TourStep[] = TOUR_STEPS) => steps.reduce((a, s) => a + s.seconds, 0);

/** "3:00" style clock for a number of seconds (Latin digits; callers convert with fmtNum for Bangla). */
export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

/** Start offset (seconds) of each step, so the page can show a running time. */
export function tourOffsets(steps: readonly TourStep[] = TOUR_STEPS): number[] {
  let t = 0;
  return steps.map((s) => { const at = t; t += s.seconds; return at; });
}

export type ReplayActor = "citizen" | "ai" | "office";
export interface ReplayStep { key: "dkRp1" | "dkRp2" | "dkRp3" | "dkRp4" | "dkRp5" | "dkRp6" | "dkRp7"; actor: ReplayActor; /** Is a person deciding at this step? */ human: boolean }

/** One scripted case from first words to the citizen seeing the update. The AI steps are never the last word: a person confirms. */
export const REPLAY_STEPS: readonly ReplayStep[] = [
  { key: "dkRp1", actor: "citizen", human: true },
  { key: "dkRp2", actor: "ai", human: false },
  { key: "dkRp3", actor: "citizen", human: true },
  { key: "dkRp4", actor: "office", human: true },
  { key: "dkRp5", actor: "ai", human: false },
  { key: "dkRp6", actor: "office", human: true },
  { key: "dkRp7", actor: "citizen", human: true },
];

/** Moves a replay position by `by` and keeps it inside the script. */
export const stepReplay = (i: number, by: number, len: number = REPLAY_STEPS.length) => Math.min(len - 1, Math.max(0, i + by));
