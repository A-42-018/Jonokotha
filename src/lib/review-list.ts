/**
 * The draft review list (e-reviewlist). Each row of the last step gets one state, and the rows that need the person's check come first.
 * The states only say what the draft really knows:
 * - check: nothing is there yet, the text looks like it has a phone or ID number, or the AI itself said it is not sure (or no model made the draft);
 * - likely: an AI model filled it and said it is fairly sure. Still a suggestion: there is no "safe" or "verified" state;
 * - edited: the person changed it;
 * - unchecked: nothing has looked at this row. Grey, never green.
 */
export type ReviewBasis = "" | "likely" | "check" | "rules";
export type ReviewState = "check" | "likely" | "edited" | "unchecked";
export type ReviewWhy = "empty" | "personal" | "model_unsure" | "rules" | null;

export interface ReviewInput { aiFilled: boolean; edited: boolean; basis: ReviewBasis; empty: boolean; optional?: boolean; personal: boolean }

export function reviewState(i: ReviewInput): { state: ReviewState; why: ReviewWhy } {
  if (i.personal) return { state: "check", why: "personal" };
  if (i.empty) return i.optional ? { state: "unchecked", why: null } : { state: "check", why: "empty" };
  if (i.edited) return { state: "edited", why: null };
  if (!i.aiFilled) return { state: "unchecked", why: null };
  if (i.basis === "likely") return { state: "likely", why: null };
  return { state: "check", why: i.basis === "rules" ? "rules" : "model_unsure" };
}

const RANK: Record<ReviewState, number> = { check: 0, likely: 1, edited: 2, unchecked: 3 };

/** Stable: rows in the same state keep their order. */
export function sortReviewRows<T extends { state: ReviewState }>(rows: readonly T[]): T[] {
  return rows.map((r, i) => ({ r, i })).sort((a, b) => RANK[a.r.state] - RANK[b.r.state] || a.i - b.i).map((x) => x.r);
}
