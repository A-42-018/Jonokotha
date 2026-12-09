import { canonicalUrl, FIELD_MAX, normalizeDigits, type NoticeKind } from "../notice-rules";
import { redactPii } from "../pii";

/**
 * What the collector keeps from a page, and how it is read (NT-C1). A candidate is only a title, a link, what the page says about its number and dates, and
 * the links of its attachments: never the page text. A person writes the summary and approves; nothing here is published and nothing is guessed beyond a
 * starting kind that the reviewer can change.
 */
export interface CandidateFile { url: string; title?: string | null; sha256?: string | null; bytes?: number | null; mime?: string | null }
export interface NoticeCandidate {
  url: string; title: string; memo_no: string | null; issued_on: string | null; closes_at: string | null; kind: NoticeKind | null; attachments: CandidateFile[];
}
export interface ParseOptions { baseUrl: string; timeZone?: string }
export const MAX_CANDIDATES = 200;

// ---- text -------------------------------------------------------------------------------------------------------------------------------------------------

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…" };
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,6});/gi, (m, e: string) => {
    if (e[0] !== "#") return ENTITIES[e.toLowerCase()] ?? m;
    const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : " ";
  });
}
/** Visible text of a fragment of HTML or XML: CDATA opened, scripts and tags removed, entities decoded once, anything that still looks like a tag removed. */
export function visibleText(fragment: string): string {
  const s = fragment.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]*>/g, " ");
  return decodeEntities(s).replace(/<[A-Za-z/!?][^>]*>?/g, " ").replace(/[\u0000-\u001f\u007f​﻿]/g, " ").replace(/\s+/g, " ").trim();
}
export const hasBangla = (s: string) => /[ঀ-৿]/.test(s);

// ---- memo number ------------------------------------------------------------------------------------------------------------------------------------------

const D = "[0-9০-৯]";
/** The long dotted reference number government offices put on letters: at least five groups of digits, with an optional "-n" or "/n" tail. */
const MEMO_DOTTED = new RegExp(`(?<!${D})${D}{1,4}(?:[.]${D}{1,6}){4,8}(?:[-/]${D}{1,6})?(?!${D})`);
/** "memo no: X" or "স্মারক নং-X", where X holds digits and at least two separators. */
const MEMO_LABELLED = new RegExp(`(?:memo\\s*(?:no|number)|স্মারক\\s*(?:নং|নম্বর))\\s*[.:：ঃ-]*\\s*([A-Za-z\\u0980-\\u09ff0-9]+(?:[./-][A-Za-z\\u0980-\\u09ff0-9]+){2,12})`, "i");

function memoMatch(text: string): string | null {
  const labelled = MEMO_LABELLED.exec(text)?.[1];
  if (labelled && new RegExp(D).test(labelled)) return labelled;
  return MEMO_DOTTED.exec(text)?.[0] ?? null;
}
/** The memo number as stored (ASCII digits), or null. Dates such as 12.03.2026 have too few groups to count. */
export function extractMemoNo(text: string): string | null {
  const m = memoMatch(text);
  return m && m.length <= FIELD_MAX.memo ? normalizeDigits(m) : null;
}

/** A title fit to store: plain text, no e-mail address, phone or ID number (the memo number is kept), at most 200 characters. Null when too short. */
export function cleanTitle(raw: string): string | null {
  const text = visibleText(raw);
  const memo = memoMatch(text);
  const HOLD = "⁣";
  const redacted = redactPii(memo ? text.replace(memo, HOLD) : text).text;
  const out = (memo ? redacted.replace(HOLD, memo) : redacted).trim().slice(0, FIELD_MAX.title).trim();
  return out.length >= 3 ? out : null;
}

// ---- dates ------------------------------------------------------------------------------------------------------------------------------------------------

const MONTHS: Record<string, number> = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
  jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
  "জানুয়ারি": 1, "জানুয়ারী": 1, "ফেব্রুয়ারি": 2, "ফেব্রুয়ারী": 2, "মার্চ": 3, "এপ্রিল": 4, "মে": 5, "জুন": 6, "জুলাই": 7, "আগস্ট": 8, "অগাস্ট": 8,
  "সেপ্টেম্বর": 9, "অক্টোবর": 10, "নভেম্বর": 11, "ডিসেম্বর": 12,
};
/** Bangla letters can be written composed or decomposed (য় is one or two code points), so both sides are normalised the same way. */
const norm = (s: string) => s.normalize("NFC").toLowerCase();
const MONTH_BY_NAME = new Map(Object.entries(MONTHS).map(([k, v]) => [norm(k), v]));
const MONTH_ALT = [...MONTH_BY_NAME.keys()].sort((a, b) => b.length - a.length).join("|");

