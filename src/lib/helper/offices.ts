import { buildGraph, routeText } from "../../../scripts/lib/graph.mjs";
import terms from "../category-terms.json";
import { AGENCIES } from "../demo-data";
import type { Lang } from "./types";

/**
 * Graph retrieval for Dadu (specs/002-graph-helper-answers): walk word -> problem category -> office with the person's question and
 * hand the model what was found as one more entry to answer from. No database and no network.
 * It uses the in-code agency list, not the database table, because that list's coverage is known: it was checked for Dhaka only,
 * and the entry says so.
 */
const graph = buildGraph({ terms, agencies: AGENCIES.map((a) => ({ key: a.id, name_en: a.nameEn, name_bn: a.nameBn, categories: a.categories, source: a.source, url: a.url, checked_at: a.checkedAt })) });

const day = (iso: string, lang: Lang) => new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso));

/** True when the person asks which office or who deals with something ("who deals with…", "কোন অফিস দেখে"). */
export const asksWhichOffice = (q: string): boolean =>
  /(কোন (অফিস|দপ্তর|সংস্থা|বিভাগ)|কে দেখে|কারা দেখে|কাদের কাজ|কার কাজ|কার কাছে|কোথায় জানাব)/.test(q.normalize("NFC")) ||
  /\b(who (deals?|handles?|is responsible|looks after|takes care|fixes|manages)|which (office|department|agency|authority)|what office|who (do|should) i (ask|contact|tell|report))\b/i.test(q);

/** A plain answer from the same directory (Dhaka only, with its check date), or null when no word in the question points to an office. */
export function officeAnswer(question: string, lang: Lang): string | null {
  const found = routeText(graph, question).filter((r) => r.agency.checked_at).slice(0, 2);
  if (!found.length) return null;
  const checked = day(found.map((r) => String(r.agency.checked_at)).sort()[0], lang);
  const parts = found.map((r) => `${[...new Set(r.paths.map((p) => p.term))].join(", ")} → ${lang === "bn" ? r.agency.name_bn : r.agency.name_en}`).join("; ");
  return lang === "bn"
    ? `আমাদের দপ্তরের তালিকা অনুযায়ী (${checked} তারিখে যাচাই, শুধু ঢাকার জন্য): ${parts}। অন্য এলাকায় দপ্তর আলাদা হতে পারে। পুরো তালিকা নিচের পাতায়।`
    : `By our offices list (checked ${checked}, Dhaka only): ${parts}. Other areas may have a different office. The full list is on the page below.`;
}

/** The entry for a question, or null when no word in it points anywhere. At most two offices, the one reached by more words first. An office with no check date is never quoted. */
export function officeEntry(question: string, lang: Lang): string | null {
  const found = routeText(graph, question).filter((r) => r.agency.checked_at).slice(0, 2);
  if (!found.length) return null;
  const links = found.map((r) => `${[...new Set(r.paths.map((p) => `"${p.term}"`))].join(", ")} → ${lang === "bn" ? r.agency.name_bn : r.agency.name_en}`).join("; ");
  const checked = day(found.map((r) => String(r.agency.checked_at)).sort()[0], lang);   // the oldest check among those quoted
  return lang === "bn"
    ? `দপ্তরের তালিকা (${checked} তারিখে যাচাই করা, শুধু ঢাকার জন্য): ${links}। কেউ কোন দপ্তর দেখে জানতে চাইলে এই দপ্তরের নাম বলুন, আর বলুন যে এটি ঢাকার জন্য; অন্য জায়গায় দপ্তর আলাদা হতে পারে।`
    : `Offices directory (checked ${checked}, covers Dhaka only): ${links}. If the person asks who deals with this, name the office and say that this is for Dhaka; the office may be different elsewhere.`;
}
