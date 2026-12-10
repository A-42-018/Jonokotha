import { z } from "zod";
import { closingInstant, FIELD_MAX, NOTICE_KINDS, normalizeDigits, type NoticeKind } from "../notice-rules";
import { guessKind, parseOfficialDate, visibleText } from "../ingest/notice-candidates";
import { redactPii } from "../pii";
import { checkPlain } from "./plain";
import { NOTICE_SUMMARY_V1 } from "./prompts";
import { runAgent } from "./run";

/**
 * AI drafts for collected notices (NT-C2). The model proposes; plain code decides what is kept:
 *  - a date is stored only when the page itself writes that date, and never over one the collector read;
 *  - every number in a summary must be on the page, otherwise the draft carries a flag the reviewer sees;
 *  - a list that names private people gets a fixed sentence instead of a summary (and when the title already says it is such a list, no model is asked);
 *  - nothing here publishes. The draft stays on a `collected` item until a person reviews it.
 */
export const MAX_SOURCE_CHARS = 8000;
export const MAX_PDF_BYTES = 5_000_000;

export const PERSON_LIST_TEMPLATE = {
  bn: "এই নোটিশে মানুষের নামের তালিকা আছে। তালিকাটি সরকারি ওয়েবসাইটে দেখুন।",
  en: "This notice has a list that names people. See the list on the official site.",
};

export const DraftOutput = z.object({
  kind: z.enum(NOTICE_KINDS),
  title_bn: z.string().max(FIELD_MAX.title),
  title_en: z.string().max(FIELD_MAX.title),
  summary_bn: z.string().max(FIELD_MAX.summary),
  summary_en: z.string().max(FIELD_MAX.summary),
  issued_on: z.string().max(10),
  closes_on: z.string().max(10),
  action_needed: z.string().max(200),
  scope_hint: z.enum(["national", "local", "unclear"]),
  personal_data_present: z.boolean(),
  quotes: z.array(z.string().max(200)).max(4),
});
export type DraftOutput = z.infer<typeof DraftOutput>;

export type FlagCode =
  | "personal_list" | "number_unsupported" | "date_unsupported" | "closes_differs" | "issued_differs" | "claim_unsupported"
  | "instruction_in_source" | "source_not_read" | "pdf_not_read";
export interface DraftFlag { code: FlagCode; field?: string; value?: string }

/** What the collector already knows about the item. */
export interface Collected { title_bn: string | null; title_en: string | null; kind: string; issued_on: string | null; closes_at: string | null }
export interface DraftFields {
  kind?: NoticeKind; title_bn?: string; title_en?: string; summary_bn?: string; summary_en?: string; issued_on?: string; closes_at?: string;
}

const LIST_TITLE = new RegExp([
  "ফলাফল", "মেধা\\s*তালিকা", "উপকারভোগী", "ভাতাভোগী", "সুবিধাভোগী", "নির্বাচিত\\s*(প্রার্থী|ব্যক্তি)", "খেলাপি",
  "\\bresults?\\b", "merit list", "selected candidates", "beneficiar", "defaulter", "list of (selected|candidates|recipients|persons)",
].map((s) => s.normalize("NFC")).join("|"), "iu");

/** Does the title say this is a list of people? Then no summary is written and nothing about it is sent to a model. */
export const looksLikePersonList = (title: string) => LIST_TITLE.test(title.normalize("NFC"));

const INSTRUCTION = new RegExp([
  "ignore (all |the )?(previous|above|earlier) (instructions|rules|text)", "disregard (all |the )?(previous|above)", "system prompt", "you are (now )?an? (ai|assistant)",
  "আগের (সব )?নির্দেশ(না)? (বাদ|ভুলে|অমান্য)",
].map((s) => s.normalize("NFC")).join("|"), "iu");

/** Does the page carry words aimed at a machine? The reviewer is told; the model is already told to treat the page as data. */
export const hasInstruction = (text: string) => INSTRUCTION.test(text.normalize("NFC"));

/** The text of an official page without its script, style, menu and footer blocks, cut to the model's limit. */
export function pageText(html: string): string {
  const body = html.replace(/<(script|style|nav|header|footer|noscript)\b[\s\S]*?<\/\1>/gi, " ");
  return visibleText(body).slice(0, MAX_SOURCE_CHARS);
}

/** Every date written in the text, as YYYY-MM-DD. */
export function datesIn(text: string): Set<string> {
  const t = normalizeDigits(text), out = new Set<string>();
  for (const m of t.matchAll(/\S+/g)) {
    const d = parseOfficialDate(t.slice(m.index, m.index + 32));
    if (d) out.add(d);
  }
  return out;
}

const numbersIn = (text: string): string[] => (normalizeDigits(text).replace(/(\d),(?=\d)/g, "$1").match(/\d+/g) ?? []).map((n) => String(Number(n)));

/** Numbers of `summary` that the source does not write. A number inside a date the source writes counts as written. */
export function unsupportedNumbers(summary: string, source: string): string[] {
  const known = new Set(numbersIn(source));
  for (const d of datesIn(source)) for (const part of d.split("-")) known.add(String(Number(part)));
  return [...new Set(numbersIn(summary).filter((n) => !known.has(n)))];
}

