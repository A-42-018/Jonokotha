import { checkSupport } from "../ai/support-check";
import { heuristicDraft } from "../intake";
import { dict } from "../i18n";
import { CATEGORIES } from "../types";

/**
 * Themes in what citizens said in public (WP 11, hero feature). Plain code, no model, no server imports, so tests can run it.
 *
 * A theme is a title and a short summary plus the list of public texts it was made from. Three rules sit here and are tested:
 *  1. every theme names at least MIN_SOURCES source texts, each one a real item of the list it was made from (`vetThemes`);
 *  2. the text of a theme may only contain numbers, dates and places that occur in its own sources (`checkSupport`, the same check as for reply drafts);
 *  3. the exact number of sources is shown only from MIN_SHOWN up (`shownCount`), and nothing here knows who wrote a text.
 * A person approves every theme before it is public (database function review_theme). The model only proposes.
 */
export type SourceKind = "issue" | "idea" | "question" | "statement";
export const SOURCE_KINDS: readonly SourceKind[] = ["issue", "idea", "question", "statement"];
export interface VoiceItem { kind: SourceKind; ref: string; link_ref: string; title: string | null; body: string; created_at: string }
export interface SourceRef { kind: SourceKind; ref: string }
export interface ThemeDraft { title: string; summary: string; lang: "bn" | "en"; sources: SourceRef[] }
export type ThemeMethod = "ai" | "baseline";

export const MIN_SOURCES = 2;
/** Small-count rule: a number of sources below this is not shown as a number. */
export const MIN_SHOWN = 5;
export const MAX_THEMES = 8;
/** Items read per run (newest first). The prompt gets the same, cut to MAX_CHARS each. */
export const MAX_ITEMS = 120;
export const MAX_CHARS = 300;
/** Fewer public texts than this: nothing to group, and the screen says so instead of making up themes. */
export const MIN_ITEMS = 4;

export const shownCount = (n: number): number | null => (n >= MIN_SHOWN ? n : null);
export const itemKey = (i: SourceRef) => `${i.kind}:${i.ref}`;
export const itemText = (i: Pick<VoiceItem, "title" | "body">) => [i.title, i.body].filter(Boolean).join(". ");
const BANGLA = /[ঀ-৿]/g;
export const langOf = (text: string): "bn" | "en" => ((text.match(BANGLA) ?? []).length * 3 > text.replace(/\s/g, "").length ? "bn" : "en");

/** Where a source is read in the app. A consultation statement lives on its consultation's page; a question in the public list. */
export function sourceHref(kind: SourceKind, linkRef: string): string {
  const r = encodeURIComponent(linkRef);
  return kind === "issue" ? `/issue/${r}` : kind === "idea" ? `/ideas/${r}` : kind === "statement" ? `/consultations/${r}` : "/ask";
}

const BASELINE_SUMMARY = {
  bn: "এই বিষয়টি প্রকাশ্য লেখাগুলোতে একাধিকবার এসেছে। নিচের লেখাগুলো পড়ে দেখুন।",
  en: "This topic came up more than once in the public posts. Read the posts below.",
} as const;

/**
 * Baseline (no model): group the items by the keyword category of the existing report form and keep groups with at least MIN_SOURCES items.
 * The title is the category name, the summary is one fixed sentence with no number in it, so there is nothing that could be invented.
 */
export function baselineThemes(items: VoiceItem[]): ThemeDraft[] {
  const groups = new Map<string, VoiceItem[]>();
  for (const i of items) {
    const cat = heuristicDraft(itemText(i)).category;
    if (cat === "other" || !(CATEGORIES as readonly string[]).includes(cat)) continue;
    groups.set(cat, [...(groups.get(cat) ?? []), i]);
  }
  return [...groups.entries()].filter(([, xs]) => xs.length >= MIN_SOURCES).sort((a, b) => b[1].length - a[1].length).slice(0, MAX_THEMES).map(([cat, xs]) => {
    const lang = langOf(xs.map(itemText).join(" "));
    return { title: dict[lang].cats[cat as keyof typeof dict.bn.cats], summary: BASELINE_SUMMARY[lang], lang, sources: xs.map(({ kind, ref }) => ({ kind, ref })) };
  });
}

export interface RawTheme { title: string; summary: string; lang: "bn" | "en"; item_numbers: number[] }
export interface VetResult { themes: ThemeDraft[]; dropped: { title: string; why: "bad_number" | "too_few" | "unsupported" }[] }

/** Keeps a model's themes only when every item number exists, at least MIN_SOURCES distinct sources remain, and its text is supported by those sources. `items` is the numbered list (number n is items[n - 1]). */
export function vetThemes(raw: RawTheme[], items: VoiceItem[]): VetResult {
  const themes: ThemeDraft[] = [], dropped: VetResult["dropped"] = [];
  for (const r of raw.slice(0, MAX_THEMES)) {
    if (r.item_numbers.some((n) => !Number.isInteger(n) || n < 1 || n > items.length)) { dropped.push({ title: r.title, why: "bad_number" }); continue; }
    const picked = [...new Set(r.item_numbers)].map((n) => items[n - 1]);
    if (picked.length < MIN_SOURCES) { dropped.push({ title: r.title, why: "too_few" }); continue; }
    if (!isSupported(`${r.title}\n${r.summary}`, picked)) { dropped.push({ title: r.title, why: "unsupported" }); continue; }
    themes.push({ title: r.title.trim(), summary: r.summary.trim(), lang: r.lang, sources: picked.map(({ kind, ref }) => ({ kind, ref })) });
  }
  return { themes, dropped };
}

/**
 * Numbers, dates, places, phone numbers and references in `text` must occur in the sources. Same check as the reply drafts (src/lib/ai/support-check.ts).
 * One addition: that check reads "and market" or "near school" as a place, which is a false alarm in running text, so a place flag whose first word is a small joining word is ignored here.
 * Stated limits: a number written in words, and a place named "main road", are not caught; staff read every theme before it is public.
 */
const JOINING = new Set(["and", "or", "of", "in", "near", "at", "to", "for", "with", "by", "on", "from", "about", "these", "those", "some", "many", "most", "all", "same", "both", "other", "their", "its", "his", "her", "এবং", "ও", "আর", "বা", "যে", "ওই", "তাদের", "সব"]);
export function isSupported(text: string, sources: Pick<VoiceItem, "title" | "body">[]): boolean {
  return checkSupport(text, sources.map(itemText)).unsupported.every((f) => f.kind === "place" && JOINING.has(f.value.split(" ")[0].toLowerCase()));
}

/** The numbered list the model reads: "[n] (kind) text", each cut to MAX_CHARS. Public texts only, no author. */
export function promptList(items: VoiceItem[], redact: (s: string) => string): string {
  return items.map((i, n) => `[${n + 1}] (${i.kind}) ${redact(itemText(i)).replace(/\s+/g, " ").slice(0, MAX_CHARS)}`).join("\n");
}
