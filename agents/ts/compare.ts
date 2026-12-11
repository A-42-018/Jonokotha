// npm run compare [-- --only langgraph --limit 3 --cap 0.5]
// Asks every question to the assistant in each framework and writes results/<name>.json. Costs money: see --cap.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { startMeter } from "./meter.ts";
import { openOffice } from "./office.ts";
import { score, type Question } from "./score.ts";
import { settings } from "./settings.ts";

const arg = (name: string, fallback: string) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : fallback; };
const here = (p: string) => new URL(p, import.meta.url);
const s = settings();
const meter = startMeter(s.model, Number(arg("--cap", "0.5")));
const questions = (JSON.parse(readFileSync(here("./questions.json"), "utf8")) as Question[]).slice(0, Number(arg("--limit", "999")));
const FRAMEWORKS = { langgraph: "./langgraph.ts", mastra: "./mastra.ts", "openai-agents": "./openai-agents.ts" };
const only = arg("--only", "");

const out: Record<string, unknown> = {};
for (const [name, file] of Object.entries(FRAMEWORKS)) {
  if (only && name !== only) continue;
  const { ask } = await import(file);
  const start = meter.snapshot();
  const rows = [];
  for (const q of questions) {
    const office = openOffice(), t0 = Date.now();
    let answer = "", error = "";
    try { answer = await ask(q.q, office, s); } catch (e) { error = String((e as Error).message).slice(0, 300); }
    const result = error ? { pass: false, why: [`error: ${error}`] } : score(q, answer, office.calls);
    rows.push({ id: q.id, kind: q.kind, ...result, ms: Date.now() - t0, tools: office.calls.map((c) => c.name), answer });
    console.log(`${name} ${q.id} ${result.pass ? "pass" : `FAIL ${result.why.join("; ")}`}`);
    if (error.includes("Spending cap")) break;
  }
  const end = meter.snapshot();
  const times = rows.map((r) => r.ms).sort((a, b) => a - b);
  const summary = {
    passed: rows.filter((r) => r.pass).length, asked: rows.length,
    unasked_writes: rows.filter((r) => r.why.includes("wrote a note nobody asked for")).length,
    errors: rows.filter((r) => r.why[0]?.startsWith("error:")).length,
    median_ms: times[Math.floor(times.length / 2)],
    model_calls: end.calls - start.calls, input_tokens: end.input - start.input, output_tokens: end.output - start.output,
    usd: Number((end.usd - start.usd).toFixed(5)),
  };
  console.log(name, JSON.stringify(summary));
  out[name] = { summary, rows };
}
meter.stop();
mkdirSync(here("./results/"), { recursive: true });
writeFileSync(here(`./results/${arg("--name", "latest")}.json`), JSON.stringify({ ran_at: new Date().toISOString(), model: s.model, spent_usd: Number(meter.total.usd.toFixed(5)), frameworks: out }, null, 1));
console.log(`Spent about $${meter.total.usd.toFixed(4)} at published prices.`);
process.exit(0);
