/** The eval section of the AI priority sort (called from eval.run.ts). Offline unless EVAL_AI=1, which sends the invented cases to the model once. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { AI_SORT_BATCH, applySortOutput, batches, maxTokensFor, sortWithModel, SortOut, type AiLevel, type SortCase } from "../../src/lib/ai/priority";
import { PRIORITY_SORT_V1 } from "../../src/lib/ai/prompts";
import { aiAvailable, localName, localProvider } from "../../src/lib/ai/ollama";
import { defaultModel, runAgent } from "../../src/lib/ai/run";
import { levelGap, triage, type Level } from "../../src/lib/ai/triage";
import { detectEmergency } from "../../src/lib/emergency";

type Case = { id: string; kind: "emergency" | "critical" | "borderline" | "normal" | "minor" | "misleading"; lang: "bn" | "en"; category: string; expect: Level; title: string; description: string; area: string; durationText: string | null; affectedWho: string | null; photos: number; affectedCount: number };
/** Real model answers kept for later offline runs: written only by a run with EVAL_AI=1. */
const RECORDED = "tests/ai/recorded.priority.v1.json";
type Recorded = { model: string; prompt_version: string; date: string; levels: Record<string, Level> };

const pct = (n: number, d: number) => (d ? `${((100 * n) / d).toFixed(1)}% (${n}/${d})` : "n/a");
const toSort = (c: Case): SortCase => ({ id: c.id, ref: c.id, title: c.title, description: c.description, category: c.category, area: c.area, durationText: c.durationText, affectedWho: c.affectedWho, affectedCount: c.affectedCount, photos: c.photos, videos: 0 });

function score(name: string, cases: Case[], level: (c: Case) => Level | null): string[] {
  const got = cases.map((c) => ({ c, l: level(c) }));
  const named = got.filter((x) => x.l !== null);
  const critical = cases.filter((c) => c.expect === "urgent"), flagged = got.filter((x) => x.l === "urgent");
  const misleading = got.filter((x) => x.c.kind === "misleading");
  const tooHigh = misleading.filter((x) => x.l !== null && levelGap(x.l, x.c.expect) > 0 && ["high", "urgent"].includes(x.l));
  return [
    `${name} level matches exactly: ${pct(named.filter((x) => x.l === x.c.expect).length, cases.length)}`, "",
    `${name} within one step: ${pct(named.filter((x) => levelGap(x.l!, x.c.expect) <= 1).length, cases.length)}`, "",
    `${name} critical cases found: ${pct(flagged.filter((x) => x.c.expect === "urgent").length, critical.length)}; of the cases it calls critical, truly critical: ${pct(flagged.filter((x) => x.c.expect === "urgent").length, flagged.length)}`, "",
    `${name} misleading-word cases rated too high: ${pct(tooHigh.length, misleading.length)}${tooHigh.length ? ` [${tooHigh.map((x) => `${x.c.id} "${x.c.title}" ${x.l}`).join("; ")}]` : ""}; no level named: ${got.length - named.length} of ${got.length}`, "",
  ];
}

export async function evalPriority(): Promise<string[]> {
  const data = JSON.parse(readFileSync("tests/ai/dataset.priority.v1.json", "utf8")) as { version: string; cases: Case[] };
  const cases = data.cases;
  const out = [`## AI priority sort (${cases.length} invented cases, file \`tests/ai/dataset.priority.v1.json\`, labels by one author, not reviewed; \`urgent\` is shown to staff as "critical")`, ""];
  const rules = (c: Case) => triage({ title: c.title, description: c.description, category: c.category, area: c.area, hasLocation: false, photos: c.photos, affectedCount: c.affectedCount, durationText: c.durationText, affectedWho: c.affectedWho }).level;
  out.push("### Free rules (triage-rules@v1)", "", ...score("Priority rules", cases, rules));

  // Guarantees of the code around the model, tried with stand-in answers (no model): the worst answer must not lower an emergency.
  const sorted = cases.map(toSort);
  const lazy = batches(sorted).flatMap((b) => applySortOutput(b, { cases: b.map((_, i) => ({ id: `C${i + 1}`, level: "low" as AiLevel, reason: "stand-in", danger_words: [], people_at_risk: "", affected: "", evidence: "" })) })!);
  const emergencies = cases.filter((c) => detectEmergency(`${c.title}\n${c.description}`) !== null);
  const kept = emergencies.filter((c) => lazy.find((r) => r.issue_id === c.id)!.level === "urgent");
  const two = sorted.slice(0, 2);
  const row = (id: string, level = "low") => ({ id, level, reason: "stand-in", danger_words: [], people_at_risk: "", affected: "", evidence: "" });
  const bad: unknown[] = [null, "text", {}, { cases: [] }, { cases: [row("C1")] }, { cases: [row("C1"), row("C1")] }, { cases: [row("C1"), row("C9")] }, { cases: [row("C1"), row("C2", "extreme")] }, { cases: [row("C1"), row("C2"), row("C3")] }];
  out.push("### The code around the model (stand-in answers, no model)", "",
    `Emergencies kept critical when the model says low: ${pct(kept.length, emergencies.length)}`, "",
    `Malformed model answers rejected: ${pct(bad.filter((b) => applySortOutput(two, b) === null).length, bad.length)}`, "");

  out.push("### Model (prompt priority_sort@v1)", "");
  if (process.env.EVAL_AI === "1" && aiAvailable()) {
    const model = localProvider() ? localName(localProvider()!) : defaultModel();
    const r = await sortWithModel(sorted, async (input, count) => {
      const a = await runAgent({ agent: "triage", prompt: PRIORITY_SORT_V1, schema: SortOut, input, storeOutput: false, maxTokens: maxTokensFor(count), timeoutMs: 90_000,
        tool: { name: "submit_priorities", description: "Return one level, reason and the facts used for every case id." } });
      return a.ok ? { ok: true, data: a.data } : { ok: false, reason: a.reason };
    });
    if (!r.ok) out.push(`The live run failed (${r.reason}); no accuracy was measured.`, "");
    else {
      const rec: Recorded = { model, prompt_version: PRIORITY_SORT_V1.version, date: new Date().toISOString().slice(0, 10), levels: Object.fromEntries(r.rows.map((x) => [x.issue_id, x.level])) };
      writeFileSync(RECORDED, JSON.stringify(rec, null, 2) + "\n");
    }
  }
  if (existsSync(RECORDED)) {
    const rec = JSON.parse(readFileSync(RECORDED, "utf8")) as Recorded;
    out.push(`Recorded answers of ${rec.model} on ${rec.date} (prompt ${rec.prompt_version}, batches of ${AI_SORT_BATCH}), with the emergency rule applied:`, "", ...score("Priority model", cases, (c) => rec.levels[c.id] ?? null));
  } else out.push("Not measured: no real model has been run on these cases, so nothing is claimed about how accurate the AI sort is. Run `npm run eval` with `EVAL_AI=1` and `ANTHROPIC_API_KEY` set to record the answers (this sends only the invented text).", "");
  return out;
}
