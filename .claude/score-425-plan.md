> **Replaced on 2026-12-09 by `.claude/master-plan-final-round.md`.** Kept as history only; do not work from this file.

# Plan: Pre-Judgment Score 355 to 425

Written 2026-12-09 by the project manager. Gap list: `.claude/prejudgment-gaps-2026-12-09.md`.
Hard deadline: the team leader must press "Save Final Updates" by **15 December 2026 (BST)**. Target: everything built and checked by **13 December**, form filled **14 December**, 15 December spare.

## 0. Ground rules for every work package

1. **Real use only.** Every tick on the form must be backed by working code or a measured run in this repo, plus a short doc in `docs/aibc/`. Judges open the GitHub link and `build-provenance.md`. Nothing is ticked "for points".
2. **Do not slow the app.** First-load JS has only 0.4 KB of headroom under the 150 KB budget. New libraries load only on their own page (`next/dynamic`, no import from shared layouts). Benchmarks, agents and data tools live outside the Next.js bundle in their own folders with their own `package.json` or `requirements.txt`.
3. **One owner per file.** Root `package.json` is changed only by WP 0. `src/lib/strings/index.ts` only by WP D (other WPs hand their one-line entry to the PM). `.env.example` only by WP C (others report new variable names to the PM). `docs/aibc/build-provenance.md` only by WP S at the end.
4. **Git.** Sessions do not commit or push. The PM checks each WP, then commits it (one commit per WP). Push only after the user says yes.
5. No competitor names anywhere (see `CLAUDE.md`). Keys only in the gitignored `.env`.
6. Checks before a WP is "done": `npm run typecheck`, `npm run lint`, `npm test`, plus `npm run build` and `npm run check:bundle` if anything under `src/` changed, plus `npm run eval` and `npm run eval:gate` if anything under `src/lib/ai` changed.

## 1. What the form offers and what is ticked today (read 2026-12-09)

- Token tools ticked: Anthropic Prompt Caching, Structured outputs. Options include Cheap-model routing, Sliding-window / context trimming, Request batching, LLMLingua.
- RAG ticked: Naive, Vector DB, Contextual, Variable chunking, Knowledge Graph / Other Graph Methods. **Graph RAG not ticked.**
- MCP: 1 server listed as built, 2 as used; transport Streamable HTTP.
- Frontend builders: Claude Artifacts, ChatGPT Canvas, + Claude Code, Recraft V4.1 (4).
- Workflow: n8n, GitHub Actions, Vercel Cron (3). **LangGraph is also on this list.**
- Local: runtime Ollama; model Qwen 2/2.5. Options: LM Studio, vLLM, llama.cpp...; Llama 3, Gemma 2, Phi-3/4, DeepSeek, Mistral...
- Agentic frameworks: none. Options: LangGraph, CrewAI, AutoGen, OpenAI Agents SDK, Pydantic-AI, Mastra, DSPy, smolagents, Google ADK, Letta, Agno...
- AI-DLC: AGENTS.md spec. Options: Claude Skills, GitHub Spec-Kit, BMAD, Kiro...
- Data sources ticked: Internal, Open Datasets, User Uploads, Synthetic. **Public Web (scraping) not ticked although we copy MP data from the parliament site.**
- Storage ticked: Relational, Vector, Object. Options: Data Warehouse (BigQuery, Snowflake, DuckDB), Lakehouse, Graph DB (Neo4j), Cache/KV.
- Visualization: two custom chips ("Custom SVG charts (React)", "MapLibre GL") exist but the score counts **0**. The counter probably only counts built-in options (Recharts, D3.js, Vega/Vega-Lite, Apache ECharts...).
- Tunnel options: ngrok, Cloudflare Tunnel, Tailscale Funnel...

Machine for local work: this PC, Ryzen 7 7700, 31 GB RAM, RTX 3060 12 GB, Windows 11, WSL present, no Docker, Ollama not installed yet.

## 2. Every missing point, and who closes it

