import { priorityRank, type AiSort } from "./ai-sort";
import type { Level } from "./ai/triage";
import { detectEmergency } from "./emergency";
import type { AgainData, NudgeData } from "./office-ops";

/**
 * WP 15 (a): what the office queue shows besides the case rows. Pure helpers and types, no network.
 * Every number comes from the database (migration 0111, `satisfaction_summary`, the WP 4 rules, the WP 9 flags). A part that could
 * not be read is `null` and the screen says so; it is never replaced by a guess. Reply-time targets are the office's own goals: they are
 * shown to staff only and never to citizens as a promise.
 */

export type TimerState = "on_track" | "due_soon" | "overdue" | "paused" | "met";
export interface QueueTimer {
  ref: string; priority: string | null; assigned: boolean;
  /** null = no reply-time target exists for this case. */
  state: TimerState | null;
  due_kind: "acknowledgement" | "update" | null;
  next_due_at: string | null;
  pause_kind: "waiting_citizen" | "waiting_agency" | null;
  ack_target_hours: number | null; update_target_hours: number | null;
}
export interface QueueTotals { open: number; unassigned: number; high_priority: number; overdue: number; with_target: number; without_target: number }
export interface QueueState { totals: QueueTotals; items: QueueTimer[]; is_sample?: boolean }
/** The public satisfaction summary: nothing but the fact when there are fewer than 5 ratings. */
export interface Satisfaction { ratings: number | null; suppressed: boolean; average: number | null; days: number }
/** One case as the rules suggest it (WP 4). `level` is null when the rules withhold it for too little detail. */
export interface Suggested { level: Level | null; serious: number; sure: number; withheld: boolean }

export interface QueueSignals {
  state: QueueState | null;
  satisfaction: Satisfaction | null;
  suggested: Record<string, Suggested>;
  again: AgainData | null;
  nudge: NudgeData | null;
  /** Stored AI suggestions. Absent when the AI sort is switched off; null when they could not be read. */
  ai?: AiSort | null;
}
export const NO_SIGNALS: QueueSignals = { state: null, satisfaction: null, suggested: {}, again: null, nudge: null };

const LEVEL_RANK: Record<Level, number> = { low: 0, normal: 1, high: 2, urgent: 3 };
/** Higher = look at it first. A withheld level ranks below "low": it says nothing, so it neither jumps the queue nor hides a case. */
export const suggestedRank = (s: Suggested | undefined) => (s && s.level ? LEVEL_RANK[s.level] : -1);

export const TIMER_RANK: Record<TimerState, number> = { overdue: 0, due_soon: 1, on_track: 2, paused: 3, met: 4 };
/** Rank for "most urgent timer first": a case with no target comes last, because nothing is known about it. */
export const timerRank = (t: QueueTimer | undefined) => (t?.state ? TIMER_RANK[t.state] : 5);

/** "ai" is offered only once there is an AI suggestion to sort by (see CaseTable). */
export type SortMode = "newest" | "serious" | "due" | "ai";
export const SORT_MODES: readonly SortMode[] = ["newest", "serious", "due"];

interface Sortable { ref: string; createdAt: string; title?: string; description?: string }
/**
 * Stable sort of the visible rows. "serious" uses the rule-based suggestion (its parts are on the case page); ties keep newest first.
 * "due" puts overdue first, then due soon, then the rest by next due time. "ai" puts emergencies found by the fixed rules first, then the office's
 * choice or the AI suggestion, and falls back to the rules' level for a case without one. None of them changes anything stored.
 */
export function sortRows<T extends Sortable>(rows: readonly T[], mode: SortMode, sig: QueueSignals): T[] {
  const byNew = (a: T, b: T) => b.createdAt.localeCompare(a.createdAt) || a.ref.localeCompare(b.ref);
  const timer = new Map((sig.state?.items ?? []).map((t) => [t.ref, t]));
  const copy = [...rows];
  if (mode === "serious") return copy.sort((a, b) => suggestedRank(sig.suggested[b.ref]) - suggestedRank(sig.suggested[a.ref]) || (sig.suggested[b.ref]?.serious ?? -1) - (sig.suggested[a.ref]?.serious ?? -1) || byNew(a, b));
  if (mode === "due") return copy.sort((a, b) => {
    const ta = timer.get(a.ref), tb = timer.get(b.ref);
    return timerRank(ta) - timerRank(tb) || (ta?.next_due_at ?? "9").localeCompare(tb?.next_due_at ?? "9") || byNew(a, b);
  });
  if (mode === "ai") {
    const rank = new Map(copy.map((r) => [r.ref, priorityRank(sig.ai?.items[r.ref], sig.suggested[r.ref]?.level, detectEmergency(`${r.title ?? ""}\n${r.description ?? ""}`) !== null)]));
    return copy.sort((a, b) => rank.get(b.ref)! - rank.get(a.ref)! || byNew(a, b));
  }
  return copy.sort(byNew);
}

/** Whole hours from `now` to an ISO time; negative when it is already past. Null for a missing or unreadable time. */
export function hoursUntil(iso: string | null | undefined, nowMs: number): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? Math.trunc((t - nowMs) / 3_600_000) : null;
}

/** A target as written in hours is shown in days from 48 hours up, so "168 hours" reads as "7 days". */
export const targetInDays = (hours: number) => (hours >= 48 && hours % 24 === 0 ? { n: hours / 24, unit: "days" as const } : { n: hours, unit: "hours" as const });

export type TimerView =
  | { kind: "none" }
  | { kind: "met" }
  | { kind: "paused"; why: "waiting_citizen" | "waiting_agency" | null }
  | { kind: "overdue" | "due_soon" | "on_track"; due: "acknowledgement" | "update" | null; hours: number | null };
/** What to say about one case's timer. `none` means there is no target, and the screen must say that instead of showing a date. */
export function timerView(t: QueueTimer | undefined, nowMs: number): TimerView {
  if (!t || !t.state) return { kind: "none" };
  if (t.state === "met") return { kind: "met" };
  if (t.state === "paused") return { kind: "paused", why: t.pause_kind };
  const h = hoursUntil(t.next_due_at, nowMs);
  return { kind: t.state, due: t.due_kind, hours: h === null ? null : Math.abs(h) };
}

/** Tiles for the queue. A tile is `none` (and the screen says why) when its source could not be read, never a made-up zero. */
export type Tile = { kind: "count"; value: number } | { kind: "none"; why: "unavailable" | "no_targets" | "too_few_ratings" } | { kind: "rating"; average: number; n: number };
export interface Tiles { unassigned: Tile; highPriority: Tile; overdue: Tile; satisfaction: Tile }
export function queueTiles(sig: QueueSignals): Tiles {
  const s = sig.state;
  const count = (v: (t: QueueTotals) => number): Tile => (s ? { kind: "count", value: v(s.totals) } : { kind: "none", why: "unavailable" });
  const sat = sig.satisfaction;
  return {
    unassigned: count((t) => t.unassigned),
    highPriority: count((t) => t.high_priority),
    // With no target on any open case "0 overdue" would be misleading: nothing can be late without a target.
    overdue: s && s.totals.open > 0 && s.totals.with_target === 0 ? { kind: "none", why: "no_targets" } : count((t) => t.overdue),
    satisfaction: !sat ? { kind: "none", why: "unavailable" }
      // The database sends no number under 5 ratings (and cannot tell none from a few), so the screen says "fewer than 5".
      : sat.suppressed || sat.average === null || sat.ratings === null ? { kind: "none", why: "too_few_ratings" }
      : { kind: "rating", average: sat.average, n: sat.ratings },
  };
}
