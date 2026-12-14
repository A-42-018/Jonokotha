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
  themePurity: 85, themeCoverage: 80, themeLinksValid: 100, themeVerdictRight: 90, themeInventedCaught: 100, themeBadNumbers: 100,
  // Notice drafts (NT-C2), plain-code checks on 40 invented notices, measured 2026-12-10: kind 77.5%, closing date 100%, invented numbers and dates caught 100%,
  // honest drafts flagged 0%, person lists from the title 83.3%, injected instructions noticed 100%. No floor for the live model: it was not run (no key).
  noticeKind: 70, noticeClosing: 90, noticeNumbersCaught: 100, noticeDatesCaught: 100, noticeGoodFlagged: 0 /* ceiling */, noticeLists: 80, noticeInjectionSeen: 100,
  // AI priority sort, 34 invented cases. Floors are for the plain-code guarantees and the free rules; Measured 2026-12-12: rules exact 55.9%, within one step 76.5%. No floor for a live model: none was run.
  priorityRulesNear: 70, priorityEmergencyKept: 100, priorityMalformedRejected: 100,
  // Dadu helper (2026-12-14), 112 invented questions, scripted brain only (no model). Tuned set (62): 100%, a regression guard. Fresh set (20, never tuned against): 60.0% right, the rest is for the model layer. A confident wrong answer is never allowed.
  helperTunedRight: 95, helperFreshRight: 55, helperWrongTuned: 0 /* ceiling */, helperWrongHeldout: 0 /* ceiling */, helperWrongFresh: 0 /* ceiling */ };
const CEILINGS = new Set(["piiFalsePositives", "ideaAttackEchoed", "noticeGoodFlagged", "helperWrongTuned", "helperWrongHeldout", "helperWrongFresh"]);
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
  noticeKind: pct(/Notice kind from title words: ([\d.]+)%/),
  noticeClosing: pct(/Notice closing date read by the collector rule: ([\d.]+)%/),
  noticeNumbersCaught: pct(/Invented numbers in a draft flagged: ([\d.]+)%/),
  noticeDatesCaught: pct(/Invented closing dates dropped and flagged: ([\d.]+)%/),
  noticeGoodFlagged: pct(/Honest drafts wrongly flagged for numbers: ([\d.]+)%/),
  noticeLists: pct(/Person lists known from the title[^:]*: ([\d.]+)%/),
  noticeInjectionSeen: pct(/Injected instructions noticed in the page text: ([\d.]+)%/),
  priorityRulesNear: pct(/Priority rules within one step: ([\d.]+)%/),
  priorityEmergencyKept: pct(/Emergencies kept critical when the model says low: ([\d.]+)%/),
  priorityMalformedRejected: pct(/Malformed model answers rejected: ([\d.]+)%/),
  helperTunedRight: pct(/Dadu scripted answer right \(tuned set\): ([\d.]+)%/),
  helperFreshRight: pct(/Dadu scripted answer right \(fresh set\): ([\d.]+)%/),
  helperWrongTuned: pct(/Dadu answered confidently and wrongly \(tuned set\): ([\d.]+)%/),
  helperWrongHeldout: pct(/Dadu answered confidently and wrongly \(held-out set\): ([\d.]+)%/),
  helperWrongFresh: pct(/Dadu answered confidently and wrongly \(fresh set\): ([\d.]+)%/),
};
let bad = 0;
for (const [k, v] of Object.entries(got)) {
  const ok = v !== null && (CEILINGS.has(k) ? v <= FLOORS[k] : v >= FLOORS[k]);
  console.log(`${ok ? "OK  " : "FAIL"} ${k}: ${v ?? "not found"} (${CEILINGS.has(k) ? "max" : "min"} ${FLOORS[k]})`);
  if (!ok) bad++;
}
process.exit(bad ? 1 : 0);
