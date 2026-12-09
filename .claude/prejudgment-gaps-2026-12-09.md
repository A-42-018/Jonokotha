# Pre-Judgment Score gaps (read 2026-12-09)

Source: the "See how your 355/425 is calculated" breakdown on our submission page, read in the user's Chrome on 2026-12-09 (read only; "Save Final Updates" was not clicked). Updates can be saved only by the team leader, 7 to 15 December 2026 (BST).

Score: 355 / 425. Missing 70 = Basics 21 + AI Detail Usage 48 + Links 1. Build Provenance (20/20) and Team (7/7) are full.

Rule: tick only what is true and has evidence in the repo (`docs/aibc/build-provenance.md` must match the form; judges can open the GitHub link).

## Every line that is not full

| Section | Line on the form | Now | Gap |
|---|---|---|---|
| Basics | Graph DB used (Neo4j, ArangoDB...) | 0/5 | 5 |
| Basics | Lakehouse / Warehouse (Delta, Iceberg, BigQuery) | 0/3 | 3 |
| Basics | Data source types (1 pt each, cap 5) | 4/5 | 1 |
| Basics | Storage targets (1 pt each, cap 4) | 3/4 | 1 |
| Basics | Visualization tools (1 pt each, cap 3) | 0/3 | 3 |
| Basics | Visualization tools (need 1) | 0/2 | 2 |
| Basics | Publish local environment to internet | 0/4 | 4 |
| Basics | Tunneling usage notes | 0/2 | 2 |
| AI | Graph RAG / Knowledge Graph bonus | 0/5 | 5 |
| AI | Frontend AI / visual builders (cap 5) | 4/5 | 1 |
| AI | Workflow automation tools (cap 4) | 3/4 | 1 |
| AI | Local LLM runtimes (cap 3) | 1/3 | 2 |
| AI | Local models run (2 pt each, max 8) | 2/8 | 6 |
| AI | Token-optimization tools (cap 4) | 2/4 | 2 |
| AI | Agentic frameworks used (1 pt each, cap 5) | 0/5 | 5 |
| AI | Agentic frameworks used (need 1) | 0/6 | 6 |
| AI | AI-DLC frameworks adopted (cap 3) | 1/3 | 2 |
| AI | Fine-tuning / adaptation described (80+ chars) | 0/2 | 2 |
| AI | Fine-tuning / adaptation (text) | 0/2 | 2 |
| AI | MCP servers we built (1 pt each, cap 3) | 1/3 | 2 |
| AI | MCP servers built (count, 2 pt each, cap 5) | 2/10 | 8 |
| AI | MCP servers we used (1 pt each, cap 3) | 2/3 | 1 |
| AI | MCP servers used (count, cap 5) | 2/5 | 3 |
| Links | Figma / design link | 0/1 | 1 |
| | **Total** | | **70** |

## Grouped by effort

### A. Form and text only: already true in the repo (up to +24)
1. Second MCP server we built is not listed: `jonokotha-public` (`src/lib/mcp-public.ts`, `/api/mcp/public`, 5 tools, 9 tests). +3.
2. Visualization tools: MapLibre GL is used in ExploreMap, PinMap, IssueMiniMap; own SVG charts. +3 to +5 (depends on the option list).
3. Fine-tuning / adaptation (both fields): honest text: no fine-tuning; adaptation through versioned prompts, Bangla glossary in the cached system prompt, contextual RAG, and the measured local qwen2.5:3b run (41.5%, `docs/aibc/local-llm.md`). +4.
4. Workflow automation: GitHub Actions (6 workflows) or Vercel Cron, if not already one of the 3. +1.
5. MCP servers used while building: only the ones really used (built-in browser for page checks, Claude in Chrome, others to confirm). `build-provenance.md` still says "TO CONFIRM". Up to +4.
6. Token-optimization tools: prompt caching (`cache_control` in `src/lib/ai/run.ts`) and spend caps, if not already ticked and if on the list. Up to +2.
7. AI-DLC frameworks: tick only if the list has a match for our loop (masterplan, coverage matrix, work-package briefs, eval gate). Up to +2.
8. Data source types / storage targets: one more each only if true and unticked (for example Supabase Storage for photos and video). Up to +2.
9. Frontend AI builder: one more only if really used. Up to +1.

### B. Small real work, a day or less (+15)
10. Tunnel: open the local dev server through Cloudflare Tunnel or ngrok to test on real phones (WP 13 needs real-phone tests anyway); write the notes. +6.
11. Run the 118-case eval on 3 more local open-weight models through Ollama, record results like `local-llm.md`. +6. Run one of them on a second and third runtime (llama.cpp, LM Studio). +2. Needs a machine with enough memory.
12. Figma file of the design (tokens + home page), view link on the form. +1. `build-provenance.md` says no Figma file was used: the doc must say it was made afterwards as documentation. Figma MCP needs authorising via /mcp.

### C. Larger real work, 1 to 3 days (+31 max)
13. One agentic framework in real use, for example a Claude Agent SDK agent that drafts the weekly office brief through our own staff MCP server, human-approved. +7 (each further framework +1).
14. More MCP servers built with a real purpose (for example an audit server for the tamper-evident chain and daily fingerprints). +3 for the first, +2 each after, up to +7.
15. Graph RAG: retrieval that follows `graph_edges` (issue to agency, duplicates) and the agency directory as a knowledge graph. +5.
16. Graph DB: +5, but `docs/aibc/graph-evaluation.md` records our decision to stay on Postgres; adding one only for points contradicts our own doc.
17. Lakehouse / warehouse: daily export of public aggregate data to Parquet + BigQuery or Iceberg. +3. Low product value.

Realistic target: A + B + 13 + one server from 14 = about +49, so about 404/425; with Graph RAG about 409.

Separate score on the same page (not part of the 425): Submission Score 192/215 + 6 bonus (Story 30/30, Proof 22/25, AI-Native Build 95/110, Data Lifecycle 20/25, Ready 25/25); its hint says to polish the prompt library.