const ymd = (y: number, m: number, d: number): string | null => {
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return new Date(`${iso}T00:00:00Z`).toISOString().slice(0, 10) === iso ? iso : null;
};
const DATE_PATTERNS: [RegExp, (m: RegExpExecArray) => string | null][] = [
  [/(?<!\d)(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/, (m) => ymd(+m[1], +m[2], +m[3])],
  // day first, as written in Bangladesh
  [/(?<![\d./-])(\d{1,2})([./-])(\d{1,2})\2(\d{4})(?![./-]?\d)/, (m) => ymd(+m[4], +m[3], +m[1])],
  [new RegExp(`(?<!\\d)(\\d{1,2})(?:st|nd|rd|th|শে|ই|লা|রা|ঠা)?[\\s,.-]+(${MONTH_ALT})[\\s,.-]+(\\d{4})(?!\\d)`), (m) => ymd(+m[3], MONTH_BY_NAME.get(m[2])!, +m[1])],
  [new RegExp(`(?<![a-z])(${MONTH_ALT})[\\s.]+(\\d{1,2})(?:st|nd|rd|th)?[\\s,]+(\\d{4})(?!\\d)`), (m) => ymd(+m[3], MONTH_BY_NAME.get(m[1])!, +m[2])],
];
/** The first date written in the text, as YYYY-MM-DD, or null. Bangla digits and month names are read; a date that does not exist is refused. */
export function parseOfficialDate(text: string): string | null {
  const t = norm(normalizeDigits(text));
  let best: { at: number; value: string } | null = null;
  for (const [re, read] of DATE_PATTERNS) {
    const m = re.exec(t);
    if (!m || (best && m.index >= best.at)) continue;
    const value = read(m);
    if (value) best = { at: m.index, value };
  }
  return best?.value ?? null;
}
const CLOSING = [/last date/, /closing date/, /deadline/, /শেষ\s*তারিখ/, /শেষ\s*সময়/].map((r) => new RegExp(norm(r.source), "u"));
/** A date written right after words such as "last date" or "শেষ তারিখ". Nothing else is taken as a closing date. */
export function extractClosingDate(text: string): string | null {
  const t = norm(text);
  for (const re of CLOSING) {
    const m = re.exec(t);
    if (m) { const d = parseOfficialDate(t.slice(m.index + m[0].length, m.index + m[0].length + 40)); if (d) return d; }
  }
  return null;
}

// ---- kind (a starting guess; the reviewer decides) ----------------------------------------------------------------------------------------------------------

const KIND_WORDS: [NoticeKind, string[]][] = [
  ["gazette", ["gazette", "গেজেট"]],
  ["tender", ["tender", "দরপত্র", "টেন্ডার"]],
  ["auction", ["auction", "নিলাম"]],
  ["public_hearing", ["public hearing", "গণশুনানি", "গণ শুনানি"]],
  ["result", ["result", "ফলাফল"]],
  ["admission_scholarship", ["admission", "scholarship", "ভর্তি", "বৃত্তি"]],
  ["job_circular", ["job circular", "recruitment", "vacancy", "নিয়োগ বিজ্ঞপ্তি", "চাকরি", "জনবল নিয়োগ"]],
  ["press_release", ["press release", "প্রেস বিজ্ঞপ্তি", "সংবাদ বিজ্ঞপ্তি"]],
  ["circular", ["circular", "পরিপত্র"]],
  ["order", ["office order", "অফিস আদেশ", "প্রজ্ঞাপন"]],
  ["awareness", ["awareness", "সচেতনতা"]],
];
export function guessKind(title: string): NoticeKind | null {
  const t = norm(title);
  return KIND_WORDS.find(([, words]) => words.some((w) => t.includes(norm(w))))?.[0] ?? null;
}

// ---- links ------------------------------------------------------------------------------------------------------------------------------------------------

/**
 * A link on a page as an https address. A relative link is resolved against the page; an http link to the same host is read as https (many pages are written
 * that way); anything else that is not https, and any link with user information, is refused.
 */
export function officialLink(href: string, baseUrl: string): string | null {
  let u: URL, base: URL;
  try { base = new URL(baseUrl); u = new URL(decodeEntities(href).trim(), base); } catch { return null; }
  if (u.protocol === "http:" && u.host === base.host) u.protocol = "https:";
  if (u.protocol !== "https:" || u.username || u.password) return null;
  u.hash = "";
  const s = u.toString();
  return s.length <= FIELD_MAX.url ? s : null;
}
export const attachmentMime = (url: string): string | null => {
  const path = url.split(/[?#]/)[0].toLowerCase();
  return path.endsWith(".pdf") ? "application/pdf" : /\.jpe?g$/.test(path) ? "image/jpeg" : path.endsWith(".png") ? "image/png" : null;
};

/** One candidate from the parts a parser found. `context` is the text around the link (a table row, a feed entry) used for the number and dates. */
export function candidate(o: { url: string; title: string; context?: string; issued?: string | null; attachments?: CandidateFile[] }): NoticeCandidate | null {
  const title = cleanTitle(o.title);
  if (!title) return null;
  const context = `${o.title} ${o.context ?? ""}`;
  const plain = visibleText(context);
  const issued = o.issued ?? null;
  const closes = extractClosingDate(plain);
  return {
    url: o.url, title, memo_no: extractMemoNo(plain), issued_on: issued, closes_at: closes && (!issued || closes >= issued) ? closes : null,
    kind: guessKind(title), attachments: (o.attachments ?? []).slice(0, 5),
  };
}

/** The same page listed twice is one candidate (the canonical link decides); at most MAX_CANDIDATES, in the order of the page. */
export function dedupeCandidates(list: (NoticeCandidate | null)[]): NoticeCandidate[] {
  const seen = new Map<string, NoticeCandidate>();
  for (const c of list) {
    if (!c) continue;
    const key = canonicalUrl(c.url);
    if (!key || seen.has(key)) continue;
    seen.set(key, c);
    if (seen.size >= MAX_CANDIDATES) break;
  }
  return [...seen.values()];
}
