import { readFileSync } from "node:fs";
import { it } from "vitest";
import { AGENCIES } from "../../src/lib/demo-data";
import { heuristicDraft } from "../../src/lib/intake";
import { redactPii } from "../../src/lib/pii";
import { pickAgency } from "../../src/lib/store";
import { reply } from "../../src/lib/helper/chat";
import terms from "../../src/lib/category-terms.json";
import { buildGraph, routeText } from "../../scripts/lib/graph.mjs";

/**
 * WP C measurement: graph routing against today's keyword routing, on the same texts. No model and no network.
 * Run: npx vitest run --config vitest.graph.config.mts
 */
type Case = { id: string; lang: string; text: string; agency?: string; category?: string; split?: string };
const read = (f: string) => (JSON.parse(readFileSync(f, "utf8")) as { cases: Case[] }).cases;

const agencies = AGENCIES.map((a) => ({ key: a.id, name_en: a.nameEn, name_bn: a.nameBn, categories: a.categories, source: a.source, url: a.url, checked_at: a.checkedAt }));
const graph = buildGraph({ terms, agencies });
const office = (category: string) => pickAgency(AGENCIES, category).id;

const today = (text: string) => office(heuristicDraft(redactPii(text).text).category);
const viaGraph = (text: string) => routeText(graph, redactPii(text).text)[0]?.agency.key ?? office("other");

const pct = (n: number, d: number) => `${d ? ((100 * n) / d).toFixed(1) : "0.0"}% (${n}/${d})`;

function compare(title: string, cases: Case[]) {
  const truth = (c: Case) => c.agency ?? office(c.category!);
  const lines = [`### ${title}`, "", "| Set | Today | Graph |", "|---|---|---|"];
  for (const lang of ["all", "bn", "en", "banglish"]) {
    const set = lang === "all" ? cases : cases.filter((c) => c.lang === lang);
    if (set.length) lines.push(`| ${lang} | ${pct(set.filter((c) => today(c.text) === truth(c)).length, set.length)} | ${pct(set.filter((c) => viaGraph(c.text) === truth(c)).length, set.length)} |`);
  }
  const fixed = cases.filter((c) => today(c.text) !== truth(c) && viaGraph(c.text) === truth(c)).map((c) => c.id);
  const broken = cases.filter((c) => today(c.text) === truth(c) && viaGraph(c.text) !== truth(c)).map((c) => c.id);
  lines.push("", `Graph right where today is wrong: ${fixed.length} ${fixed.join(", ")}`, `Today right where graph is wrong: ${broken.length} ${broken.join(", ")}`, "");
  return lines.join("\n");
}

it("graph routing against today's routing", () => {
  const abuse = read("tests/ai/dataset.abuse.v1.json");
  const who = read("tests/ai/dataset.whohandles.v1.json");
  const names = AGENCIES.map((a) => [a.id, a.nameEn.split(" (")[0], a.nameBn.split(" (")[0]] as const);
  const helperNamesIt = who.filter((c) => {
    const said = JSON.stringify(reply({ messages: [{ role: "user", text: c.text }], lang: c.lang === "bn" ? "bn" : "en", page: "/", voice: false }, { signedIn: false, loginUrl: (p) => p }).blocks);
    const [, en, bn] = names.find(([id]) => id === c.agency)!;
    return said.includes(en) || said.includes(bn);
  }).length;
  const answered = who.filter((c) => routeText(graph, c.text).length > 0);
  console.log([
    compare("Report routing, development set (dataset v0)", read("tests/ai/dataset.v0.json")),
    compare("Attack texts, held out", abuse.filter((c) => c.split === "heldout")),
    compare("Attack texts, development", abuse.filter((c) => c.split === "dev")),
    compare("'Who handles this?' questions", who),
    `The helper today names the right office for ${pct(helperNamesIt, who.length)} of the questions.`,
    `The graph finds any office for ${pct(answered.length, who.length)}; right among those: ${pct(answered.filter((c) => viaGraph(c.text) === c.agency).length, answered.length)}.`,
  ].join("\n"));
});
