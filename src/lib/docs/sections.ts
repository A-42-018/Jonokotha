/**
 * The sections of the live /docs page. Keys are fixed (anchors and stored edits hang on them); titles and text can be changed by an
 * administrator, and the order can be changed inside each group. Plain data, safe to import anywhere.
 */
export const DOC_GROUPS = ["pitch", "technical"] as const;
export type DocGroup = (typeof DOC_GROUPS)[number];
export const GROUP_LABEL: Record<DocGroup, string> = { pitch: "Pitch", technical: "Technical" };

export const DOC_SECTIONS = [
  { key: "problem", group: "pitch" },
  { key: "solution", group: "pitch" },
  { key: "why-now", group: "pitch" },
  { key: "demo", group: "pitch" },
  { key: "market", group: "pitch" },
  { key: "business-model", group: "pitch" },
  { key: "traction", group: "pitch" },
  { key: "competition", group: "pitch" },
  { key: "advantage", group: "pitch" },
  { key: "go-to-market", group: "pitch" },
  { key: "team", group: "pitch" },
  { key: "vision", group: "pitch" },
  { key: "overview", group: "technical" },
  { key: "features", group: "technical" },
  { key: "architecture", group: "technical" },
  { key: "data-flow", group: "technical" },
  { key: "stack", group: "technical" },
  { key: "api", group: "technical" },
  { key: "data", group: "technical" },
  { key: "ai", group: "technical" },
  { key: "results", group: "technical" },
  { key: "roadmap", group: "technical" },
  { key: "performance", group: "technical" },
  { key: "security", group: "technical" },
  { key: "analytics", group: "technical" },
  { key: "contributors", group: "technical" },
  { key: "changelog", group: "technical" },
] as const satisfies readonly { key: string; group: DocGroup }[];

export type SectionKey = (typeof DOC_SECTIONS)[number]["key"];
export const SECTION_KEYS: readonly SectionKey[] = DOC_SECTIONS.map((s) => s.key);
export const isSectionKey = (v: unknown): v is SectionKey => typeof v === "string" && (SECTION_KEYS as readonly string[]).includes(v);
export const groupOf = (key: SectionKey): DocGroup => DOC_SECTIONS.find((s) => s.key === key)!.group;

/**
 * Sections in display order: pitch first, then technical. Inside a group the stored order wins; a key that is not in it (a section added
 * after the order was saved) keeps its built-in place after the stored ones.
 */
export function orderedKeys(stored: readonly string[] | null | undefined): SectionKey[] {
  const at = new Map((stored ?? []).map((k, i) => [k, i]));
  return DOC_GROUPS.flatMap((g) =>
    DOC_SECTIONS.filter((s) => s.group === g)
      .map((s, i) => ({ key: s.key, rank: at.get(s.key) ?? 1000 + i }))
      .sort((a, b) => a.rank - b.rank)
      .map((s) => s.key));
}

/** The whole order with one section moved up (-1) or down (+1) inside its group. At the edge nothing changes. */
export function moveSection(order: readonly string[] | null | undefined, key: SectionKey, step: -1 | 1): SectionKey[] {
  const all = orderedKeys(order);
  const i = all.indexOf(key), j = i + step;
  if (i < 0 || j < 0 || j >= all.length || groupOf(all[j]) !== groupOf(key)) return all;
  [all[i], all[j]] = [all[j], all[i]];
  return all;
}
