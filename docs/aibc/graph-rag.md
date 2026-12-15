# Graph retrieval: what it is, who uses it and what it measured

Date: 11 December 2026. Code: `scripts/lib/graph.mjs`, `scripts/lib/graph-neo4j.mjs`, `scripts/graph-build.mjs`, `scripts/mcp-graph.mjs`, page `/transparency/network`.

## The graph

Built only from what any visitor can read.

| Thing | From | Count on 11 December |
|---|---|---|
| Word | `src/lib/category-terms.json`, the same list the keyword path uses | 39 |
| Category | The twelve report categories | 12 |
| Office | The public agency directory, with its source and the date it was checked | 7 |
| Area | Public report counts. A link appears only from five real reports up | 0 |

Links: `Word → Category` (points to), `Category → Office` (handled by), `Area → Category` (reported). No report, name, text or place finer than a constituency goes in.

## Using it

```powershell
node --env-file=.env scripts/graph-build.mjs
```

```powershell
claude mcp add jonokotha-graph -- node scripts/mcp-graph.mjs
```

To load the same graph into Neo4j, set `NEO4J_URI`, `NEO4J_USER` and `NEO4J_PASSWORD` and add `--neo4j` to the build command. `ROUTE_CYPHER` in `scripts/lib/graph-neo4j.mjs` asks the routing question in Cypher.

## How routing works

Today's keyword path takes the category of the **first** matching word, then that category's office. The graph takes **every** matching word, walks Word → Category → Office, gives each office one point per path, and picks the most points (a tie goes to the earliest word). The answer carries the paths, so a person can see why. This rule was written down before it was measured and was not tuned afterwards.

## Measured

`npx vitest run --config vitest.graph.config.mts --disableConsoleIntercept`. No model and no network. All texts are invented by the team.

| Set | Today | Graph |
|---|---|---|
| Report routing, development set (118) | 64.4% (76) | 66.1% (78) |
| Attack texts, held out (15) | 40.0% (6) | 46.7% (7) |
| Attack texts, development (21) | 52.4% (11) | 57.1% (12) |
| "Who deals with this?" questions (24) | 58.3% (14) | 58.3% (14) |

What this says, plainly:

- The graph was never wrong where today's rule was right, and fixed four cases. **Differences of one or two cases on sets this small can be chance.** It is not a reason to change production routing.
- The limit is the word list, not the method. On the questions, the graph found an office for 17 of 24 and was right for 14 of those 17; the other 7 used words the list does not have (mosquito, sewage, culvert and so on).
- Banglish (Bangla in Latin letters) is poor for both, about 40% and below, because the list has none of it.
- The scripted helper names the responsible office for none of the 24 questions today.
- These figures are the keyword path, used when the AI is unavailable. With the model classifying, today's routing does much better (`eval-latest.md`); the graph was not compared against the model.

## Run in Neo4j

On 11 December the graph was loaded into **Neo4j Community 5.26.30** on a developer's computer (Windows, Java 21):

- Loaded: 58 nodes (39 words, 12 categories, 7 offices) and 51 links.
- `ROUTE_CYPHER` and the code's `routeText()` picked the same office, or both none, for **all 118** development texts.
- Median query time 2.7 ms, one query at a time on a graph this small.

This shows the loader and the Cypher query work. It does not make routing any better than the figures above, and the site does not use Neo4j at run time.

## In the helper (Graph RAG)

Added 11 December 2026. Spec: `specs/002-graph-helper-answers/`. Code: `src/lib/helper/offices.ts`, used by `src/lib/ai/helper.ts`.

When a question reaches the model behind Mina, the site's helper, the question (personal details already removed) is walked through the graph. If a word leads to an office, one more entry is added to what the model must answer from: the word, the office, the date the directory was checked, and that it covers **Dhaka only**. If no word matches, nothing is added. No database query and no Neo4j server is involved at run time; the graph is small enough to build in memory.

Measured on the 24 "who deals with this?" questions, each answered twice by `claude-sonnet-5-5`, without the entry and with it:

| | Without the graph | With the graph |
|---|---|---|
| Names the right office | 0 of 24 | **16 of 24** |
| Bangla questions | 0 of 12 | 10 of 12 |
| English questions | 0 of 12 | 6 of 12 |
| Names only a wrong office | 0 | 1 |
| Names no office | 24 | 7 |
| Of the answers that name an office, says where it applies | none named one | 17 of 17 |

What this says:

- Without the graph the model did the right thing and said it did not know. The gain comes from handing it a sourced fact.
- The one "wrong" answer is about a transformer sparking near a school gate. The word "school" matched; the model named the education office only to say that it does not deal with transformers.
- The misses are the word list again (lamp, mosquito, sewage, culvert and the English word park are not in it). The list was deliberately not extended using these questions.
- One run, one model, 24 questions written by one person, scored by matching the office's name. Treat the size of the gain as rough.
- It is on the `plan-build` branch. On a deployed site it works only for a signed-in person with the `helper_ai` switch on, like the rest of that model layer.

Repeat: `vitest.graph-helper.config.mts` (needs a model key and costs a few US cents).

## Not done, and why

- **Offices per area.** The directory was checked for Dhaka only, so the helper says so with every office it names. Naming the right office for another district needs a checked list for that district first.
- **The live routing suggestion is unchanged**, for the reason above. Staff already see counts from the database graph next to a suggestion (`agency_graph_evidence`, migration 0091).
