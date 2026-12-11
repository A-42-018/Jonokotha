// Measures the context trimming the site helper does before it calls a model (docs/aibc/token-savings.md).
// No model and no network: the call is replaced by a stub that records what would have been sent.
import { readFileSync } from "node:fs";
import { it, vi } from "vitest";

const sent: string[] = [];
vi.mock("@/lib/ai/run", () => ({ runAgent: async (o: { input: string }) => { sent.push(o.input); return { ok: false, reason: "no_key", runId: null }; } }));

import { helperAi } from "@/lib/ai/helper";
import { KB } from "@/lib/helper/kb";
import type { Flags } from "@/lib/helper/navigate";

type Case = { lang: "bn" | "en" | "banglish"; text: string };
const questions = (JSON.parse(readFileSync("tests/ai/dataset.whohandles.v1.json", "utf8")) as { cases: Case[] }).cases;

it("context trimming", async () => {
  let trimmed = 0, whole = 0;
  for (const q of questions) {
    const lang = q.lang === "en" ? "en" : "bn";
    sent.length = 0;
    await helperAi(q.text, lang, "/", {} as Flags); // no optional features switched on
    trimmed += sent[0].length;
    // The same request with every entry of the site's own text, untrimmed, in place of the few that were picked.
    whole += sent[0].slice(0, sent[0].indexOf("ENTRIES:\n") + 9).length + KB.map((e, i) => `[${i}] ${e.title[lang]}: ${e.text[lang]}`).join("\n").length;
  }
  const n = questions.length;
  console.log(`Helper, ${n} questions: ${KB.length} entries in all. Sent on average ${Math.round(trimmed / n)} characters; with every entry it would be ${Math.round(whole / n)}. Saved ${(100 - (100 * trimmed) / whole).toFixed(1)}%.`);
});
