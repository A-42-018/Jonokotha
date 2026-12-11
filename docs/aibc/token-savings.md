# Using fewer tokens

Measured on 11 December 2026. All test text is invented by the team; read the limits in `eval-results.md` before quoting a figure.

## 1. Cheap model first (built, switched off)

A small model drafts the report. Its draft is kept when its category matches what the plain word rules found, two methods that work separately. Otherwise the usual model is asked. Code: `src/lib/ai/cheap-first.ts`, tests `tests/unit/cheap-first.test.ts`. Set `AI_CHEAP_MODEL` to switch it on. **It is off by default and the live site does not use it.**

On the 118 intake cases:

| | Right category | Asked the strong model | Cost per 1,000 drafts (estimate) |
|---|---|---|---|
| Strong model only (`claude-sonnet-5-5`) | 95.8% (113) | all | $8.69 |
| Small model only (`claude-haiku-5-5`) | 90.7% (107) | none | $0.18 |
| **Small first, strong when they disagree** | **94.9% (112)** | 49 of 118 | $3.79 (44% of strong only) |

How to read it:

- The routed row is worked out from the two single runs, case by case. No third run was made.
- The rule was chosen after looking at these same cases, so expect a little worse on new text. One case of difference is noise.
- A stricter rule (ask the strong model only when the word rules found something *and* it differs) cost 18% as much and got 93.2% (110).
- A draft that is asked twice takes about twice as long.
- Measured with prompt `intake@v1`. The live form uses `intake@v2`; the switch covers it, but it was not measured.
- Costs are the token counts the gateway reported, at Anthropic's published prices ($0.10 and $0.50 per million for the small model, $2 and $10 for the strong one; cached input counted at a tenth). The gateway reported about 3,500 input tokens per call for the strong model and 1,340 for the small one, with no caching for the strong one. Your bill may differ.

## 2. Context trimming in the site helper (in use)

The helper does not send the whole site text with a question. It searches it, sends the four best entries and the page's own guide, and cuts each to 700 characters (`src/lib/ai/helper.ts`).

On 24 questions, with 76 entries in all: **1,007 characters sent on average, against 10,481** with every entry: 90% less. Whether answers would be better with more text was not measured.

```powershell
npx vitest run --config vitest.trim.config.mts --disableConsoleIntercept
```

There is no sliding window over a conversation, because the app sends no conversation history to a model.

## 3. Prompt caching (in use)

The shared rules, the Bangla glossary and each agent's instructions are sent first and marked for caching (`src/lib/ai/run.ts`). In the small-model run, 124,944 of 158,343 input tokens (79%) were read from cache. The strong-model run through the same gateway reported none.

## 4. Structured answers (in use)

Every call asks for one fixed shape, so the model does not spend words around the answer, and a wrong shape falls back to the word rules. Not measured separately.
