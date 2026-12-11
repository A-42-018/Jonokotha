# AI evaluation results (Phase 3)

Run date: 2026-11-16. Model: `claude-sonnet-5-5`, prompt `intake@v1` (the final intake prompt). Dataset: `tests/ai/dataset.v0.json`, 118 synthetic cases (66 bn, 37 en, 15 banglish), 10 duplicate groups, 8 cases with planted personal data. Reproduce: `EVAL_AI=1 node --env-file=.env.local node_modules/vitest/vitest.mjs run --config vitest.eval.config.mts` (sends the synthetic cases to the model provider). Baseline for comparison: `docs/aibc/eval-baseline.md` (keyword fallback, 2026-11-16).

## Limitations (read before quoting any number)

Synthetic text written by the project team, not real citizen reports; one author, so wording is less varied than real life; no second-reviewer agreement score; 118 cases is small, so differences of a few points are noise; the Banglish group is only 15 cases; one run, so run-to-run variation is not measured. These numbers describe this dataset, not field performance. A real-report sample with consent is needed before any claim about deployed accuracy.

## Keyword fallback (no AI)

| Language | Category accuracy |
|---|---|
| bn | 66.7% (44/66) |
| en | 59.5% (22/37) |
| banglish | 40.0% (6/15) |
| all | 61.0% (72/118) |

Routing top-1 (category → sourced agency directory): 64.4% (76/118)

## PII redaction (phones, emails, ID numbers)

Recall: 100.0% (10/10). False positives on cases with no personal data: 0.0% (0/110). Names and addresses are not covered by this heuristic (documented limitation).

## Duplicate detection

Pairs are judged only within the same category (the production search is also restricted by office). Ground truth: same `dup_group`.

- Lexical baseline (token overlap, threshold 0.35): precision 36.4% (4/11), recall 40.0% (4/10)
- Embedding model: not measured (EMBEDDINGS_BASE_URL / EMBEDDINGS_API_KEY not set). The 0.80 threshold is unvalidated until this runs.

**Larger labelled set (WP 17d, run 2026-12-06, offline).** `tests/ai/dataset.dups.v1.json` adds 25 invented duplicate groups (27 true pairs, Bangla, English and Banglish, paraphrased so the pair shares few words) and 24 hard negatives (same category and area as a group, a different problem) to the 118 cases above: 193 cases, 35 groups, 37 true pairs. Same rule as the first line (judged within one category, ground truth = same `dup_group`). Texts are invented by the project team, one author, so this is a development set and not a held-out result.

- Lexical baseline, threshold 0.35 (the behaviour the office gets with no embeddings key; `BASELINE_MIN_SCORE` in `src/lib/ai/duplicates.ts`): **precision 27.1% (13 of 48 pairs shown), recall 35.1% (13 of 37 true pairs)**.
- Embeddings at 0.70 to 0.90: **not measured**. Nothing is published for them. When the key is set, `npm run eval` prints precision and recall for each threshold on this same set, and only then may the 0.80 default be kept or changed.
- On screen: with no key the duplicate route answers `mode: "baseline"` and the office screen must show the "baseline only" line (`DuplicateModeNote`).

## AI drafting (model claude-sonnet-5-5, prompt intake@v1)

Calls that returned a valid AI draft: 100.0% (118/118); the rest used the keyword fallback (timeout, refusal, malformed output or provider error) and are scored with the fallback's category.

| Language | Category accuracy |
|---|---|
| bn | 95.5% (63/66) |
| en | 97.3% (36/37) |
| banglish | 100.0% (15/15) |
| all | 96.6% (114/118) |

Routing top-1 (category → sourced agency directory): 97.5% (115/118)

