import { ideas } from "./strings/ideas";

export interface IdeaParts { problem: string; solution: string; benefit?: string; area?: string; cost?: string }

// The labels `ideaBody` (ideas-api.ts) writes in front of each part, in both languages.
const KEYS = { problem: "idFProblem", solution: "idFSolution", benefit: "idFBenefit", area: "idFArea", cost: "idCostBody" } as const;
// The shorter headings the sample and demo ideas use.
const SHORT: Partial<Record<keyof IdeaParts, string[]>> = { problem: ["সমস্যা", "Problem"], solution: ["সমাধান", "Solution"], benefit: ["উপকার", "Benefit"] };
const LABELS = (Object.keys(KEYS) as (keyof IdeaParts)[]).flatMap((part) =>
  [ideas.bn[KEYS[part]], ideas.en[KEYS[part]], ...(SHORT[part] ?? [])].map((label) => ({ part, prefix: `${label}: ` })));

/**
 * Splits an idea body written by the new-idea form (or the demo ideas) back into its parts, for the tiles on the idea page.
 * Returns null for any other text, so it is then shown exactly as written.
 */
export function ideaParts(body: string): IdeaParts | null {
  const out: Partial<IdeaParts> = {};
  let last: keyof IdeaParts | null = null;
  for (const para of body.split(/\n\n+/)) {
    const hit = LABELS.find((l) => para.startsWith(l.prefix));
    if (hit) { last = hit.part; out[last] = para.slice(hit.prefix.length).trim(); }
    else if (last) out[last] = `${out[last]}\n\n${para}`; // a blank line inside what the person typed
    else return null;
  }
  return out.problem && out.solution ? (out as IdeaParts) : null;
}
