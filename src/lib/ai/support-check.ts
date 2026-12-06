/**
 * Support check for AI drafts (WP 1a). A draft may only state numbers, dates, places, phone numbers and references that the case
 * facts it was written from contain. Plain code, no model: it flags, it never rewrites. Bangla and English digits are the same number.
 *
 * What it can and cannot do (stated so nobody over-trusts it): it catches a wrong or invented figure, date, ward or named place, and a
 * stray phone number or reference. It does not judge whether a sentence is true or kind, and a place written in a way the patterns
 * below do not know can pass. Staff still read every draft.
 */
export type FlagKind = "number" | "date" | "phone" | "ref" | "place";
export interface SupportFlag { kind: FlagKind; value: string }
export interface SentenceCheck { text: string; flags: SupportFlag[] }
export interface SupportReport { ok: boolean; sentences: SentenceCheck[]; unsupported: SupportFlag[] }

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
export const asciiDigits = (s: string) => s.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
const norm = (s: string) => asciiDigits(s).toLowerCase().replace(/\s+/g, " ").trim();

const REF = /\b[A-Za-z]{2,4}-\d{4}-\d{1,8}\b/g;
const MONTHS = "january|february|march|april|may|june|july|august|september|october|november|december|জানুয়ারি|ফেব্রুয়ারি|মার্চ|এপ্রিল|মে|জুন|জুলাই|আগস্ট|সেপ্টেম্বর|অক্টোবর|নভেম্বর|ডিসেম্বর|বৈশাখ|জ্যৈষ্ঠ|আষাঢ়|শ্রাবণ|ভাদ্র|আশ্বিন|কার্তিক|অগ্রহায়ণ|পৌষ|মাঘ|ফাল্গুন|চৈত্র";
const DATE = new RegExp(`\\b\\d{1,4}[/.-]\\d{1,2}[/.-]\\d{1,4}\\b|\\b\\d{1,2}\\s*(?:${MONTHS})(?:\\s*\\d{4})?|(?:${MONTHS})\\s*\\d{1,2}(?:,?\\s*\\d{4})?`, "giu");
// A place: "ward 3", "ওয়ার্ড ৩", or a name directly before a place word ("Station Road", "কাঁচা বাজার").
const PLACE_WORDS = "road|bazar|bazaar|market|para|street|bridge|school|mosque|ghat|chowrasta|বাজার|রোড|সড়ক|পাড়া|মহল্লা|স্কুল|মোড়|ব্রিজ|সেতু|ঘাট|মসজিদ|হাট|চৌরাস্তা|কলোনি";
const PLACE = new RegExp(`(?:ward|ওয়ার্ড)\\s*(?:no\\.?|নং|নম্বর)?\\s*\\d+|[\\p{L}]+\\s+(?:${PLACE_WORDS})(?![\\p{L}])`, "giu");

/** Words that look like a place pattern but are plain words in a reply ("the road", "এই রাস্তা"). */
const NOT_A_NAME = new Set(["the", "this", "that", "your", "our", "a", "an", "main", "এই", "ওই", "সেই", "আপনার", "আমাদের", "একটি", "ওই", "এ", "ঐ"]);

function digitsOf(s: string): string[] { return (norm(s).match(/\d+(?:\.\d+)?/g) ?? []).map((n) => String(Number(n))); }

/** Splits on sentence ends (full stop, danda, ?, !, new line) and keeps the text of each part. */
export function sentencesOf(text: string): string[] {
  return text.split(/(?<=[।.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
}

export function checkSupport(draft: string, facts: string[], allowed: string[] = []): SupportReport {
  const base = norm([...facts, ...allowed].join("\n"));
  const baseNumbers = new Set(digitsOf(base));
  const allowedRefs = new Set(allowed.map((a) => a.toLowerCase()));
  const sentences: SentenceCheck[] = sentencesOf(draft).map((text) => {
    const flags: SupportFlag[] = [];
    let rest = norm(text);
    for (const r of rest.match(REF) ?? []) { rest = rest.replace(r, " "); if (!allowedRefs.has(r.toLowerCase()) && !base.includes(r.toLowerCase())) flags.push({ kind: "ref", value: r }); }
    for (const d of rest.match(DATE) ?? []) { rest = rest.replace(d, " "); if (!base.includes(norm(d))) flags.push({ kind: "date", value: d.trim() }); }
    for (const p of rest.match(PLACE) ?? []) {
      rest = rest.replace(p, " ");
      const key = p.trim();
      const word = key.split(" ")[0];
      if (NOT_A_NAME.has(word) || !base.includes(key.replace(/\s+/g, " "))) {
        if (NOT_A_NAME.has(word)) continue;
        // "ward 3" must match number and word; "station road" must match as written.
        flags.push({ kind: "place", value: key });
      }
    }
    for (const n of rest.match(/\d[\d,]*(?:\.\d+)?/g) ?? []) {
      const clean = n.replace(/,/g, "");
      const digits = clean.replace(/\./g, "");
      if (digits.length >= 8) { if (!base.includes(digits)) flags.push({ kind: "phone", value: clean }); continue; }
      if (!baseNumbers.has(String(Number(clean)))) flags.push({ kind: "number", value: clean });
    }
    return { text, flags };
  });
  const unsupported = sentences.flatMap((s) => s.flags);
  return { ok: unsupported.length === 0, sentences, unsupported };
}
