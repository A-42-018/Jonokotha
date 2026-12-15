# Bias: where the AI does worse, and what we will do

All numbers come from **synthetic text written by the project team** (118 cases: 66 Bangla, 37 English, 15 Banglish; one author, one run). They show where to look. They do not show how the system treats real people. Sources: `docs/aibc/eval-results.md` (run 2026-11-16 and 2026-12-06), `docs/aibc/local-llm.md` (2026-11-20), and an offline run of `npm run eval` on 2026-12-11 for the per-category table.

## By language: choosing the category

| Path | Bangla | English | Banglish | All |
|---|---|---|---|---|
| AI draft (`claude-sonnet-5-5`, what citizens normally get; run of 16 Nov) | 95.5% (63/66) | 97.3% (36/37) | 100% (15/15) | 96.6% (114/118) |
| AI draft, second run (11 Dec) | 95.5% (63/66) | 94.6% (35/37) | 100% (15/15) | 95.8% (113/118) |
| Keyword fallback (when the AI is unavailable) | 66.7% (44/66) | 59.5% (22/37) | 40.0% (6/15) | 61.0% (72/118) |
| Keyword fallback on the 36 attack texts | 44.4% (4/9) | 57.9% (11/19) | 25.0% (2/8) | 47.2% (17/36) |
| Local model (`qwen2.5:3b`, off by default) | 37.9% | 45.9% | 46.7% | 41.5% |

The Bangla to English gap of the AI draft was 1.8 points on 16 November and reversed to -0.9 points on 11 December (95.5% against 94.6%): two or three cases either way, within noise. The other two paths have real gaps.

## By category: the keyword fallback

| Category | Correct | Weakest part |
|---|---|---|
| environment | 12.5% (1/8) | English 0/3, Banglish 0/1 |
| facilities | 25.0% (2/8) | Bangla 1/4 |
| electricity | 30.0% (3/10) | English 0/2 |
| flooding | 40.0% (4/10) | Bangla 2/6 |
| safety | 55.6% (5/9) | Banglish 0/1 |
| waste | 58.3% (7/12) | English 1/4, Banglish 0/2 |
| health | 66.7% (6/9) | English 1/3 |
| roads | 69.2% (9/13) | |
| education | 77.8% (7/9) | |
| water | 83.3% (10/12) | |
| drainage | 100% (10/10) | |
| other | 100% (8/8) | "other" is also where the fallback lands when it finds nothing |

The per-category numbers of the AI draft were not recorded in its last run. The evaluation script now prints them; the next run with a key will fill this in.

## Urgency gauges (rules, no AI)

Exact level: Bangla 7/7, English 13/16, **Banglish 0/2**. The rules were tuned on these cases, so even the good rows are optimistic.

## What this means for a person

- When the AI is down, a Banglish speaker reporting a pollution problem is likely to see the wrong category suggested. They can change it before sending, and staff can change it after; nothing is rejected because of it.
- A wrong category can send a case to the wrong agency suggestion. A staff member decides where it goes.

## Not measured at all

Speech recognition on any real speaker; regional dialects; reports by older people or by people who rarely write; differences between districts; photos; the quality of reply drafts; duplicate detection with embeddings. No gender, age or religion is collected, so differences along those lines can only be studied with a consented test group, not from product data.

## Actions

| Gap | Action | State |
|---|---|---|
| Fallback weak on environment, facilities, electricity, flooding and on Banglish | Add the everyday Banglish and English words to the keyword list, with new held-out cases so the gain is not just memorised | To do |
| AI per-category accuracy unknown | Re-run the evaluation with a model key (118 model calls) and paste the table here | To do: needs the team's go-ahead for the cost |
| One author, synthetic text | Collect consented real reports (flow built: `docs/aibc/pilot/ai-real-use.md`), at least 30 per language | Needs a pilot |
| Speech not measured | Run the speech test protocol (same document, section 4) by district, age and noise | Needs volunteers |
| Labels not checked | Two Bangla speakers label the same 50 cases and we report how often they agree | Needs people |
| Local model unfit | Stays off for citizens | Done (default off) |
