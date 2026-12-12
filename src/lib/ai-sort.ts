/**
 * On-demand AI priority sort: the parts the browser and the server share. Pure, no network.
 * The model's suggestion uses the SAME levels as the rule-based triage (ai/triage.ts); its "critical" is `urgent`.
 * A person decides: an accepted or changed level is the office's, an ignored one falls back to the rules.
 */
import type { Level } from "./ai/triage";

export type AiDecision = "pending" | "accepted" | "changed" | "ignored";
export type AiChoice = Exclude<AiDecision, "pending">;
/** What the model says it used. Empty where the report says nothing. */
export interface AiFacts { danger_words: string[]; people_at_risk: string; affected: string; evidence: string }
export interface AiPriority {
  level: Level;
  reason: string;
  facts: AiFacts;
  /** The fixed rules (emergency.ts) see an emergency in the text. Such a case stays first whatever anyone says about its level. */
  emergency: boolean;
  decision: AiDecision;
  finalLevel: Level | null;
  sortedAt: string;
  decidedAt: string | null;
  /** The case changed after it was sorted. */
  stale: boolean;
  /** Demo mode: made from the rules in the browser, no model ran. */
  sample?: boolean;
}
export interface AiSortRun { at: string; saved: number; model: string | null }
export interface AiSort { items: Record<string, AiPriority>; lastRun: AiSortRun | null }
/** Answer of one press of the button. `left` = open cases that still have no up-to-date suggestion. */
export interface AiSortResult extends AiSort { sorted: number; left: number }

const ORDER: Record<Level, number> = { low: 0, normal: 1, high: 2, urgent: 3 };

/** The level the queue goes by: the person's choice first, then the model's, then the rules'. A suggestion about an older text can only raise. */
export function effectiveLevel(ai: AiPriority | undefined, rules: Level | null | undefined): Level | null {
  if (!ai || ai.decision === "ignored") return rules ?? null;
  if (ai.stale) return rules && ORDER[rules] > ORDER[ai.level] ? rules : ai.level;
  return ai.decision === "changed" && ai.finalLevel ? ai.finalLevel : ai.level;
}

/** Higher = look at it first. Emergencies (fixed rules) are above every level; a case with no level at all is last. */
export function priorityRank(ai: AiPriority | undefined, rules: Level | null | undefined, emergency: boolean): number {
  if (emergency || ai?.emergency) return 4;
  const level = effectiveLevel(ai, rules);
  return level ? ORDER[level] : -1;
}

export const isCritical = (ai: AiPriority | undefined, rules: Level | null | undefined, emergency: boolean) => priorityRank(ai, rules, emergency) >= ORDER.urgent;