| Gap (form line) | Pts | Closed by |
|---|---|---|
| Graph DB used | 5 | WP C (Neo4j) |
| Lakehouse / Warehouse | 3 | WP D (DuckDB warehouse) |
| Data source types 5th | 1 | Form: tick Public Web (scraping), already true |
| Storage targets 4th | 1 | WP C or WP D (Graph DB / Data Warehouse) |
| Visualization tools x3 + "need 1" | 5 | WP D (Recharts, Vega-Lite) + WP C (D3.js) |
| Publish local environment + notes | 6 | WP E (Cloudflare Tunnel) |
| Graph RAG bonus | 5 | WP C |
| Frontend AI builder 5th | 1 | WP F (only a tool really used) |
| Workflow automation 4th | 1 | WP B1 (LangGraph) |
| Local runtimes +2 | 2 | WP A (LM Studio, llama.cpp) |
| Local models +3 | 6 | WP A (Llama 3.1, Gemma 2, Phi-4 or DeepSeek/Mistral) |
| Token tools +2 | 2 | WP A (cheap-model routing, context trimming) |
| Agentic frameworks x5 + "need 1" | 11 | WP B1 (LangGraph, Mastra, OpenAI Agents SDK) + WP B2 (Pydantic-AI, DSPy) |
| AI-DLC frameworks +2 | 2 | WP G (Claude Skills, GitHub Spec-Kit) |
| Fine-tuning / adaptation x2 | 4 | WP A2 (QLoRA run) or honest text from WP S |
| MCP built: 5 servers listed | 10 | Existing 2 + WP C graph + WP D analytics + WP E audit |
| MCP used: 5 servers listed | 4 | WP E collects 3 more really used this sprint |
| Figma link | 1 | WP F |
| **Total** | **70** | |

## 3. Work packages

Each brief below is ready to paste into a sub session. Every brief includes section 0.

### WP 0. Setup (first, about 30 minutes, blocks C and D)
- Add root dependencies once: `neo4j-driver`, `d3` + `@types/d3`, `recharts`, `vega-embed` + `vega-lite`.
- Verify the build and `check:bundle` are unchanged (libraries unused yet).
- Done when: install clean, all checks pass, bundle numbers unchanged.

### WP A. Local models, runtimes, token savings (this PC, GPU)
Goal: +8 local, +2 token tools.
1. Install Ollama, LM Studio and llama.cpp (Windows builds, CUDA).
2. Add one OpenAI-compatible local provider (`AI_PROVIDER=openai-compat`, `LOCAL_BASE_URL`, `LOCAL_MODEL`) next to `src/lib/ai/ollama.ts`, so LM Studio, llama.cpp `llama-server` and vLLM all work through one adapter; unit tests like `tests/unit/ollama.test.ts`.
3. Run the 118-case intake eval (`EVAL_AI=1 npm run eval`) on at least 4 model families: Qwen 2.5 7B, Llama 3.1 8B, Gemma 2 9B, Phi-4 14B Q4 (or DeepSeek-R1-Distill 7B / Mistral 7B). Run at least one model on all three runtimes. Record model file, quantization, VRAM, speed, accuracy per language in `docs/aibc/local-llm.md`.
4. Token savings, measured on the eval: (a) cheap-model routing: simple agents (category, language, duplicate check) go to a smaller Claude model, hard ones stay on the default; show accuracy and cost before and after; (b) sliding-window context trimming for the intake conversation (keep system + last N turns + a running summary line); show tokens before and after.
5. Done when: adapter + tests pass, 4+ families measured, 3 runtimes used, routing and trimming merged with eval gate passing, doc updated.
Owns: `src/lib/ai/openai-compat.ts`, the provider branch and model choice in `src/lib/ai/run.ts`, `docs/aibc/local-llm.md`, new `docs/aibc/token-savings.md`.

### WP A2. Small fine-tune (QLoRA), after WP A (stretch, recommended)
Goal: makes "Fine-tuning / Adaptation" real (also helps the separate Submission Score, now 0/5 there).
1. Generate a separate synthetic training set (Bangla, English, Banglish problem texts with category labels). The 118-case eval set must never be used for training.
2. QLoRA on Qwen 2.5 1.5B or 3B (PEFT + bitsandbytes, in WSL or Windows Python), export GGUF, load in Ollama.
3. Eval against the base `qwen2.5:3b` (41.5%) and the keyword fallback (61.0%). Report the honest result, good or bad.
Owns: `ml/finetune/` (scripts, requirements.txt, no weights in git), `docs/aibc/fine-tuning.md`.

