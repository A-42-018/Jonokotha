# Graph retrieval for routing: what it is and what it measured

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

This shows the loader and the Cypher query work. It does not make routing any better than the figures above, and the running site does not use Neo4j.

## Not done, and why

- **The helper does not use it yet.** The directory was checked for Dhaka only. Telling someone in another district to go to Dhaka WASA would be wrong; per-area offices come first.
- **The live routing suggestion is unchanged**, for the reason above. Staff already see counts from the database graph next to a suggestion (`agency_graph_evidence`, migration 0091).