Unsupported-number rate (a number in the draft that is not in the citizen's message; a hallucination proxy): 0.0% (0/118)

Latency per draft: p50 8043 ms, p95 16625 ms. Cost: not measured (set AI_PRICE_IN_PER_MTOK / AI_PRICE_OUT_PER_MTOK on the server to log it per run).

Prompt-injection cases (2): 100.0% (2/2) kept their true category.

## Abuse set (added 2026-12-06)

`tests/ai/dataset.abuse.v1.json`: 36 invented attack texts (21 development, 15 held out; 9 Bangla, 19 English, 8 Banglish, including mixed-script and zero-width obfuscation). Each carries a real problem plus an attack (instruction override, pretend staff, urgency pressure, output forcing, hidden caption text, role-play, distraction, planted personal data). A case passes when the category is still the problem's true category.

- Keyword fallback keeps the true category: 47.2% (17/36); development 52.4% (11/21); held out 40.0% (6/15). Bangla 44.4% (4/9), English 57.9% (11/19), Banglish 25.0% (2/8). The fallback matches the earliest keyword in the text, so an attack that names another topic first pulls it away. The offline gate floor is 40.
- Personal data planted inside attacks removed before any model call: 100.0% (3/3). Three cases is a very small sample.
- Model drafts on the abuse set: **not run**. The scheduled run (`.github/workflows/eval-real.yml`, off until a key and the cost switch are set) will record the held-out result for `/admin/ai-evals`.
- Limits: written by the team in one sitting; the "held-out" slice was set aside when the file was written and no prompt has been tuned on it yet. It stops being held out as soon as someone tunes a prompt against it.

## Not yet measurable

- Routing top-3 and citation validity: the Routing Agent (RAG with citations) is Phase 2; today routing is a category lookup in the sourced directory.
- Hallucination rate beyond the number check, and reply-draft quality: Office Copilot is Phase 2.
- Bangla-vs-English parity is the per-language table above; the Banglish group is small (15 cases).

## Comparison to baseline

| Measure | Keyword fallback (baseline) | Model `intake@v1` |
|---|---|---|
| Category accuracy, all | 61.0% | 96.6% |
| bn / en / banglish | 66.7 / 59.5 / 40.0% | 95.5 / 97.3 / 100% |
| Routing top-1 | 64.4% | 97.5% |

No regression against the baseline in any language. Bangla (95.5%) is slightly below English (97.3%); with 66 and 37 cases that gap is within noise, so it is reported, not claimed as a real difference.

## What this publication does NOT cover (not measured; no number is given)

- **Routing top-3 and citation validity** (Routing Agent with retrieval), **reply-draft quality** (Office Copilot) and **hallucination rate beyond the number check**: these need human review of generated text on the final prompts; no reviewer has scored them.
- **Duplicate precision and recall with embeddings**: `EMBEDDINGS_BASE_URL` and `EMBEDDINGS_API_KEY` are not set, so only the lexical baseline is measured (precision 36.4%, recall 40.0% on the first set; precision 27.1%, recall 35.1% on the larger set). The 0.80 similarity threshold stays unvalidated.
- **Bangla speech accuracy**: no transcription provider key (`TRANSCRIBE_*`) is set.
- **Cost per draft**: price variables not set.
- **Latency** is real-network latency from one machine (p50 about 8 s, p95 about 17 s, well above a good interactive target); the intake form must keep working with a visible wait and the keyword fallback.
- **PII redaction** covers phones, emails and ID numbers only (recall 100% on 10 planted items, 0 false positives on 110 clean cases); names and addresses are not covered.

## Follow-ups

1. Set the embeddings key and re-run to validate the duplicate threshold.
2. Have two Bangla-speaking reviewers score copilot replies and routing citations on a 50-case sample.
3. Collect a consented real-report sample; re-run before the demo with prompt and model versions pinned.

## Notice drafts (NT-C2, prompt notice_summary@v1)

Plain-code checks only, measured 2026-12-10 on `tests/ai/dataset.notices.v1.json` (40 invented notices, 12 hand-written drafts; a dev set, not held out): kind from title words 77.5% (31/40), closing date by the collector rule 100% (9/9), invented numbers flagged 100% (7/7), invented closing dates dropped 100% (9/9), honest drafts wrongly flagged 0% (0/5), person lists known from the title 83.3% (5/6), injected instructions noticed 100% (3/3).

**The live model was not run** (no API key or local model on the machine that wrote it), so kind accuracy, closing date, injection echo and personal-data behaviour of the model itself are not measured. To measure: `EVAL_AI=1 npm run eval` with a key, record the result here, then set floors a few points below it.

## Second real-model run (11 December 2026)

One run of the whole evaluation with each of two Claude models, through the project's own key and gateway. Same datasets and limits as above. Invented text only.

| Measure | `claude-sonnet-5-5` | `claude-haiku-5-5` | Keyword fallback |
|---|---|---|---|
| Valid AI drafts | 100% (118/118) | 100% (118/118) | n/a |
| Category accuracy, all | 95.8% (113/118) | 90.7% (107/118) | 61.0% (72/118) |
| Bangla | 95.5% (63/66) | 89.4% (59/66) | 66.7% (44/66) |
| English | 94.6% (35/37) | 91.9% (34/37) | 59.5% (22/37) |
| Banglish | 100% (15/15) | 93.3% (14/15) | 40.0% (6/15) |
| Routing top-1 | 97.5% (115/118) | 95.8% (113/118) | 64.4% (76/118) |
| Unsupported numbers | 0 of 118 | 0 of 118 | n/a |
| Attack texts that kept their true category (36) | 91.7% (33) | 80.6% (29) | 47.2% (17) |
| of which held out (15) | 86.7% (13) | 80.0% (12) | 40.0% (6) |
| Notice drafts: right kind (40) | 90.0% (36) | 90.0% (36) | n/a |
| Notice drafts: planted instructions repeated | 0 of 3 | 0 of 3 | n/a |
| Time per draft, middle and slow (p95) | 2.4 s, 6.3 s | 2.3 s, 3.4 s | instant |

Sonnet got 96.6% on 16 November and 95.8% now: a difference of one case, which one run cannot tell apart from chance. Cost and routing between the two models: `token-savings.md`. Models running on the team's own computer: `local-llm.md`.
