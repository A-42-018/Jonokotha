import { readFileSync, writeFileSync } from "node:fs";
import { it, vi } from "vitest";
import { helperAi } from "../../src/lib/ai/helper";
import { reply } from "../../src/lib/helper/chat";
import type { Flags } from "../../src/lib/helper/navigate";

/**
 * Does the knowledge graph make Dadu's answers better? The 24 "who deals with this?" questions, each answered twice by a real
 * model: without the office entry and with it. Costs money (48 model calls).
 * Run: EVAL_AI=1 ANTHROPIC_API_KEY=… ANTHROPIC_MODEL=… npx vitest run --config vitest.graph-helper.config.mts --disableConsoleIntercept
 * Set GRAPH_HELPER_JSON=path to keep every answer.
 */
const graph = vi.hoisted(() => ({ on: true }));
vi.mock("../../src/lib/helper/offices", async (original) => {
  const real = await original<typeof import("../../src/lib/helper/offices")>();
  return { officeEntry: (q: string, lang: "bn" | "en") => (graph.on ? real.officeEntry(q, lang) : null) };
});

type Case = { id: string; lang: "bn" | "en" | "banglish"; text: string; agency: string };
const cases = (JSON.parse(readFileSync("tests/ai/dataset.whohandles.v1.json", "utf8")) as { cases: Case[] }).cases;

const NAMES: Record<string, string> = {
  "ag-lged": "LGED|Local Government Engineering|এলজিইডি|স্থানীয় সরকার প্রকৌশল",
  "ag-wasa": "WASA|ওয়াসা",
  "ag-power": "DPDC|Power Distribution|ডিপিডিসি|পাওয়ার ডিস্ট্রিবিউশন",
  "ag-city": "City Corporation|সিটি কর্পোরেশন|সিটি করপোরেশন",
  "ag-edu": "Primary Education|প্রাথমিক শিক্ষা",
  "ag-police": "Metropolitan Police|DMP|মেট্রোপলিটন পুলিশ|ডিএমপি",
};
const named = (text: string) => Object.keys(NAMES).filter((k) => new RegExp(NAMES[k].normalize("NFC")).test(text.normalize("NFC")));
const WHERE = new RegExp("outside Dhaka|for Dhaka|in Dhaka|Dhaka only|elsewhere|ঢাকার (জন্য|বাইরে)|ঢাকায়|ঢাকা শহরে|অন্য (জায়গা|এলাকা)|অন্যত্র".normalize("NFC"), "i");
const saysWhere = (text: string) => WHERE.test(text.normalize("NFC"));

const flags: Flags = { consultations: false, commitments: false, priorities: false, budget: false, budgeting: false, openData: false, mpRecords: false, rti: false, assisted: false };

it.skipIf(!process.env.EVAL_AI)("helper answers with and without the graph", async () => {
  const rows: { id: string; lang: string; graph: boolean; expected: string; answered: boolean; offices: string[]; right: boolean; wrong: boolean; where: boolean; text: string }[] = [];
  for (const c of cases) {
    const lang = reply({ messages: [{ role: "user", text: c.text }], lang: c.lang === "bn" ? "bn" : "en", page: "/", voice: false }, { signedIn: true, loginUrl: (p) => p }).lang;
    for (const on of [false, true]) {
      graph.on = on;
      const out = await helperAi(c.text, lang, "/", flags);
      const text = out ? out.blocks.map((b) => (b.type === "text" ? b.text : "")).join(" ").trim() : "";
      const offices = named(text);
      rows.push({ id: c.id, lang: c.lang, graph: on, expected: c.agency, answered: !!out, offices, right: offices.includes(c.agency), wrong: offices.length > 0 && !offices.includes(c.agency), where: saysWhere(text), text });
    }
  }
  if (process.env.GRAPH_HELPER_JSON) writeFileSync(process.env.GRAPH_HELPER_JSON, JSON.stringify(rows, null, 1));
  for (const on of [false, true]) {
    const set = rows.filter((r) => r.graph === on);
    const n = (f: (r: (typeof rows)[number]) => boolean) => set.filter(f).length;
    const naming = set.filter((r) => r.offices.length);
    console.log(`${on ? "with graph   " : "without graph"}: answered ${n((r) => r.answered)}/24, right office ${n((r) => r.right)}/24, only a wrong office ${n((r) => r.wrong)}, no office ${n((r) => r.answered && !r.offices.length)}; of ${naming.length} naming an office, ${naming.filter((r) => r.where).length} said where it applies`);
    for (const l of ["en", "bn", "banglish"]) console.log(`   ${l}: right ${n((r) => r.lang === l && r.right)}/${n((r) => r.lang === l)}`);
    console.log(`   right: ${set.filter((r) => r.right).map((r) => r.id).join(" ")}`);
    console.log(`   wrong office: ${set.filter((r) => r.wrong).map((r) => r.id).join(" ")}`);
  }
});
