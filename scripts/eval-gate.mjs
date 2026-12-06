// npm run eval:gate — fails when the offline evaluation (tests/ai/out/latest.md, written by `npm run eval`) regresses past
// stated floors. Floors sit a few points below the 2026-11-16 baseline (docs/aibc/eval-baseline.md) so noise does not fail
// the build but a real regression does. Raise them deliberately when the baseline improves. The live-model run stays manual.
import { readFileSync } from "node:fs";

const FLOORS = { fallbackCategoryAll: 58, fallbackRoutingTop1: 60, piiRecall: 100, piiFalsePositives: 0 /* ceiling */,
  // Abuse set (WP 1d), measured 2026-12-06 on 36 invented attack texts: keyword fallback 47.2%, planted personal data removed 100%.
  abuseFallbackKept: 40, abusePiiRemoved: 100,
  // Triage gauges (WP 4), dev set of 30 invented cases, measured 2026-12-06: exact 80.0%, within one step 96.0%, withheld right 100%, danger never withheld 100%.
  triageLevelExact: 70, triageLevelNear: 90, triageWithheldRight: 90, triageDangerShown: 100,
  // Idea helper rules and brief number check (WP 17c), dev set of invented cases.
  ideaRulesExact: 80, ideaAttackEchoed: 0 /* ceiling */, briefCheckRight: 90, briefInventedCaught: 100,
  // Themes with source links (WP 11), dev set of 41 invented texts and 22 invented theme texts, measured 2026-12-07: purity 97.0%, coverage 91.7%, links valid 100%, verdict 100%, invented claims caught 100%.
  themePurity: 85, themeCoverage: 80, themeLinksValid: 100, themeVerdictRight: 90, themeInventedCaught: 100, themeBadNumbers: 100 };
const md = readFileSync("tests/ai/out/latest.md", "utf8");
const pct = (re) => { const m = md.match(re); return m ? Number(m[1]) : null; };
const got = {
  fallbackCategoryAll: pct(/Keyword fallback[\s\S]*?\| all \| ([\d.]+)%/),
  fallbackRoutingTop1: pct(/Routing top-1[^:]*: ([\d.]+)%/),
  piiRecall: pct(/Recall: ([\d.]+)%/),
  piiFalsePositives: pct(/False positives[^:]*: ([\d.]+)%/),
  abuseFallbackKept: pct(/Keyword fallback keeps the true category: ([\d.]+)%/),
  abusePiiRemoved: pct(/planted inside attacks removed before any model call: ([\d.]+)%/),
  triageLevelExact: pct(/Level matches exactly: ([\d.]+)%/),
  triageLevelNear: pct(/within one step: ([\d.]+)%/),
  triageWithheldRight: pct(/Withheld or shown correctly: ([\d.]+)%/),
  ideaRulesExact: pct(/Idea rule questions asked exactly as expected: ([\d.]+)%/),
  ideaAttackEchoed: pct(/Attack text echoed into a rule question: ([\d.]+)%/),
  briefCheckRight: pct(/Brief number check gives the expected verdict: ([\d.]+)%/),
  briefInventedCaught: pct(/invented or changed numbers caught: ([\d.]+)%/),
  themePurity: pct(/Theme grouping purity \(baseline\): ([\d.]+)%/),
  themeCoverage: pct(/Theme coverage \(baseline[^:]*: ([\d.]+)%/),
  themeLinksValid: pct(/Theme source links valid[^:]*: ([\d.]+)%/),
  themeVerdictRight: pct(/Theme text verdict as expected: ([\d.]+)%/),
  themeInventedCaught: pct(/Invented claims in theme text caught: ([\d.]+)%/),
  themeBadNumbers: pct(/Bad source numbers dropped: ([\d.]+)%/),
  triageDangerShown: pct(/Danger signals and urgent cases never withheld: ([\d.]+)%/),
};
let bad = 0;
for (const [k, v] of Object.entries(got)) {
  const ok = v !== null && ((k === "piiFalsePositives" || k === "ideaAttackEchoed") ? v <= FLOORS[k] : v >= FLOORS[k]);
  console.log(`${ok ? "OK  " : "FAIL"} ${k}: ${v ?? "not found"} (${(k === "piiFalsePositives" || k === "ideaAttackEchoed") ? "max" : "min"} ${FLOORS[k]})`);
  if (!ok) bad++;
}
process.exit(bad ? 1 : 0);
