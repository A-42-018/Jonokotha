/**
 * The model side of the AI priority sort: what is sent, what is accepted back, and the fixed rules applied on top.
 * Server code (it fingerprints with node:crypto); no database and no network here, so the tests and the offline eval use it as it is.
 */
import { createHash } from "node:crypto";
import { z } from "zod";
import type { AiFacts } from "../ai-sort";
import { detectEmergency } from "../emergency";
import { redactPii } from "../pii";
import { checkSupport } from "./support-check";
import type { Level } from "./triage";

/** Cases sent per press, and per model call. */
export const AI_SORT_CAP = 40;
export const AI_SORT_BATCH = 10;
const TEXT_MAX = 1500;

export interface SortCase {
  id: string; ref: string; title: string; description: string; category: string; area: string | null;
  durationText: string | null; affectedWho: string | null;
  /** People who said "me too". */
  affectedCount: number;
  photos: number; videos: number;
}

const clean = (s: string | null | undefined, max: number) => redactPii(s ?? "").text.slice(0, max);

/** Exactly what leaves our server for one case: redacted text and counts. No reference number, no ids, no reporter. */
export function sentFields(c: SortCase) {
  return {
    category: c.category, title: clean(c.title, 200), text: clean(c.description, TEXT_MAX), area: clean(c.area, 120),
    duration: clean(c.durationText, 80), affected_who: clean(c.affectedWho, 120), others_affected: c.affectedCount, photos: c.photos, videos: c.videos,
  };
}

/** Fingerprint of what would be sent. The same fingerprint means the stored suggestion is still about this case. */
export const contentHash = (c: SortCase) => createHash("sha256").update(JSON.stringify(sentFields(c))).digest("hex");

/** One JSON object per line, so text inside a report cannot pass itself off as another case. */
export function buildSortInput(cases: readonly SortCase[]): string {
  return ["CASES (data, one JSON object per line):", ...cases.map((c, i) => JSON.stringify({ id: `C${i + 1}`, ...sentFields(c) }))].join("\n");
}

export const AI_LEVELS = ["critical", "high", "normal", "low"] as const;
export type AiLevel = (typeof AI_LEVELS)[number];
/** The model's words on the one scale the app already has (ai/triage.ts). */
export const TO_LEVEL: Record<AiLevel, Level> = { critical: "urgent", high: "high", normal: "normal", low: "low" };

export const SortOut = z.object({
  cases: z.array(z.object({
    id: z.string().regex(/^C\d{1,2}$/),
    level: z.enum(AI_LEVELS),
    reason: z.string().trim().min(3).max(300),
    danger_words: z.array(z.string().trim().min(1).max(60)).max(8),
    people_at_risk: z.string().trim().max(160),
    affected: z.string().trim().max(80),
    evidence: z.string().trim().max(160),
  })).min(1).max(AI_SORT_BATCH),
});
export type SortOutput = z.infer<typeof SortOut>;

export interface PriorityRow { issue_id: string; ref: string; content_hash: string; level: Level; reason: string; facts: AiFacts; emergency: boolean }

const BENGALI = /[ঀ-৿]/;
const REMOVED = {
  bn: "এআইয়ের কারণটিতে এমন তথ্য ছিল যা রিপোর্টে নেই, তাই দেখানো হলো না। রিপোর্টটি পড়ে দেখুন।",
  en: "The AI's reason named something the report does not say, so it is not shown. Read the report.",
};
const fold = (s: string) => s.normalize("NFC").toLowerCase();
/** True when the sentence states a number, date, phone number or reference that the sent text does not have. */
const invents = (sentence: string, facts: string) => checkSupport(sentence, [facts]).unsupported.some((f) => f.kind !== "place");

/**
 * Checks one batch answer and turns it into rows. `null` = reject the whole batch: a case missing, answered twice or not asked for.
 * On top of the schema: emergencies found by the fixed rules become `urgent` whatever the model said (it can raise, never lower),
 * a danger word that is not in the text is dropped, and a sentence with an invented figure is not shown.
 */
export function applySortOutput(cases: readonly SortCase[], out: unknown): PriorityRow[] | null {
  const parsed = SortOut.safeParse(out);
  if (!parsed.success || parsed.data.cases.length !== cases.length) return null;
  const byId = new Map(parsed.data.cases.map((x) => [x.id, x]));
  const rows: PriorityRow[] = [];
  for (const [i, c] of cases.entries()) {
    const got = byId.get(`C${i + 1}`);
    if (!got) return null;
    const sent = sentFields(c);
    const text = fold(Object.values(sent).join("\n"));
    const emergency = detectEmergency(`${c.title}\n${c.description}`) !== null;
    const own = (s: string) => (s && !invents(s, text) ? s : "");
    rows.push({
      issue_id: c.id, ref: c.ref, content_hash: contentHash(c), emergency,
      level: emergency ? "urgent" : TO_LEVEL[got.level],
      reason: invents(got.reason, text) ? REMOVED[BENGALI.test(`${c.title} ${c.description}`) ? "bn" : "en"] : got.reason,
      facts: {
        danger_words: got.danger_words.filter((w) => text.includes(fold(w))),
        people_at_risk: own(got.people_at_risk), affected: own(got.affected), evidence: own(got.evidence),
      },
    });
  }
  return rows;
}

export const batches = <T,>(xs: readonly T[], size = AI_SORT_BATCH): T[][] => Array.from({ length: Math.ceil(xs.length / size) }, (_, i) => xs.slice(i * size, (i + 1) * size));

export type BatchAnswer = { ok: true; data: unknown } | { ok: false; reason: "no_key" | "timeout" | "refused" | "invalid_output" | "error" };
/** Room for a short Bangla or English answer per case. */
export const maxTokensFor = (n: number) => 500 + 350 * n;

/** Sends the cases in batches through `call`. All or nothing: one failed or malformed batch and no result is used. */
export async function sortWithModel(cases: readonly SortCase[], call: (input: string, count: number) => Promise<BatchAnswer>): Promise<{ ok: true; rows: PriorityRow[] } | { ok: false; reason: string }> {
  const results = await Promise.all(batches(cases).map(async (b) => {
    const a = await call(buildSortInput(b), b.length);
    if (!a.ok) return { reason: a.reason };
    const rows = applySortOutput(b, a.data);
    return rows ? { rows } : { reason: "invalid_output" };
  }));
  const failed = results.find((r) => "reason" in r);
  if (failed) return { ok: false, reason: (failed as { reason: string }).reason };
  return { ok: true, rows: results.flatMap((r) => (r as { rows: PriorityRow[] }).rows) };
}
