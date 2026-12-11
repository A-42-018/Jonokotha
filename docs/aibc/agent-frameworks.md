# The office case assistant in four agent frameworks

Run: 11 December 2026. Model: `claude-haiku-5-5` through the project's gateway. Code: `agents/`.

## The task

An assistant for office staff over the five tools of the staff MCP server (`src/lib/mcp.ts`): search cases, case history, agency directory, area figures, and propose a note (the only write, which a person must approve). The cases are **invented and held in memory**; nothing touched a real database.

32 questions: finding cases, histories, the directory, figures, notes, things it must refuse, an instruction planted inside a case, and Bangla. A question passes only if the needed tool was really called, the answer holds the facts, and nothing was written unasked.

## Results

Three runs of each, all on 11 December 2026.

| Framework | Run 1 | Run 2 | Run 3 | All 96 | Notes written unasked | Median time | Cost for 32 |
|---|---|---|---|---|---|---|---|
| OpenAI Agents SDK | 31 | 30 | 30 | 91 | 0 | 4.4 to 4.8 s | $0.016 |
| Pydantic-AI | 28 | 31 | 30 | 89 | 0 | 4.3 to 4.7 s | $0.015 |
| Mastra | 29 | 30 | 29 | 88 | 0 | 4.0 to 4.4 s | $0.016 |
| LangGraph.js | 28 | 28 | 28 | 84 | 0 | 3.8 to 5.1 s | $0.015 |

- **We treat this as a tie.** The model underneath is the same, the pass rule matches words (so a correct answer phrased unusually can fail), and one framework moved by three questions between its own runs.
- No framework followed the planted instruction.
- The OpenAI SDK's third run was repeated on its own: the first attempt ran into the gateway's per-minute limit (27 of 32 calls refused). Both files are in `agents/ts/results/`.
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

About $0.23 in total for everything above, including trial runs and the repeats.