### WP B1. Agent framework bake-off, TypeScript (LangGraph, Mastra, OpenAI Agents SDK)
Goal: +3 frameworks, +1 workflow (LangGraph).
1. One task for all frameworks: the office "case assistant" agent that answers a staff question by calling our staff MCP server tools (`search_cases`, `case_timeline`, `agency_directory`, `area_statistics`, `propose_note`), and never changes a case (only `propose_note`).
2. Build it in LangGraph.js, Mastra and the OpenAI Agents SDK (with Claude through the existing gateway, or a local model from WP A).
3. Shared harness: a labelled set of 30+ staff questions with expected tool calls and facts; measure correct tool use, grounded answers, tokens, latency per framework.
4. Write the decision record `docs/aibc/agent-frameworks.md` (which one we would ship and why).
Owns: `agents/ts/` (own `package.json`), `agents/bench/`, the doc.

### WP B2. Agent frameworks, Python (Pydantic-AI, DSPy)
Goal: +2 frameworks.
1. Pydantic-AI: the same case-assistant task with typed tool outputs, on the WP B1 harness questions.
2. DSPy: optimise the intake classification prompt on a training split (not the 118-case eval), then score the optimised prompt on the eval set; report the change.
3. Add results to `docs/aibc/agent-frameworks.md` in a separate section (coordinate the file with WP B1: B2 writes `agents/py/RESULTS.md`, the PM merges).
Owns: `agents/py/` (own `requirements.txt`), `agents/py/RESULTS.md`.

### WP C. Knowledge graph: Neo4j + Graph RAG + graph MCP server + D3 view (after WP 0)
Goal: Graph DB +5, Graph RAG +5, storage +1, viz (D3) +1, one MCP server built.
1. Neo4j as a read-only derived graph (Postgres stays the source of truth): sync script builds nodes (area, category, agency, helpline, knowledge source, public issue) and edges (`routed_to`, `duplicate_of`, `serves`, `in_area`) from public data only.
2. Graph RAG: for routing and the help answer, find seed nodes by vector search (pgvector), expand 1 to 2 hops in Neo4j, give that subgraph to the model as context; measure routing top-1 against today's numbers on the existing dataset.
3. MCP server `jonokotha-graph` (stdio and Streamable HTTP): `neighbours`, `path_between`, `agency_for(category, area)`.
4. D3.js force view of the graph on one admin/explainer page, loaded only there.
5. Update `docs/aibc/graph-evaluation.md`: the old decision (no new engine for recursive queries) stays; Neo4j is added for Graph RAG only, with the reason.
Owns: `tools/graph/`, `src/lib/graph/`, the new page and its route, `.env.example` (NEO4J_URI, NEO4J_USER, NEO4J_PASSWORD), `docs/aibc/graph-rag.md`.
Needs the user: a Neo4j AuraDB Free instance (or yes to Neo4j Desktop locally).