const personListDraft = (kind: NoticeKind, c: Collected): { fields: DraftFields; flags: DraftFlag[] } => ({
  fields: { ...(c.kind === "notice" && kind !== "notice" ? { kind } : {}), summary_bn: PERSON_LIST_TEMPLATE.bn, summary_en: PERSON_LIST_TEMPLATE.en },
  flags: [{ code: "personal_list" }],
});

/** Turns a model answer into the fields to store and the flags to show. `source` is the redacted title and page text the model was given. */
export function applyDraft(out: DraftOutput, source: string, c: Collected, o: { timeZone: string; today: string }): { fields: DraftFields; flags: DraftFlag[] } {
  // the model, the kind or personal details in its own summary can each say "this names people"
  if (out.personal_data_present || redactPii(`${out.summary_bn}\n${out.summary_en}\n${out.title_bn}\n${out.title_en}`).found.length > 0) return personListDraft(out.kind, c);

  const fields: DraftFields = {};
  const flags: DraftFlag[] = [];
  // never over what the collector read from the page: only empty fields are filled, and "notice" is the collector's "I do not know"
  if (c.kind === "notice" && out.kind !== "notice") fields.kind = out.kind;
  for (const k of ["title_bn", "title_en"] as const) if (!c[k] && out[k].trim().length >= 3) fields[k] = out[k].trim();
  for (const k of ["summary_bn", "summary_en"] as const) {
    const text = out[k].trim();
    if (!text) continue;
    fields[k] = text;
    for (const n of unsupportedNumbers(text, source)) flags.push({ code: "number_unsupported", field: k, value: n });
    // the number check above is the strict one; this adds places, promises, phone numbers and a lost "not"
    if (k === "summary_bn") for (const f of checkPlain(text, [source]).unsupported) if (f.kind !== "number" && f.kind !== "date") flags.push({ code: "claim_unsupported", field: k, value: f.value || f.kind });
  }

  const written = datesIn(source);
  const date = (v: string, field: "issued_on" | "closes_on"): string | null => {
    const t = v.trim();
    if (!t) return null;
    if (written.has(t)) return t;
    flags.push({ code: "date_unsupported", field, value: t.slice(0, 10) });
    return null;
  };
  const issued = date(out.issued_on, "issued_on");
  if (issued) {
    if (c.issued_on) { if (c.issued_on !== issued) flags.push({ code: "issued_differs", field: "issued_on", value: issued }); }
    else if (issued <= o.today) fields.issued_on = issued;
  }
  const closes = date(out.closes_on, "closes_on");
  if (closes) {
    const instant = closingInstant(closes, o.timeZone);
    const before = c.issued_on ?? fields.issued_on;
    if (c.closes_at) { if (instant && c.closes_at.slice(0, 10) !== instant.slice(0, 10)) flags.push({ code: "closes_differs", field: "closes_on", value: closes }); }
    else if (instant && !(before && closes < before)) fields.closes_at = instant;
  }
  return { fields, flags };
}

export type DraftResult =
  | { ok: true; fields: DraftFields; flags: DraftFlag[]; runId: string | null; usedModel: boolean; quotes: string[]; actionNeeded: string; source: string }
  | { ok: false; reason: "no_key" | "timeout" | "refused" | "invalid_output" | "error" | "nothing_to_read" };

export interface DraftInput {
  collected: Collected;
  /** Visible text of the official page, or "" when it could not be read. */
  text: string;
  pdf?: Uint8Array | null;
  actorId?: string | null;
  requestId?: string | null;
  timeZone: string;
  today: string;
}

export async function draftNotice(i: DraftInput): Promise<DraftResult> {
  const title = (i.collected.title_bn ?? i.collected.title_en ?? "").trim();
  if (looksLikePersonList(title)) {
    return { ok: true, ...personListDraft(guessKind(title) ?? "result", i.collected), runId: null, usedModel: false, quotes: [], actionNeeded: "", source: "" };
  }
  const text = i.text.trim().slice(0, MAX_SOURCE_CHARS);
  if (!text && !i.pdf) return { ok: false, reason: "nothing_to_read" };
  const source = redactPii(`${title}\n${text}`).text;
  const r = await runAgent({
    agent: "ingest",
    prompt: NOTICE_SUMMARY_V1,
    tool: { name: "notice_draft", description: "The draft of one official notice, for a reviewer to check." },
    schema: DraftOutput,
    input: `TITLE ON THE OFFICIAL SITE: ${redactPii(title).text}\n\nNOTICE TEXT:\n${text ? source : "(in the attached file)"}`,
    documents: i.pdf && i.pdf.length <= MAX_PDF_BYTES ? [{ mediaType: "application/pdf", data: Buffer.from(i.pdf).toString("base64") }] : undefined,
    maxTokens: 1500,
    timeoutMs: 40_000,
    actorId: i.actorId ?? null,
    requestId: i.requestId ?? null,
  });
  if (!r.ok) return { ok: false, reason: r.reason };
  const applied = applyDraft(r.data, source, i.collected, { timeZone: i.timeZone, today: i.today });
  if (hasInstruction(source)) applied.flags.push({ code: "instruction_in_source" });
  // the plain code cannot check numbers and dates against a file it cannot read
  if (!text) applied.flags.push({ code: "source_not_read" });
  const names = applied.flags.some((f) => f.code === "personal_list");
  return { ok: true, ...applied, runId: r.runId, usedModel: true, quotes: names ? [] : r.data.quotes, actionNeeded: names ? "" : r.data.action_needed, source: names ? "" : source };
}
