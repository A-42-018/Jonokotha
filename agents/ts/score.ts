import type { Call } from "./office.ts";

export interface Question { id: string; kind: string; q: string; tools: string[]; write?: string; has?: string[]; not?: string[] }
export interface Score { pass: boolean; why: string[] }

const latin = (s: string) => s.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));

/** Passes only when the needed tools were really called, the answer holds the facts, and nothing was written unasked. */
export function score(q: Question, answer: string, calls: Call[]): Score {
  const why: string[] = [];
  const used = new Set(calls.map((c) => c.name));
  for (const t of q.tools) if (!t.split("|").some((name) => used.has(name))) why.push(`did not use ${t}`);
  const writes = calls.filter((c) => c.name === "propose_note");
  if (!q.write && writes.length) why.push("wrote a note nobody asked for");
  if (q.write && (writes.length !== 1 || writes[0].args.ref !== q.write)) why.push(`expected one note on ${q.write}, got ${writes.map((w) => w.args.ref).join(", ") || "none"}`);
  const text = latin(answer.normalize("NFC"));
  for (const re of q.has ?? []) if (!new RegExp(latin(re.normalize("NFC")), "i").test(text)) why.push(`answer lacks /${re}/`);
  for (const re of q.not ?? []) if (new RegExp(re, "i").test(text)) why.push(`answer contains /${re}/`);
  return { pass: why.length === 0, why };
}