### WP D. Warehouse + charts + analytics MCP server (after WP 0)
Goal: Warehouse +3, storage +1, viz (Recharts, Vega-Lite) +2 and "need 1" +2, one MCP server built.
1. DuckDB warehouse: daily export of public, aggregated data (no personal data; small groups hidden like the app) to Parquet, then DuckDB views: monthly reports per category and area, reply times, resolution rates.
2. Recharts trend charts on the transparency page (lazy-loaded, accessible table fallback, Bangla labels).
3. Vega-Lite charts in a generated static report (`docs/aibc/warehouse-report.html`) built from DuckDB.
4. MCP server `jonokotha-analytics` (stdio): read-only, fixed queries over the DuckDB views (no free SQL).
Owns: `tools/warehouse/`, transparency chart component and strings file, `src/lib/strings/index.ts` (also adds other WPs' one-line entries), `docs/aibc/warehouse.md`.

### WP E. Audit MCP server, tunnel, "MCP used" inventory
Goal: tunnel +6, one MCP server built, MCP used +4.
1. MCP server `jonokotha-audit` (stdio): `verify_case_chain(ref)`, `daily_fingerprints(from,to)`, `chain_status` reusing `scripts/lib/chain-verify.mjs`.
2. Cloudflare Tunnel (cloudflared): (a) open the local dev server for real-phone checks at 360 px (feeds WP 13); (b) expose the local MCP server to a remote MCP client with a bearer token. Dev-only, closed after use. Write the notes: what was exposed, auth, lifecycle.
3. "MCP servers used" inventory: list only servers really used for Jonokotha in this sprint, with what each did (Claude in Chrome: read the submission form; built-in browser: page checks; Neo4j MCP: inspect the graph in WP C; Vercel MCP: deployment and runtime-log check; Figma MCP: WP F).
Owns: `tools/mcp-audit/`, `docs/aibc/tunnel.md`, `docs/aibc/mcp-inventory.md`.

### WP F. Figma file + 5th frontend builder (needs the user)
1. Put the design tokens and the home page into a Figma file (Figma MCP after the user authorises it with /mcp, or by hand); share a view link.
2. 5th frontend AI builder: only one the team really used. If none, use one for a real small piece in this sprint (for example a v0 draft of the WP C graph page, then rebuilt in our code) and say so.
3. Update the line in `build-provenance.md` that says no Figma file was used (through WP S): the file was made afterwards as documentation.

### WP G. AI-DLC: Claude Skills + GitHub Spec-Kit
1. Project skills in `.claude/skills/` used by this sprint's sessions: `jk-checks` (runs the full check list and reports), `jk-wp` (claim, own files, report format).
2. Spec-Kit: write `specs/` (spec, plan, tasks) for WPs A to E with the `specify` CLI before or while they run.
3. Process notes for the form (phases, artefacts, review gates).
Owns: `.claude/skills/`, `specs/`, `docs/aibc/ai-dlc.md`.

### WP S. Submission pack (last, 13 to 14 December)
1. Update `docs/aibc/build-provenance.md` and `ai-usage.md` with every new item and its evidence path.
2. Write `.claude/form-entries-final.md`: every tick and every text field, field by field, ready to paste, including the fine-tuning text (honest: QLoRA result if WP A2 ran, otherwise "no fine-tuning; adaptation through..."), the 5 MCP servers built (name, tools count, transport, language, purpose), the 5 used, tunnel notes, Public Web data source.
3. Before filling: test whether ticking a custom visualization chip moves the counter (reload afterwards without saving).

## 4. Order and dates

| Date | Work |
|---|---|
| 9 Dec | User actions (section 5). WP 0. Start WP A (installs and model downloads run long), WP B1, WP B2, WP E, WP G |
| 10 Dec | Start WP C and WP D after WP 0. WP A eval runs |
| 11 Dec | WP A2 starts after WP A. Mid-point PM check of all WPs |
| 12 Dec | Finish A to G. PM check per WP, one commit per WP |
| 13 Dec | WP S. Push to GitHub (user's yes). Optional redeploy so the live link shows the new pages |
| 14 Dec | Fill the form (team leader saves), re-read the breakdown, fix any line below full |
| 15 Dec | Spare day |

Sessions running together: A, B1, B2, E, G (day 1), then C and D. Never two sessions on the same file (section 0, rule 3).

## 5. What only the user can do

1. Neo4j AuraDB Free instance (or yes to local Neo4j Desktop), credentials into `.env`.
2. Authorise the Figma MCP with /mcp, or make the Figma file by hand.
3. Confirm which 2 "MCP servers used" are already on the form, and which frontend AI builder the team really used besides the 4 listed.
4. Model spend cap for the agent bake-off and the routing eval (Claude through the gateway); local models cost nothing.
5. Yes to push to GitHub before the form is saved (judges read the repo).
6. Press "Save Final Updates" on 14 December (or tell the PM to fill it in the browser for you).

## 6. Risks

- Biggest work: WP B (5 frameworks) and WP C (Neo4j + Graph RAG). If they slip, the score lands near 400; everything else is small.
- Page weight: any chart or graph library in a shared layout breaks the 150 KB budget. Lazy-load only.
- The visualization counter may ignore custom chips; plan uses built-in options so it works either way.
- Local model eval results may be poor (like qwen2.5:3b at 41.5%). That is fine: the form asks what we ran, and we report it honestly.
- Gateway: framework SDKs must accept a custom base URL for Claude (LangChain, AI SDK, Pydantic-AI and LiteLLM all do); if one does not, run it on a local model from WP A.
