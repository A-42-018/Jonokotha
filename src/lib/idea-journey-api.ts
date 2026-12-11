import { api } from "@/lib/api-client";
import { fetchCommitments, type Commitment } from "@/lib/commitments-api";

/**
 * The later steps of one idea, read from public records only: the idea's area, then the commitments of that area whose `idea_ref` is this idea
 * (`commitments.idea_id`, migration 0072; the public view already hides ideas that are not public). Nothing is inferred.
 */
export interface IdeaLinkRow { kind: "consultation" | "poll" | "budget_option"; target_ref: string; option_position: number | null; note: string | null; target_title: string | null; target_status: string | null }
export type Journey = { kind: "planned" } | { kind: "ok"; commitments: Commitment[]; links: IdeaLinkRow[]; linksAvailable: boolean };

/** The links an office made from this idea to consultations, polls and budget options (migration 0313). Any failure means "none to show", never an invented list. */
async function fetchLinks(ref: string): Promise<{ links: IdeaLinkRow[]; available: boolean }> {
  try {
    const r = await api<{ available: boolean; links: IdeaLinkRow[] }>(`/ideas/${encodeURIComponent(ref)}/links`);
    return { links: r.data.links ?? [], available: !!r.data.available };
  } catch { return { links: [], available: false }; }
}

/** Where a link leads on this site. */
export function linkHref(l: Pick<IdeaLinkRow, "kind" | "target_ref">): string {
  return l.kind === "consultation" ? `/consultations/${encodeURIComponent(l.target_ref)}` : l.kind === "poll" ? "/polls" : `/budgeting/${encodeURIComponent(l.target_ref)}`;
}

export async function fetchIdeaJourney(ref: string): Promise<Journey> {
  const idea = await api<{ constituency_key: string }>(`/ideas/${encodeURIComponent(ref)}`);
  const [r, l] = await Promise.all([fetchCommitments(idea.data.constituency_key), fetchLinks(ref)]);
  if (r.kind === "planned" && l.links.length === 0) return { kind: "planned" };
  return { kind: "ok", commitments: r.kind === "planned" ? [] : linkedTo(r.data, ref), links: l.links, linksAvailable: l.available };
}

/** Only commitments that name this idea. */
export const linkedTo = (list: Commitment[], ideaRef: string): Commitment[] => list.filter((c) => c.idea_ref === ideaRef);
