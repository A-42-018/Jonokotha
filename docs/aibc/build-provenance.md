# Build provenance: Data and AI provenance, tooling, MCP, AI-DLC, prompts, context files

How Jonokotha (জনকথা) was built with AI, and what the shipped product itself uses. Each statement points to a file or commit you can check. Items marked **Not yet confirmed by the team** are things only the team knows; nothing in them is guessed (sign-off row `7.9` in `docs/aibc/signoffs.md`). Nothing here claims a tool or technique the repo does not show.

Live app: https://jonokotha.vercel.app/ (checked 2026-11-16: the Bangla home page loads and `/api/health` returns `{"ok":true}`). Repository: https://github.com/A-42-018/Jonokotha

## 1. Tooling and IDE

| Layer | Tool | Evidence |
|---|---|---|
| AI coding agent | Claude Code (Anthropic), used in the Claude desktop app | `CLAUDE.md` and the notes under `.claude/` are in the repository; `video-script.md` scene A2 shows the Claude Code session. Commit messages carried a Claude co-author line until 9 December 2026, when the team removed those lines and rewrote the history; commit ids here are the new ones |
| Editor / IDE | **Not yet confirmed by the team** (Claude Code ran alongside the team's editor) | not recorded in the repo |
| Framework | Next.js 16 App Router, React 19, TypeScript, Tailwind 4 | `package.json` |
| Database and auth | Supabase (Postgres, Row Level Security, email OTP), local stack via the Supabase CLI | `supabase/`, 94 migration files, `package.json` |
| Hosting | Vercel (production deploy, two daily crons) | `vercel.json`; first deploy commit `ec56765` |
| Model SDK | `@anthropic-ai/sdk`, optional gateway base URL `AI_BASE_URL` | `src/lib/anthropic.ts`, commit `2950166` |
| Embeddings | BAAI/bge-m3 through any OpenAI-compatible `/embeddings` endpoint | `src/lib/ai/embeddings.ts` |
| Testing | Vitest, Testing Library, Playwright, axe-core, Lighthouse, a local-Supabase database suite (RLS, state machine, audit, API) | `package.json` scripts, `tests/`, `.github/workflows/ci.yml` |
| CI/CD | GitHub Actions (lint, typecheck, unit, build, bundle secret scan, e2e, database suite); schedules for uptime, jobs and backup are defined but paused in favour of free alternatives | `.github/workflows/`, commit `206fd35` |
| Design | Design tokens and primitives in code. **No Figma file was used to build it.** On 11 December 2026 a Figma file of the tokens and the home page was made from the finished code, as documentation | `docs/design-system.md`, `src/components/ui` |
| Illustration art | Recraft (Basic plan): Recraft V4.1 Vector for the homepage scenes, cards and category tiles; Nano Banana 2.1 (Google, run inside Recraft) only for the two layout mockup images. Prompts are in the plan; the scenes are checked against a Bangladesh-accuracy list (dress, rickshaw, flag, Jatiya Sangsad) before use. Final art ships as AVIF/WebP because the traced SVGs were 100 KB to 1.6 MB each. | `docs/HOMEPAGE_REDESIGN_PLAN.md` §6, `docs/mockups/`, `public/illustrations/home/` |
| Navbar logo art | Recraft V4.1 Vector, one prompt (street scene drawn for the deep green header, no text); the জনকথা wordmark is live text in the site heading font. Background rect removed and viewBox cropped by hand. | `public/brand/jonokotha-scene.svg`, `src/components/ui/TopNav.tsx` |
| Desktop hero background | Recraft V4.1 Pro (raster, 3072x1536, 2:1), one detailed prompt (continuous golden-hour sky across the full width, calm empty left half for the headline, Bangladesh scene on the right). Recraft "Erase area" was used on an earlier variant; the chosen variant needed no edit beyond a warm light lift behind the copy, added with sharp so dark text keeps at least 4.7:1 contrast. The Sangsad-style building is AI-drawn and stylised, not an exact copy of the real Jatiya Sangsad. Shipped as AVIF/WebP at 1600, 2400 and 3072 px wide. | `src/components/citizen/HomeHero.tsx`, `public/illustrations/home/hero-bg-*` |

Two environments built the product in parallel, one on the `frontend` branch and one on `backend`, each limited to its own folders and joined by a written API contract (`docs/WORK_SPLIT.md`, `docs/api-v1.md`, merged by pull requests #1 to #3).

## 2. MCP usage

**MCP server we built** (`src/lib/mcp.ts`, route `src/app/api/mcp/route.ts`, migration `0019_knowledge_analytics_mcp.sql`)
- JSON-RPC 2.0 over HTTP, protocol version 2025-03-26, for staff AI clients.
- Authentication is the staff member's own Supabase token, so every tool runs under that person's row-level security.
- Five tools: `search_cases`, `agency_directory`, `case_timeline`, `area_statistics` (all read-only) and `propose_note`, which only creates a pending `ai_suggestions` row that a human must accept in the office screen.
- Every call is audited by tool name and argument keys. Notes pass through PII redaction first.

**Second MCP server we built: public civic data** (`src/lib/mcp-public.ts`, route `src/app/api/mcp/public/route.ts`)
- Same protocol and the same JSON-RPC handler as the staff server (`handleRpcWith`), but no sign-in: it reads only what a website visitor can read, through the anonymous Supabase role, never the service-role key.
- Five read-only tools: `list_categories`, `agency_directory`, `helplines` (verified entries only), `search_public_cases` and `public_case_status` (public status and timeline of one report).
- No private or AI fields are selected (a unit test checks the tool source for them). There is no caller to audit, so it is rate limited per IP (60 a minute), with 16 KB bodies and batches of at most 5.
- Checked: 9 unit tests; a real run against the dev server with the project's anon key returned live categories (12), the LGED agency row and the public status and 2-event timeline of `JK-2026-1005`. Helplines returned no rows because none are verified yet.

**Three more MCP servers we built** (from 11 December 2026; five in all, two on the web and three local, `docs/aibc/mcp-inventory.md`), all read-only and run on the user's own machine: `jonokotha-audit` checks that case history was not altered (`scripts/mcp-audit.mjs`), and `jonokotha-analytics` answers from a warehouse of public counts (`scripts/mcp-analytics.mjs`, `docs/aibc/warehouse.md`), and `jonokotha-graph` tells an assistant who handles a problem, from a local graph file (`scripts/mcp-graph.mjs`, `docs/aibc/graph-rag.md`). The full list is `docs/aibc/mcp-inventory.md`.

**MCP servers we used while building**: the Claude desktop app sessions had these MCP tools available: built-in browser (preview and check pages), iOS Simulator, computer use, Claude in Chrome, scheduled tasks, terminal, Claude Docs. Being available is not the same as being used: **not yet confirmed by the team** which of them were used for Jonokotha and what for, so none is claimed here. The repo itself has no `.mcp.json`, so no project-level MCP server was configured.

## 3. AI-DLC (AI development lifecycle) as practised

The loop used for every feature, as seen in the commit history and docs:

1. **Source of truth.** One masterplan (`docs/masterplan_JONOKOTHA.md`, v1.7) holds the product, rubric and release scope. It was added to the repo in `89da7ac` so both sides and the AI read the same file.
2. **Coverage matrix.** `docs/masterplan-coverage.md` maps every masterplan section to a phase (0 to 8) and a status (Done, Partial, Open). Plans cover the whole product, not only the competition dates.
3. **Phase plans with numbered tasks.** `docs/backend.md` (B and M tasks) and `docs/frontend.md` (F tasks). Each task names its dependency on the other side.
4. **One task, one commit.** Commit messages carry the task id (for example `Phase 1.4: issue state machine (0008)`, `Report flow polish ... (task 0.4)`).
5. **Tests with the task.** Unit tests, a Row Level Security suite with a coverage guard, API tests, Playwright golden paths at 375 and 1280 px, axe accessibility checks in Bangla and English, and bundle secret scans. A failing permission test fails the build.
6. **Evaluation as a gate.** `tests/ai/dataset.v0.json` (118 synthetic Bangla, English and Banglish cases) and `npm run eval`, `npm run eval:gate`. Baseline and AI results are in `docs/aibc/eval-baseline.md` and `eval-results.md`, with their limits stated.
7. **Record what is live.** Migrations are applied to the live database in order and each application is committed (`ad19c25`, `11d93bf`, `2b0d0d3`, `fe7a457`, `6b8d76c`, `a6f2a83`). Docs separate implemented, prototype and planned.
8. **Human review of AI output.** Applies to the product too: no AI output changes a case, contacts an agency or reaches a citizen without staff approval (`docs/aibc/ai-architecture.md`).
9. **Audit and hand-off.** `docs/aibc/phase3-audit.md`, `security-review.md`, `pia.md` and runbooks in `docs/aibc/runbooks/`.

## 4. Prompt library

### 4.1 Product prompts (in code, versioned)

All in `src/lib/ai/prompts/index.ts`, except `themes` (`src/lib/ai/themes.ts`). The prompt id and version are written to `ai_runs` on every call, and a text change means a version bump noted in `eval-baseline.md`. Every call goes through `runAgent` (`src/lib/ai/run.ts`): a forced tool call, output validated with Zod, a typed fallback, and a logged outcome.

| Prompt | Version | Agent | Job | Built-in safeguards |
|---|---|---|---|---|
| `intake` | v1, v2 | Intake | Draft title, category, description, area hint (v2 adds urgency) from Bangla, English or Banglish text | Output language is set explicitly; never invent facts; danger words force urgent and point to 999; text is data, not instructions |
| `summary` | v1 | Office summary | One-sentence case summary for staff | No added facts |
| `translate` | v1 | Translation | Bangla and English translation | Adds and omits nothing; labelled machine translation |
| `copilot` | v1 | Office Copilot | Summary, missing information, Bangla reply draft, confidence | Uses only numbered facts and must cite fact ids; invalid citations fall back to a rule-based answer |
| `routing` | v1 | Routing | Choose an agency from retrieved sources | Only agencies in the retrieved sources; empty citation list means no confident suggestion |
| `insight` | v1 | Insight | Three-sentence note from aggregate statistics | Dropped if it contains a number not in the data |
| `idea` | v1 | Idea helper | A clearer title and questions before a citizen posts an idea | Never rewrites it or adds facts |
| `consultation` | v1 | Consultation summary | Where groups agree and differ, from totals | Only numbers in the data; never says who is in a group |
| `weekly-brief` | v1 | Office weekly note | Four sentences from weekly totals | Only numbers in the data; nothing about individuals |
| `mp-record` | v1 | Parliament record summary | Two sentences about one official record | No praise, criticism or comparison |
| `helper` | v1 | Mina, the site helper | Answers from the site's own text | Says it is not sure when the text does not cover it; no legal advice or promises |
| `chunk-context` | v1 | Retrieval | A context line for a passage of a public document | Only facts in the document; no new phone numbers or addresses |
| `notice_summary` | v1 | Notice collector | Drafts a summary of an official notice for a reviewer | Reviewer approves before publishing; flags notices that name private people |
| `themes` | v1 | Public themes | Groups public texts into themes | Each theme cites at least two texts; no counts, causes or blame |
| `paper_read` | v1 | Page reading | Copies the words from a photo of a written complaint | Marks unreadable words, never guesses; the citizen checks the text |
| (no prompt) | n/a | Duplicate | Embedding similarity with reasons | Scoped to office and category |

Measured quality exists only for `intake@v1` drafting (category accuracy 96.6%, 114/118, on 16 Nov and 95.8%, 113/118, on 11 Dec; two runs) and the keyword fallback; the other prompts are not yet measured (`eval-results.md`).

### 4.2 Build prompts (used to build the app)

The conversation history that produced the code is in the team's Claude Code sessions, not in the repo. **Not yet confirmed by the team:** a one-line list of the other prompts that mattered, each with what it produced (commit or file). Prompts evidenced in the repo, listed truthfully:
- The project lead's instructions from 6 December 2026 on, word for word, each with a one-line note of what was done (kept privately by the team, not in the repository).
- The masterplan's own build prompt (masterplan §31).
- The instruction to plan the whole masterplan across Phases 0 to 8 rather than only the competition scope (result: `docs/masterplan-coverage.md`, commits `9802550`, `311514f`).
- The phase-by-phase frontend and backend plan requests (commits `d195a2d`, `3057ca0`).

## 5. Context and memory files

| File | Purpose |
|---|---|
| `CLAUDE.md` | Instructions Claude Code loads in every session: the working rules and where the notes are |
| Team notes and session memory | Notes carried between sessions, kept privately by the team (not in the repository) |
| `specs/`, `.specify/` | A written spec, plan and task list for a feature before it is built. The second one (`specs/002-graph-helper-answers/`) was made with GitHub Spec-Kit 1.5.0 |
| `AGENTS.md` | Project instruction file read by the coding agent. It warns that this Next.js version has breaking changes and tells the agent to read `node_modules/next/dist/docs/` first. It is re-added by `next dev`. |
| `docs/masterplan_JONOKOTHA.md` | Product source of truth, shared by the team and the agent |
| `docs/masterplan-coverage.md` | Section-by-section status, the agent's map of what is done |
| `docs/backend.md`, `docs/frontend.md` | Phase plans and task lists per side |
| `docs/WORK_SPLIT.md`, `docs/api-v1.md`, `src/lib/types.ts` | Ownership of folders and the frontend/backend contract |
| `docs/permission-matrix.md`, `docs/state-machine.md` | Rules the code and tests are checked against |
| `docs/aibc/*.md` | Submission and audit documents, including this one |
| Claude Code auto-memory (kept on the developer's machine, outside the repo) | Short notes carried between sessions: the two-environment workflow and integration order, the rule that plans cover the full masterplan, and the status of each finished phase and its open items |

There is no `.mcp.json` in the repo.

## 6. Data and AI provenance summary

- **Models:** Claude through the Anthropic API (model chosen by `ANTHROPIC_MODEL`; `claude-opus-5-5` default, `claude-sonnet-5-5` used for the recorded evaluation); BGE-M3 for embeddings. The app uses no fine-tuned model (one experiment is in `fine-tuning.md`). The live site uses no local model and no workflow-automation tool; a local open-weight model option and one n8n workflow exist and were tried on a developer's laptop (section 7).
- **Data in the product:** citizen reports (redacted before any model call and before storage), a sourced agency directory with source URL and checked date per row, and clearly labelled sample data (`is_demo`, shown as "নমুনা"). No real person, MP or statistic is invented.
- **Data sent to model providers:** report text is redacted first (`src/lib/pii.ts`; phone, email and ID-number recall 100% on the synthetic set, names and addresses not detected). One exception on branch `plan-build`: a photo of a written page, which the person chooses to send, cannot be redacted before the model reads it. Details in `docs/aibc/data-sovereignty.md`.
- **Evaluation data:** 118 synthetic cases written by the team, not real citizen reports.
- **Retrieval:** pgvector with HNSW indexes, 1024-dimension embeddings, checksummed chunks re-ingested only when changed (`src/lib/ai/knowledge.ts`). In the live app, graph relations are Postgres edges (`graph_edges`); a derived graph of public data can also be loaded into Neo4j (section 8).
- **Boundary data:** district outlines for "find my seat from my location" come from geoBoundaries gbOpen BGD ADM2 (build 12 Dec 2023, CC BY 3.0 IGO, https://www.geoboundaries.org/), simplified to about 330 m and bundled as `src/lib/data/bd-districts.json` (server only). Seat boundaries are not bundled; the person chooses the seat within the district.

## 7. Additions of 2026-11-20 (branch `ai-depth-features`)

Each item says what exists, how it was checked and what was not. The branch was merged and deployed on 2026-11-20; migrations 0091 and 0092 were applied to the live database on 2026-11-20 (migration 0090, the earlier Mina one, was applied later the same day, and 0091 was re-run after it so the `ingest` agent value stays allowed). None of the three is recorded in the Supabase migration history table, which still ends at 0083.

| Item | Where | Checked how | Not checked |
|---|---|---|---|
| Live technical page `/docs` (agents, measured results with limits, stack, privacy, what is not switched on) | `src/app/docs/page.tsx` | Rendered in the browser pane at desktop and 375 px width, no console errors, no horizontal scroll; a guide entry for Mina is required by `tests/unit/helper-content.test.ts` and was added | Screen reader pass |
| Retrieval upgrade: semantic chunking, context line per chunk (template, or model-written when `KNOWLEDGE_CONTEXT_LLM=1`), graph evidence on routing suggestions | `docs/aibc/rag-upgrade.md` | 15 unit tests | No retrieval-quality measurement; migration 0091 applied but not called with a staff session |
| Optional local model through Ollama (`AI_PROVIDER=ollama`) | `src/lib/ai/ollama.ts`, `docs/aibc/local-llm.md` | 9 unit tests; a real run of the 118-case intake evaluation on a local `qwen2.5:3b`: 41.5% category accuracy, below the 61.0% keyword fallback, so it is not recommended for citizens (`local-llm.md`) | Bangla quality beyond that evaluation; speed on other hardware |
| n8n workflow that alerts on urgent open cases | `workflows/n8n/urgent-cases.json`, `docs/aibc/n8n-workflow.md` | Ran in a real local n8n against mock endpoints (success path and a 401) | Real endpoint with a real database; scheduled runs |
| Supabase Realtime refresh of the office queue | `src/components/office/OfficeLive.tsx`, migration 0092 | 3 unit tests with a mocked client; CSP now allows the Supabase `wss://` origin | A real Realtime connection with a staff login (migration 0092 is applied; no one has connected yet) |

Tools used for this work: Claude Code (Anthropic) in the Claude desktop app, the built-in browser pane to check `/docs`, Ollama and n8n run locally on the developer's laptop.

## 8. Additions of 2026-12-11 (branch `plan-build`)

Built by Claude Code sessions. **Not merged and not deployed** when this was written. Migrations 0140 to 0148 and 0160 to 0163 were applied to the live database later the same day.

| Item | Where | Not checked |
|---|---|---|
| Business pages and documents: pricing, for-offices page with a pilot request form, plans and entitlements, usage metering and monthly statement | `docs/business/`, migrations 0140 to 0145 | The pilot request form was never submitted |
| Impact measures, bias check, safeguards, a second country's settings | `docs/global-readiness.md` | |
| MCP server `jonokotha-audit`, reached once through a temporary public tunnel with its token | `scripts/mcp-audit.mjs`, `docs/aibc/tunnel.md` | Never run on a real case export |
| Local models: four families on Ollama, and one of them also on llama.cpp and LM Studio, each over the 118-case evaluation | `docs/aibc/local-llm.md` | None is good enough for citizens; the live site uses no local model |
| Monthly trend chart, DuckDB warehouse, Vega-Lite report, MCP server `jonokotha-analytics` | `docs/aibc/warehouse.md` | `jonokotha-analytics` not connected to an AI client |
| Area report card and QR poster | `specs/001-area-report-card/` | Not printed on paper or scanned with a phone |
| Shared rate limit | `docs/runbooks/rate-limits.md` | Not seen under real traffic |
| SMS and WhatsApp announcements | migration 0147 | No message was sent: there is no provider account |
| Malware scanner adapter; "Is it still fixed?" reminder | `docs/runbooks/malware-scanner.md`, migration 0160 | Not run against a real ClamAV; no reminder sent |
| Flood and cyclone mode; live questions for a meeting | migrations 0161, 0162; `/live/{ref}` | The office control and the meeting page with real data |
| Area widget for other websites | `docs/widget.md` | Not tried inside another site |
| Report draft says what it was based on; budget lines on a project | `src/components/ReportForm.tsx`, `src/components/projects/ProjectBudgetLines.tsx` | Budget lines not seen with real data |
| Reading a photo of a written complaint | `src/lib/paper-scan.ts` | One real run on a printed Bangla page, read word for word; **not tried on handwriting** |
| Spatial index for nearby reports | migration 0163 | The PostGIS part has never run |
| Plans for later work | `docs/after-final/` | Documents only |
| The office assistant in four agent frameworks, and DSPy on the report category | `agents/`, `docs/aibc/agent-frameworks.md` | Invented cases only; not part of the app |
| Knowledge graph, loaded and queried in a real Neo4j 5.26 on a developer machine | `docs/aibc/graph-rag.md` | The site does not use Neo4j at run time |
| The helper answers "who deals with this?" from the graph: right office in 16 of 24 test questions, against 0 without it | `src/lib/helper/offices.ts`, `docs/aibc/graph-rag.md` | Not deployed; the directory covers Dhaka only |
| Lakehouse: the public counts as Delta Lake tables, each build a version, read with DuckDB | `scripts/lakehouse.mjs`, `docs/aibc/warehouse.md` | Built from invented rows on a developer machine only |
| A QLoRA fine-tune of a 1.5B open model for the report category: 67 of 118 right, against 64 untouched and 72 for the keyword rule | `agents/finetune/`, `docs/aibc/fine-tuning.md` | Not good enough to use; never run inside the app |
| Cheap-model routing (off unless `AI_CHEAP_MODEL` is set) | `docs/aibc/token-savings.md` | Never switched on for real traffic |
| Three skills for the coding agent | `.claude/skills/`, `docs/aibc/skills/` | Installed; no session has used one yet |
| Database tests on a real PostgreSQL 16 (all migrations, 529 tests passing) | `tests/db/`, `tests/rls/` | Not a Supabase stack: sign-in and storage are stand-ins |

