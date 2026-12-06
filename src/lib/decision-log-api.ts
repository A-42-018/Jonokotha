import { api } from "@/lib/api-client";
/** Client-safe part of the area decision log (no server imports). The service is in decision-log.ts. */
export const DECISION_KINDS = ["idea", "commitment", "budget", "announcement"] as const;
export type DecisionKind = (typeof DECISION_KINDS)[number];

export interface DecisionEntry {
  kind: DecisionKind; ref: string; title: string; at: string;
  /** Idea: the status (under_consideration, planned, declined). Commitment: the new status. Budget: "followed" or "not_followed". Announcement: null. */
  outcome: string | null;
  /** The reason the office wrote, or null when it wrote none. Never made up. */
  reason: string | null;
  /** Link target inside the site, or null when the item has no page of its own (announcements are shown on the MP page). */
  href: string | null;
  is_sample?: boolean;
}


export const fetchDecisions = (constituency: string, kind?: DecisionKind) =>
  api<DecisionEntry[]>(`/decisions?${new URLSearchParams({ constituency, limit: "60", ...(kind ? { kind } : {}) })}`).then((r) => (Array.isArray(r.data) ? r.data : []));

/** The sentence key for one entry: what the office did. Falls back to the plain kind when the outcome is one we do not name. */
export function entryKey(e: Pick<DecisionEntry, "kind" | "outcome">): string {
  if (e.kind === "announcement") return "dlAnnounce";
  if (e.kind === "idea") return `dlIdea_${e.outcome}`;
  if (e.kind === "commitment") return `dlCommit_${e.outcome}`;
  return `dlBudget_${e.outcome ?? "open"}`;
}
