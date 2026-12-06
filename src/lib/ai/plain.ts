import { formalWordsIn } from "./glossary";
import { asciiDigits, checkSupport, sentencesOf, type FlagKind } from "./support-check";

/**
 * Plain-language checks (WP 6). Two plain-code checks, no model, nothing is rewritten:
 *  - readingCheck: is a text easy to read? (long sentences, office words)
 *  - checkPlain: does a plain version say only what the original says? Sentence by sentence it reuses the support check
 *    (numbers, dates, places, phone numbers, references) and adds two guards: no new promise words and no lost "not".
 * What it cannot do: it does not judge whether the plain version is a faithful summary, only that it adds no new figure,
 * place or promise and keeps a "not" the original had. A person still reads both.
 */
export const MAX_WORDS = 15; // a sentence longer than this is flagged; tests/unit/language.test.ts allows 20 as a hard limit

export interface ReadingIssue { kind: "long" | "formal"; sentence: string; words?: number; formal?: string; plain?: string }

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export function readingCheck(text: string, lang: "bn" | "en" = "bn"): { ok: boolean; issues: ReadingIssue[] } {
  const issues: ReadingIssue[] = [];
  for (const s of sentencesOf(text)) {
    const n = words(s);
    if (n > MAX_WORDS) issues.push({ kind: "long", sentence: s, words: n });
    if (lang === "bn") for (const w of formalWordsIn(s)) issues.push({ kind: "formal", sentence: s, formal: w.formal, plain: w.plain });
  }
  return { ok: issues.length === 0, issues };
}

const PROMISE = /(অবশ্যই|নিশ্চিতভাবে|নিশ্চয়ই|গ্যারান্টি|কথা দিচ্ছি|সবসময়|সব সময়|কখনো ভুল হয় না|guarantee|definitely|certainly|always|promise|for sure|will be fixed)/i;
const NEGATION = /(?<![\p{L}\p{M}])(?:না|নয়|নেই|নি|নিষিদ্ধ|not|no|never|cannot|without|\w+n't)(?![\p{L}\p{M}'])/iu;

export type PlainFlagKind = FlagKind | "promise" | "negation";
export interface PlainFlag { kind: PlainFlagKind; value: string }
export interface PlainSentence { text: string; flags: PlainFlag[] }
export interface PlainReport { ok: boolean; sentences: PlainSentence[]; unsupported: PlainFlag[] }

/** Compares a plain version with its original(s). `originals` are all the lines the plain text summarises. */
export function checkPlain(plain: string, originals: string[]): PlainReport {
  const base = originals.join("\n");
  const sup = checkSupport(plain, originals);
  const sentences: PlainSentence[] = sup.sentences.map((s) => ({ text: s.text, flags: [...s.flags] }));
  for (const s of sentences) {
    const p = s.text.match(PROMISE)?.[0];
    if (p && !base.toLowerCase().includes(p.toLowerCase())) s.flags.push({ kind: "promise", value: p });
  }
  // A "not" the original had must survive somewhere in the plain version (checked on the whole text: a summary may merge lines).
  if (NEGATION.test(asciiDigits(base)) && !NEGATION.test(plain)) sentences.push({ text: "", flags: [{ kind: "negation", value: "" }] });
  const unsupported = sentences.flatMap((s) => s.flags);
  return { ok: unsupported.length === 0, sentences, unsupported };
}
