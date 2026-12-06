/**
 * Bangla glossary shared by every agent (B5.10; masterplan §17.5). Terms that must be written one way so the product sounds like itself and
 * so reviewers can check adherence (tests/unit/glossary.test.ts and the eval dataset's glossary check). Plain everyday Bangla (চলিত).
 */
export const GLOSSARY: { en: string; bn: string; note?: string }[] = [
  { en: "constituency", bn: "নির্বাচনী এলাকা" }, { en: "Member of Parliament / MP", bn: "সংসদ সদস্য (এমপি)" }, { en: "MP office", bn: "এমপি অফিস" },
  { en: "issue / report (a citizen's problem)", bn: "সমস্যা", note: "not অভিযোগ, which sounds like a legal complaint" }, { en: "reference number", bn: "নম্বর" },
  { en: "idea", bn: "আইডিয়া" }, { en: "question", bn: "প্রশ্ন" }, { en: "poll", bn: "জনমত যাচাই" }, { en: "project", bn: "প্রকল্প" }, { en: "announcement", bn: "ঘোষণা" },
  { en: "agency", bn: "সংস্থা" }, { en: "forwarded to an agency", bn: "সংশ্লিষ্ট সংস্থায় পাঠানো হয়েছে" }, { en: "officially registered", bn: "সংস্থা আনুষ্ঠানিকভাবে নথিভুক্ত করেছে", note: "only when confirmed; never imply it" },
  { en: "resolved (reported resolved)", bn: "সমাধান হয়েছে বলে জানানো হয়েছে" }, { en: "appeal", bn: "আপিল" }, { en: "notification", bn: "বিজ্ঞপ্তি" }, { en: "sample / demo data", bn: "নমুনা তথ্য" },
];

/** The glossary as prompt text. Stable (never changes between requests), so it sits first in the system prompt and can be cached. */
export function glossaryText(): string {
  return "BANGLA GLOSSARY (use exactly these Bangla terms): " + GLOSSARY.map((g) => `${g.en} = ${g.bn}${g.note ? ` (${g.note})` : ""}`).join("; ") + ".";
}

/** Does Bangla output avoid the discouraged variants? Used by tests and the eval gate. */
export function glossaryViolations(bn: string): string[] {
  const out: string[] = [];
  if (/অভিযোগ/.test(bn)) out.push("অভিযোগ (use সমস্যা)");
  if (/\bMP\b/.test(bn)) out.push("MP in Latin letters (use এমপি or সংসদ সদস্য)");
  return out;
}

/**
 * Formal or office words and the everyday word to use instead (WP 6). The reading check flags these in replies and notices; it never rewrites.
 * Same avoid-list as tests/unit/language.test.ts, plus a few more that read like an office letter.
 */
export const FORMAL_WORDS: { formal: string; plain: string }[] = [
  { formal: "অভিযোগ", plain: "সমস্যা" }, { formal: "দাখিল", plain: "জমা" }, { formal: "প্রদান", plain: "দেওয়া" }, { formal: "নিবন্ধন", plain: "নাম লেখানো" },
  { formal: "সংশ্লিষ্ট", plain: "যাদের দায়িত্ব" }, { formal: "কার্যালয়", plain: "অফিস" }, { formal: "প্রেরণ", plain: "পাঠানো" }, { formal: "উন্মুক্ত", plain: "খোলা" },
  { formal: "বিজ্ঞপ্তি", plain: "খবর" }, { formal: "সংযুক্ত", plain: "জোড়া" }, { formal: "পর্যবেক্ষণ", plain: "দেখা" }, { formal: "গ্রহণ", plain: "নেওয়া" },
  { formal: "অনুগ্রহপূর্বক", plain: "দয়া করে" }, { formal: "যথাশীঘ্র", plain: "তাড়াতাড়ি" }, { formal: "প্রয়োজনীয় ব্যবস্থা", plain: "দরকারি কাজ" },
];

/** Formal words found in a Bangla text, each with the everyday word to try. */
export function formalWordsIn(bn: string): { formal: string; plain: string }[] {
  return FORMAL_WORDS.filter((w) => bn.includes(w.formal));
}
