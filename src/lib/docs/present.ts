/** How live figures and feature states are worded, shared by the page and the Markdown export. Pure. */
import type { DocFeature, FeatureState } from "./markup";
import type { DocsStats } from "./types";

export const STATE_LABEL: Record<FeatureState, string> = { current: "Current", upcoming: "Upcoming", planned: "Planned" };

/**
 * The state of a feature row. A row with switches follows them: all on means current; otherwise it is built and switched off (upcoming),
 * unless the text says it is only planned. A switch nobody can read (no database) leaves the written state as it is.
 */
export function featureState(f: Pick<DocFeature, "status" | "switches">, switches: Record<string, boolean> | null): { status: FeatureState; synced: boolean } {
  if (!f.switches.length || !switches || f.switches.some((s) => !(s in switches))) return { status: f.status, synced: false };
  if (f.switches.every((s) => switches[s])) return { status: "current", synced: true };
  return { status: f.status === "planned" ? "planned" : "upcoming", synced: true };
}

export const count = (n: number | null | undefined, min = 5) => (n === null || n === undefined ? `fewer than ${min}` : n.toLocaleString("en-US"));

export function figureRows(s: DocsStats): [label: string, value: string][] {
  const c = (n: number | null) => count(n, s.min_group_size);
  return [
    ["Reports submitted", c(s.reports)],
    ["Reports in the last 30 days", c(s.reports_30d)],
    ["Reports someone other than the reporter has acted on", c(s.answered)],
    ["Reports resolved or closed", c(s.resolved)],
    ["Areas with at least one report", c(s.areas_with_reports)],
    ["Active accounts", c(s.accounts)],
    ["Areas with an office account", c(s.areas_with_offices)],
    ["Feature switches on", `${s.features_on} of ${s.features_total}`],
  ];
}

export const FIGURES_NOTE = (s: DocsStats) =>
  `Read from the database when the page was opened (${stamp(s.generated_at)}). Counts only. Example records and test addresses are left out, and a count under ${s.min_group_size} is not shown. ` +
  "Team members' own accounts and test reports that are not marked as examples are included.";

/** A date and time in Bangladesh time, written the same way everywhere on the page. */
export function stamp(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(d)} (Bangladesh time)`;
}

export const EVENT_LABEL = (name: string) => name.replace(/[_.]+/g, " ");
