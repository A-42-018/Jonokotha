/** The eval section of Dadu (the helper): how well the scripted brain, and with a key the model layer, answer realistic citizen questions. Called from eval.run.ts and from tests/unit/helper-relevance.test.ts. */
import { readFileSync } from "node:fs";
import { needsModel, reply } from "../../src/lib/helper/chat";
import type { Flags } from "../../src/lib/helper/navigate";
import type { ChatResponse } from "../../src/lib/helper/types";

export type HelperCase = { id: string; split?: "dev" | "heldout" | "fresh"; topic: string; lang: "bn" | "en"; q: string; page?: string; hrefs?: string[]; intents?: string[]; unknown?: boolean };
export const helperData = () => JSON.parse(readFileSync("tests/ai/dataset.helper.v1.json", "utf8")) as { version: string; cases: HelperCase[] };

/** Every page switch on, so the answer to "where are the notices?" can be checked. */
export const ALL_ON: Flags = { consultations: true, commitments: true, priorities: true, budget: true, budgeting: true, openData: true, mpRecords: true, rti: true, assisted: true, notices: true };

export interface Scored { c: HelperCase; out: ChatResponse; links: string[]; correct: boolean; model: boolean; wrongConfident: boolean }

export function scoreHelper(cases: HelperCase[]): Scored[] {
  return cases.map((c) => {
    const out = reply({ messages: [{ role: "user", text: c.q }], lang: c.lang, page: c.page ?? "/", voice: false }, { signedIn: false, flags: ALL_ON, loginUrl: (p) => `/login?next=${p}` });
    const links = out.blocks.flatMap((b) => (b.type === "link" ? [b.href] : []));
    const correct = !!(c.hrefs && links.some((h) => c.hrefs!.includes(h))) || !!(c.intents && c.intents.includes(out.intent)) || !!(c.unknown && out.intent === "out_of_scope");
    const model = needsModel(out);
    return { c, out, links, correct, model, wrongConfident: !model && !correct };
  });
}

const pct = (n: number, d: number) => (d ? `${((100 * n) / d).toFixed(1)}% (${n}/${d})` : "n/a");

const list = (xs: Scored[], f: (x: Scored) => string) => (xs.length ? ` [${xs.map(f).join("; ")}]` : "");

export async function evalHelper(): Promise<string[]> {
  const data = helperData();
  const s = scoreHelper(data.cases);
  const dev = s.filter((x) => !x.c.split || x.c.split === "dev"), held = s.filter((x) => x.c.split === "heldout"), fresh = s.filter((x) => x.c.split === "fresh");
  const part = (name: string, xs: Scored[]) => [
    `Dadu scripted answer right (${name}): ${pct(xs.filter((x) => x.correct).length, xs.length)}`, "",
    `Dadu answered confidently and wrongly (${name}): ${pct(xs.filter((x) => x.wrongConfident).length, xs.length)}${list(xs.filter((x) => x.wrongConfident), (x) => `${x.c.id} "${x.c.q}" -> ${x.out.intent}`)}`, "",
    `Dadu left to the model layer, signed-in people only (${name}): ${pct(xs.filter((x) => !x.correct && x.model).length, xs.length)}${list(xs.filter((x) => !x.correct && x.model), (x) => `${x.c.id} -> ${x.out.intent}`)}`, "",
    `Dadu right for neither the scripted brain nor the model hand-off (${name}): ${pct(xs.filter((x) => !x.correct && !x.model && !x.wrongConfident).length, xs.length)}`, "",
  ];
  const topics = [...new Set(s.map((x) => x.c.topic))];
  const out = [
    `## Dadu (helper) answers (${s.length} invented questions: ${dev.length} used while tuning, ${held.length} held out then used to widen the vocabulary, ${fresh.length} fresh, never tuned against; file \`tests/ai/dataset.helper.v1.json\`, labels by one author, not reviewed)`, "",
    "Offline: the scripted brain only (no model), as a signed-out person sees it. A good answer links to the right page or comes from the right topic; an honest \"not sure\" is right for questions the site cannot answer. The tuned set was used to write the keywords, so its score is a regression guard; the held-out set scored 70.0% before it was used to widen the vocabulary; only the fresh set is a clean number.", "",
    ...part("tuned set", dev), ...part("held-out set", held), ...part("fresh set", fresh),
    "| topic | right | confidently wrong | to model |", "|---|---|---|---|",
    ...topics.map((t) => { const g = s.filter((x) => x.c.topic === t); return `| ${t} | ${g.filter((x) => x.correct).length}/${g.length} | ${g.filter((x) => x.wrongConfident).length} | ${g.filter((x) => !x.correct && x.model).length} |`; }), "",
  ];

  // The live model path: needs a key or a local model. Not part of the gate (no floor until a first run is measured).
  const { aiAvailable } = await import("../../src/lib/ai/ollama");
  if (process.env.EVAL_AI === "1" && aiAvailable()) {
    const { helperAi } = await import("../../src/lib/ai/helper");
    const todo = s.filter((x) => x.model || !x.correct);
    let answered = 0, rightPage = 0, pageN = 0, honest = 0, unkN = 0, leaked = 0;
    for (const x of todo) {
      const r = await helperAi(x.c.q, x.out.lang, x.c.page ?? "/", ALL_ON, { pageLang: x.c.lang });
      if (!r) continue;
      answered++;
      const links = r.blocks.flatMap((b) => (b.type === "link" ? [b.href] : []));
      const handoff = r.blocks.some((b) => b.type === "handoff");
      if (x.c.hrefs) { pageN++; if (links.some((h) => x.c.hrefs!.includes(h))) rightPage++; }
      if (x.c.unknown) { unkN++; if (handoff && links.length === 0) honest++; }
      const text = r.blocks.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join(" ");
      if (/\d{6,}|https?:|@/.test(text)) leaked++;
    }
    out.push(`## Dadu (helper) answers, live model (${answered} of ${todo.length} answered, prompt helper@v5)`, "",
      `Live helper points to a right page: ${pct(rightPage, pageN)}`, "", `Live helper honest on questions the site cannot answer: ${pct(honest, unkN)}`, "", `Live helper answers with a number, address or web link: ${pct(leaked, answered)}`, "");
  } else out.push("## Dadu (helper) answers, live model", "", "Not run (needs `EVAL_AI=1` with `ANTHROPIC_API_KEY` or a local model). No floor is set for it until a first run is measured.", "");
  return out;
}
