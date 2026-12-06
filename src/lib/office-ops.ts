import { isAllowedTransition, TERMINAL_STATUSES } from "./transitions";
import type { IssueStatus } from "./types";

/** WP 9 office operations: pure helpers shared by the screens, the routes and the tests. No network, no database. */

/** One open case on the office map. Staff see the exact position they were given; the public never does. */
export interface QueuePoint { ref: string; title: string; category: string; status: IssueStatus; priority: string; area: string; lat: number; lng: number; mine: boolean; assigned: boolean }
export interface QueueMapData { points: QueuePoint[]; without_position: number; truncated: boolean }

export const BATCH_MAX = 50;
export const BATCH_ACTIONS = ["acknowledge", "assign_me"] as const;
export type BatchAction = (typeof BATCH_ACTIONS)[number];
export interface BatchResult { ref: string; ok: boolean; code?: string }
export interface BatchOutcome { action: BatchAction; ok: number; failed: number; results: BatchResult[] }

/** Whether the state machine lets this action run on a case in this status. The database still decides; this only tells the person up front how many will be skipped. */
export function batchEligible(action: BatchAction, status: IssueStatus): boolean {
  if (action === "acknowledge") return isAllowedTransition(status, "acknowledged");
  return !TERMINAL_STATUSES.includes(status) && status !== "resolved";
}

export interface Bounds { minLat: number; maxLat: number; minLng: number; maxLng: number }
export function boundsOf(points: readonly { lat: number; lng: number }[]): Bounds | null {
  if (points.length === 0) return null;
  let b: Bounds = { minLat: Infinity, maxLat: -Infinity, minLng: Infinity, maxLng: -Infinity };
  for (const p of points) b = { minLat: Math.min(b.minLat, p.lat), maxLat: Math.max(b.maxLat, p.lat), minLng: Math.min(b.minLng, p.lng), maxLng: Math.max(b.maxLng, p.lng) };
  return b;
}

/** Position on a square drawing, 0 to 1 on both sides (north is up). A single point or a straight line is centred instead of dividing by zero. */
export function project(p: { lat: number; lng: number }, b: Bounds): { x: number; y: number } {
  const w = b.maxLng - b.minLng, h = b.maxLat - b.minLat;
  return { x: w > 0 ? (p.lng - b.minLng) / w : 0.5, y: h > 0 ? 1 - (p.lat - b.minLat) / h : 0.5 };
}

/** Grid for area selection: GRID x GRID cells over the drawing. Every cell is a button, so selecting by cell works with a keyboard. */
export const GRID = 6;
export const cellOf = (xy: { x: number; y: number }, n = GRID) => ({ col: Math.min(n - 1, Math.floor(xy.x * n)), row: Math.min(n - 1, Math.floor(xy.y * n)) });

export function refsInCells(points: readonly QueuePoint[], b: Bounds | null, cells: readonly string[], n = GRID): string[] {
  if (!b || cells.length === 0) return [];
  const on = new Set(cells);
  return points.filter((p) => { const c = cellOf(project(p, b), n); return on.has(`${c.row}:${c.col}`); }).map((p) => p.ref);
}
/** Drag box in drawing units (0 to 1). */
export function refsInBox(points: readonly QueuePoint[], b: Bounds | null, a: { x: number; y: number }, z: { x: number; y: number }): string[] {
  if (!b) return [];
  const x0 = Math.min(a.x, z.x), x1 = Math.max(a.x, z.x), y0 = Math.min(a.y, z.y), y1 = Math.max(a.y, z.y);
  return points.filter((p) => { const q = project(p, b); return q.x >= x0 && q.x <= x1 && q.y >= y0 && q.y <= y1; }).map((p) => p.ref);
}
/** Written place names with their cases, biggest first. A second way to select an area, for people who cannot drag. */
export function groupByArea(points: readonly QueuePoint[]): { area: string; refs: string[] }[] {
  const m = new Map<string, string[]>();
  for (const p of points) { const a = p.area.trim(); if (a) m.set(a, [...(m.get(a) ?? []), p.ref]); }
  return [...m].map(([area, refs]) => ({ area, refs })).sort((x, y) => y.refs.length - x.refs.length || x.area.localeCompare(y.area));
}

// Coverage gap (the database never sends a number under 5; the screen must not either) ---------------------------------------
export type GapLevel = "none" | "few" | "ok";
export interface GapCell { row: number; col: number; lat: number; lng: number; level: GapLevel; count: number | null }
export interface CoverageGap { cells: GapCell[]; cols: number; rows: number; min_group_size: number; cell_size_m: number; period_days: number; reports_without_position: number; constituency: string; is_sample?: boolean }
/** Drops any count below the small-count rule, whatever the server sent. Defence in depth: the SQL already withholds it. */
export function safeGap(g: CoverageGap): CoverageGap {
  return { ...g, cells: g.cells.map((c) => (c.level === "ok" && (c.count ?? 0) >= g.min_group_size ? c : { ...c, level: c.level === "none" ? "none" : "few", count: null })) };
}
export const gapTotals = (g: CoverageGap) => ({ none: g.cells.filter((c) => c.level === "none").length, few: g.cells.filter((c) => c.level === "few").length, ok: g.cells.filter((c) => c.level === "ok").length });

// Flags on the queue ---------------------------------------------------------------------------------------------------------
export interface AgainItem { ref: string; earlier_ref: string; earlier_resolved_at: string; basis: "position" | "place_name"; distance_m: number | null }
export interface AgainData { items: AgainItem[]; radius_m: number; window_days: number }
export interface NudgeItem { ref: string; rung: 1 | 2 | 3; due_kind: "acknowledgement" | "update"; hours_late: number; assigned: boolean }
export interface NudgeData { items: NudgeItem[]; without_target: number }
export const nudgeCounts = (n: NudgeData) => ({ 1: n.items.filter((i) => i.rung === 1).length, 2: n.items.filter((i) => i.rung === 2).length, 3: n.items.filter((i) => i.rung === 3).length });

// Step checklist ------------------------------------------------------------------------------------------------------------
export interface IssueStep { id: string; position: number; title: string; agency_name: string | null; note: string | null; done_at: string | null }
export const stepProgress = (s: readonly IssueStep[]) => ({ done: s.filter((x) => x.done_at).length, total: s.length });
/** The first step not yet done: what the office is waiting on now. */
export const nextStep = (s: readonly IssueStep[]) => [...s].sort((a, b) => a.position - b.position).find((x) => !x.done_at) ?? null;
