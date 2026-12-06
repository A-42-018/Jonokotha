import { api } from "@/lib/api-client";
import { fetchCommitments, type Commitment } from "@/lib/commitments-api";

/**
 * The later steps of one idea, read from public records only: the idea's area, then the commitments of that area whose `idea_ref` is this idea
 * (`commitments.idea_id`, migration 0072; the public view already hides ideas that are not public). Nothing is inferred.
 */
export type Journey = { kind: "planned" } | { kind: "ok"; commitments: Commitment[] };

export async function fetchIdeaJourney(ref: string): Promise<Journey> {
  const idea = await api<{ constituency_key: string }>(`/ideas/${encodeURIComponent(ref)}`);
  const r = await fetchCommitments(idea.data.constituency_key);
  if (r.kind === "planned") return { kind: "planned" };
  return { kind: "ok", commitments: linkedTo(r.data, ref) };
}

/** Only commitments that name this idea. */
export const linkedTo = (list: Commitment[], ideaRef: string): Commitment[] => list.filter((c) => c.idea_ref === ideaRef);
