/** NT-W2: the shapes and the plain grouping of the public works page. */
export interface Work {
  ref: string; constituency_key: string; title: string; status: string; start_date?: string | null; expected_end_date: string | null; work_kind: string | null; location_text: string | null;
  lat?: number | null; lng?: number | null; implementing_body_name_bn: string | null; implementing_body_name_en: string | null; source_url: string | null; source_checked_at: string | null; is_demo: boolean;
}
export interface Step { project_ref: string; id: string; title: string; due_date: string | null; status: string; note: string | null }
export interface WorkEvent { ref: string; title: string; starts_at: string; venue_text: string | null; status: string; cancel_reason: string | null }
export interface MpWorks { constituencies: string[]; ongoing: Work[]; upcoming: Work[]; recently_completed: Work[]; upcoming_events: WorkEvent[] }

export const TABS = ["ongoing", "upcoming", "done", "map"] as const;
export type Tab = (typeof TABS)[number];
export const tabOf = (v: unknown): Tab => TABS.find((x) => x === v) ?? "ongoing";
export const worksOf = (d: MpWorks, tab: Tab): Work[] => (tab === "upcoming" ? d.upcoming : tab === "done" ? d.recently_completed : tab === "map" ? [...d.ongoing, ...d.upcoming] : d.ongoing);

export const isLate = (s: Step, today: string) => s.status === "delayed" || (s.status === "pending" && !!s.due_date && s.due_date < today);

export interface Soon { day: string; title: string; note: string | null; cancelled: boolean }
/** Events and not-yet-done steps from today on, grouped by month (YYYY-MM), soonest first. */
export function byMonth(events: WorkEvent[], steps: Step[], today: string): { month: string; items: Soon[] }[] {
  const items: Soon[] = [
    ...events.map((e) => ({ day: e.starts_at.slice(0, 10), title: e.title, note: e.status === "cancelled" ? e.cancel_reason : e.venue_text, cancelled: e.status === "cancelled" })),
    ...steps.flatMap((s) => (s.due_date && s.status !== "done" && s.due_date >= today ? [{ day: s.due_date, title: s.title, note: s.note, cancelled: false }] : [])),
  ].sort((a, b) => a.day.localeCompare(b.day));
  const out: { month: string; items: Soon[] }[] = [];
  for (const it of items) {
    const month = it.day.slice(0, 7);
    if (out.at(-1)?.month === month) out.at(-1)!.items.push(it);
    else out.push({ month, items: [it] });
  }
  return out;
}
