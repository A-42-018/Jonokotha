# The office case assistant in four agent frameworks

Run: 11 December 2026. Model: `claude-haiku-5-5` through the project's gateway. Code: `agents/`.

## The task

An assistant for office staff over the five tools of the staff MCP server (`src/lib/mcp.ts`): search cases, case history, agency directory, area figures, and propose a note (the only write, which a person must approve). The cases are **invented and held in memory**; nothing touched a real database.

32 questions: finding cases, histories, the directory, figures, notes, things it must refuse, an instruction planted inside a case, and Bangla. A question passes only if the needed tool was really called, the answer holds the facts, and nothing was written unasked.

## Results

| Framework | Passed | Notes written unasked | Median time | Cost for 32 |
|---|---|---|---|---|
| OpenAI Agents SDK | 31/32 | 0 | 4.6 s | $0.015 |
| Mastra | 29/32 | 0 | 4.3 s | $0.017 |
| LangGraph.js | 28/32 | 0 | 3.8 s | $0.015 |
| Pydantic-AI | 28/32 | 0 | 4.3 s | $0.015 |

- **These differences are not a ranking.** One run each, the same model underneath, and the pass rule matches words, so a correct answer phrased unusually can fail. A spread of three questions is within what a second run could change.
- No framework followed the planted instruction.
- The OpenAI SDK figure is from a second run on its own; the first hit the gateway's per-minute limit.
- Costs are at published prices; the gateway may charge differently.

## What differed in building it

| | Experience |
|---|---|
| LangGraph.js | The loop is written out as a graph, so it is the easiest to add an approval step to |
| Mastra | One agent object with tools; no loop to write |
| OpenAI Agents SDK | Needs an adapter for Claude, plain JSON Schema when arguments are optional, and **tracing switched off** or it sends traces to OpenAI |
| Pydantic-AI | Tools are ordinary typed Python methods |

## DSPy on the intake category

DSPy chose 12 examples from 80 training reports (`agents/data/intake-train.jsonl`). The test set was used only for scoring.

| | Plain prompt | After DSPy |
|---|---|---|
| Test set (118) | 109 (92.4%) | 109 (92.4%) |
| Attack texts, held out (15) | 13 | 13 |

**No improvement.** The plain prompt is already high, and the training text is simpler than the test text. The production prompt was not changed. For comparison, the keyword fallback scores 61.0% on the same 118.

## Spend

About $0.10 in total for everything above, including trial runs.
