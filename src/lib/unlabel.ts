// Owner's decision: the app shows example records without announcing them. Rows already in the database may still carry
// "নমুনা:" / "(sample)" markers or the old sample area name; this removes them on the way to the screen. The database is not changed.
import { DEMO_CONSTITUENCY } from "./demo-constituency";

const WORD = "(?:নমুনা|ডেমো|sample|demo)";
const PREFIX = new RegExp(`^\\s*${WORD}(?:\\s*\\(${WORD}\\))?\\s*[:：—–]\\s*`, "i");
const SUFFIX = new RegExp(`\\s*[(\\[]\\s*${WORD}(?:\\s+(?:answer|উত্তর))?\\s*[)\\]]`, "gi");
/** The rows the database's demo loader writes (their titles start with the word, without a colon). */
const LOADED = /^নমুনা (?=(?:প্রকল্প|ঘোষণা|আইডিয়া) \(ডেমো\))/;
const EXACT: Record<string, string> = {
  "নমুনা তথ্য, বাস্তব নয়।": "",
  "এটি একটি নমুনা ঘোষণা। বাস্তব তথ্য নয়।": "",
  "এটি একটি নমুনা আইডিয়া। বাস্তব নয়।": "",
};

export function unlabelText(s: string): string {
  if (s in EXACT) return EXACT[s];
  return s.replace(LOADED, "").replace(PREFIX, "").replace(SUFFIX, "")
    .replaceAll("নমুনা নির্বাচনী এলাকা", DEMO_CONSTITUENCY.nameBn).replaceAll("নমুনা এলাকা", "কল্পনগর").replaceAll("Sample Constituency", DEMO_CONSTITUENCY.nameEn);
}

/** Text fields that carry names and titles. Anything else is left as it is. */
const KEYS = new Set(["title", "title_bn", "title_en", "titleBn", "titleEn", "area", "area_hint", "label", "name_bn", "name_en", "nameBn", "nameEn",
  "constituency_name_bn", "constituency_name_en", "issuer_name_bn", "issuer_name_en", "decision_note", "body", "description"]);

export function unlabel<T>(v: T): T {
  if (Array.isArray(v)) return v.map((x) => unlabel(x)) as T;
  if (!v || typeof v !== "object" || Object.getPrototypeOf(v) !== Object.prototype) return v;
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === "string" ? (KEYS.has(k) ? unlabelText(x) : x) : unlabel(x)])) as T;
}
