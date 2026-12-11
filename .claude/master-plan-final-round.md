# Master plan: final round (merged 2026-12-09, everything required)

One plan for all remaining work. It replaces `.claude/score-425-plan.md` and `.claude/business-model-plan.md` (kept only as history).
Reference files: `.claude/judging-criteria-2026-12-09.md`, `.claude/prejudgment-gaps-2026-12-09.md`, `.claude/plan-review-2026-12-09.md`, and the user's `E:\Hackathon\Research\Jonokotha Commercial Business Plan.pdf` and `jonokotha-improvement-plan.csv`.

**User's instruction (2026-12-09): everything is important; nothing from the plans is skipped.** Every package below is required. Tiers set only the order. A package that slips moves to the next wave with a new date; it is never removed. Appendix A lists every item from every source with its package and date, and `node .claude/coverage-check.mjs` fails if any item has no owner or date.

## 1. Goals and dates

| Goal | Deadline | Why |
|---|---|---|
| Win on the six judging criteria (Innovation 20, Technical 20, Business Model + Global Readiness 20, Impact + Ethical AI 20, Scalability + NRB 10, Presentation 10) | **26 Dec**, Congress Day, Dhaka | The real judging (5+ judges) |
| A real business model with evidence of demand | 13 Dec first version, 24 Dec final | Mentor feedback; 20% of the score |
| Pre-Judgment Score 425/425 | Form saved by **14 Dec**, closes 15 Dec (BST) | All tier 2 and tier 3 packages |
| Everything else from both business plans | Tier 4 by 22 Dec, tier 5 by 31 Jan 2027 | The user's instruction |

Final-round deliverables: YouTube demo 3 minutes or less with a thumbnail, demo URL, GitHub repo, pitch deck, full prompt library, MCP servers built and used. No form edit may lower a score. (Live site and GitHub push: the user handles them.)

The form closes on 15 Dec, so tiers 1 to 3 run together from today. Several developers work in parallel with the sub sessions (user, 2026-12-09).

## 2. How we work: branches

- Integration branch **`final-round`**, created from `main` at `0826c3c` on 2026-12-09 (not checked out). `main` is not touched. Merging `final-round` into `main`, pushing and deploying are the user's decisions.
- One branch per package: `wp/<id>` (for example `wp/bm-1`), cut from the newest `final-round`, in its own git worktree or clone. Each package has one owner at a time: a developer or a sub session, written in Appendix B before work starts.
- Owners commit only on their `wp/` branch (commits allowed since 7 Dec). Never commit to `main` or `final-round`, never push, never `--no-verify`. Commit messages carry no Claude co-author or attribution line (CLAUDE.md standing rule, 2026-12-09).
- The PM checks each finished branch, merges it into `final-round` with `--no-ff`, runs the full checks there, and marks the package Done in Appendix B.
- Planning files: sub sessions on this machine read them from `E:\Hackathon\jonokotha\.claude\`; developers on other machines need them on the `final-round` branch. Owners do not edit `.claude/memory/` or `.claude/conversation-notes.md` (the PM records claims and results).
- Setup: `npm ci`. Sub sessions load keys from the main folder's gitignored `.env` (for example `node --env-file=E:/Hackathon/jonokotha/.env`); developers use their own local `.env` from `.env.example`. Keys are never copied into git or committed.
- Merge-clash rules: reserved migration numbers (section 5); WP 0 adds all new root dependencies first; shared files (`src/lib/strings/index.ts`, nav and footer links) get one line per package; the PM resolves merge conflicts.

## 3. Rules for every package

1. Real use only: every claim, tick or number is backed by code, a measured run or a sourced fact, with a short doc in `docs/aibc/` or `docs/business/`. Prices say "launch price, to test"; projections say "assumption"; no customer, logo, user count or revenue that does not exist.
2. Do not slow the app: about 0.4 KB left under the 150 KB first-load budget; new libraries load only on their own page; benchmarks, agents and data tools live outside the Next.js bundle.
3. No other platform's or competitor's name anywhere (product, docs, deck, commits).
4. Citizens stay free; no ads, no data sale, no party money (section 8).
5. Checks before reporting done: `npm run typecheck`, `npm run lint`, `npm test`; plus `npm run build` and `npm run check:bundle` if `src/` changed; plus `npm run eval` and `npm run eval:gate` if `src/lib/ai` changed; plus `npm run lint:migrations` for a new migration. Report what was and was not verified.

## 4. Order of work (all required)

| # | Package | Tier | Due | Serves | Form pts |
|---|---|---|---|---|---|
| 1 | BM-1 Business model pack | 1 | 13 Dec | Business | |
| 2 | J-2 Market validation (prep now, write-up 22 Dec) | 1 | 22 Dec | Business (evidence of demand) | |
| 3 | BM-4 Sales pages | 1 | 13 Dec | Business, Presentation | |
| 4 | J-6 Pitch deck (draft 14 Dec, final 24 Dec) | 1 | 24 Dec | All six, deliverable | |
| 5 | BM-2 Plans and entitlements | 1 | 13 Dec | Business, Technical | |
| 6 | J-4 Impact and ethics evidence | 1 | 13 Dec | Impact | |
| 7 | J-3 Global readiness | 1 | 13 Dec | Business (cross-border), Scalability | |
| 8 | BM-8 Built modules switched on | 1 | 12 Dec | Technical, Impact | |
| 9 | J-5 Team and NRB | 1 | 22 Dec | Scalability | |
| 10 | BM-3 Usage metering and statement | 1 | 13 Dec | Business (unit economics) | |
| 11 | WP E Audit MCP, tunnel, MCP-used list | 2 | 12 Dec | Technical | +13 |
| 12 | WP A Local models, runtimes, token savings, real-model eval | 2 | 12 Dec | Technical | +10 |
| 13 | WP G Claude Skills, Spec-Kit | 2 | 12 Dec | Technical | +2 |
| 14 | WP F Figma, 5th builder | 2 | 13 Dec | Presentation | +2 |
| 15 | WP S Form pack (with +8 form-only points) and form fill | 2 | 14 Dec | Deliverables | +8 |
| 16 | WP 0 Setup for C and D | 3 | 9 Dec | | |
| 17 | WP D Warehouse, charts, analytics MCP | 3 | 13 Dec | Impact, Technical | +10 |
| 18 | WP C Neo4j, Graph RAG, graph MCP, D3 view | 3 | 13 Dec | Innovation, Technical | +13 |
| 19 | WP B1 Agent frameworks, TypeScript | 3 | 13 Dec | Technical | +10 |
| 20 | WP B2 Agent frameworks, Python | 3 | 13 Dec | Technical | +2 |
| 21 | WP A2 Small QLoRA fine-tune | 3 | 13 Dec | Technical | (makes the fine-tuning text real) |
| 22 | BM-5 Proof pages | 4 | 22 Dec | Impact, Business | |
| 23 | BM-6 SMS live, multi-channel announcements | 4 | 22 Dec | Business (add-on) | |
| 24 | BM-7 Pilot and donor kit | 4 | 20 Dec | Business | |
| 25 | SEC-1 Shared rate limiter | 4 | 20 Dec | Technical | |
| 26 | SEC-2 Two-step sign-in switched on and tested | 4 | 20 Dec | Technical | |
| 27 | PERF Home page speed | 4 | 22 Dec | Technical | |
| 28 | J-1 Video check | 4 | 23 Dec | Deliverable | |
| 29 | P5-1 to P5-24 (section 5, tier 5) | 5 | 31 Jan 2027 unless stated | Both business plans | |

Form total with all packages: 355 + 70 = **425**.

## 5. Packages

Sections 2 and 3 apply to all. Migration numbers reserved: BM-2 0140 to 0142, BM-3 0143 to 0144, BM-4 0145, BM-5 0146, BM-6 0147, SEC-1 0148, WP C 0150 to 0151, WP D 0152 to 0153, tier 5 0160 to 0299 (PM assigns). 0300 to 0349 belong to the notices track (section 9).

### Tier 1: judged work

**BM-1 Business model pack** (`wp/bm-1`, docs only)
- Model: citizens free forever; public offices pay monthly: Union Parishad BDT 3,000, Pourashava / Upazila 15,000, MP office 20,000 (paid centrally from a public or programme budget, never by the MP), City Corporation 150,000 to 300,000, utility subscription to decide (launch prices, to test). Plans unlock built modules (core for all; Release 1.1 from Pourashava up; Release 2 for MP office and City Corporation; Dadu, API and MCP as add-ons). Add-ons: setup, training, SMS and WhatsApp per message, paid surveys, print kits, API / MCP integration fees. Donor-funded pilots. Flagship "Needs-to-Proof". Five buyer segments from the PDF, each with its value and path (private sector as a later discovery track, P5-15).
- `docs/business/`: `business-model.md`, `pricing.md`, `unit-economics.md` (AI cost per report from `ai_runs.cost_usd` and the eval; hosting, database, SMS quotes; cost per office per month; margin per plan; offices to break even; sources for every number), `go-to-market.md` (free 3-month pilot, plan, case study, e-GP; donor path; utility path), `projection.md` (3 years, assumptions), `risks.md` (the PDF's four risks plus ours), `kpis.md` (the PDF's five client KPIs with how each is measured).
- Write the missing `docs/aibc/business.md` (M.5). Update `docs/aibc/demo-kit/qa.md` and `pitch-script.md`.
- Business plan PDF v2: facts corrected (69 migrations, 150 unit test files, two-step sign-in built, Realtime not live), overclaims removed, conflicting streams handled per section 8.
- Needs the user: final prices, who funds us today, company or trade licence status.

**J-2 Market validation** (`wp/j-2`)
- Now: interview guide for office staff (5), short Bangla citizen survey (10 to 20), letter-of-intent template, results template. Team runs interviews and asks 1 to 3 offices, NGOs or utilities for a letter of intent or a free pilot.
- By 22 Dec: write up the real answers in `docs/aibc/problem.md` (its 3 TODOs) and `docs/business/validation.md`. No invented quotes or numbers.

**BM-4 Sales pages** (`wp/bm-4`, migration 0145)
- `/pricing` (plans, inclusions, add-ons, citizens free, launch price to test, USD beside BDT); `/for-offices` (value per buyer, Needs-to-Proof, `/demo` link, time-saved estimator on the visitor's own inputs with assumptions shown, "request a pilot" form stored with consent, audited, listed for admins); `/funding` ("Who funds us" and the neutrality rules). Bangla first; footer and office links; heavy parts lazy-loaded.

**J-6 Pitch deck** (`wp/j-6`; draft 14 Dec, final 24 Dec)
- Investor-ready PDF deck, one slide per criterion plus team and ask; every number with its source. Update Q&A and rehearsal script; two rehearsals by 25 Dec.

**BM-2 Plans and entitlements** (`wp/bm-2`, migrations 0140 to 0142)
- `plans`, `plan_features`, `office_subscriptions` (per constituency office; trial / active / paused; period; price snapshot; audited). `office_has_feature(constituency, feature)` checked on the server for paid modules on top of the global switches. `/admin/plans` and the office "Your plan" panel. No payment collection. Tests: unit, RLS coverage, db test.

**J-4 Impact and ethics evidence** (`wp/j-4`)
- KPI table with targets and method; bias write-up (accuracy per language and category, gaps, actions); one page of ethical safeguards linked to the code.

**J-3 Global readiness** (`wp/j-3`)
- Real second-country pack replacing the "XX" sample (a Bangla-speaking area outside Bangladesh or another South Asian country; data and helplines empty until sourced); English UI check; Open311 v2 documented; USD pricing.

**BM-8 Built modules switched on** (`wp/bm-8`)
- Smoke-test every flagged page (Release 1.1 and 2, channels, Dadu) against the live database; fix what breaks; list the switches. The user sets them on the host.

**J-5 Team and NRB** (`wp/j-5`; needs the user's facts)
- Fill `docs/aibc/team.md` (8 TODOs) and `collaborators.md` (3 TODOs), including the NRB member's part; one slide.

**BM-3 Usage metering and statement** (`wp/bm-3`, migrations 0143 to 0144)
- Per office per month: reports, AI runs and cost, SMS and WhatsApp segments and cost, storage. Printable pro-forma statement `/office/plan/statement`. `/admin/pilot` gains cost per office and margin against the plan price.

### Tier 2: form points, cheap

**WP E** (`wp/e`): MCP server `jonokotha-audit` (stdio; `verify_case_chain`, `daily_fingerprints`, `chain_status`); Cloudflare Tunnel for real-phone checks and for exposing the local MCP server with a bearer token (dev-only), notes in `docs/aibc/tunnel.md`; `docs/aibc/mcp-inventory.md` of servers really used.

**WP A** (`wp/a`; this PC, RTX 3060 12 GB): install Ollama, LM Studio, llama.cpp; OpenAI-compatible local provider with tests; 118-case eval on 4 model families, one model on all three runtimes (`docs/aibc/local-llm.md`); cheap-model routing and sliding-window trimming measured on the eval (`docs/aibc/token-savings.md`); **one real Claude run of the eval** through the existing key (sign-off row 1.7), recorded in `docs/aibc/eval-results.md`.

**WP G** (`wp/g`): project skills in `.claude/skills/` used this sprint; Spec-Kit specs in `specs/`; `docs/aibc/ai-dlc.md`.

**WP F** (`wp/f`; needs the user): Figma file of tokens and home page with a view link; 5th frontend AI builder only if really used.

**WP S** (`wp/s`; 13 to 14 Dec): update `build-provenance.md` and `ai-usage.md`; `.claude/form-entries-final.md` with every tick and text, including the form-only points true today (second MCP server `jonokotha-public`, data source "Public Web (scraping)", fine-tuning text from WP A2); test whether custom visualization chips count; the team leader saves on 14 Dec; the PM re-reads the breakdown.

### Tier 3: form points, costly (required)

**WP 0** (on `final-round`, 9 Dec, first): add `neo4j-driver`, `d3` + `@types/d3`, `recharts`, `vega-embed` + `vega-lite`; build and bundle unchanged.
**WP D** (`wp/d`): DuckDB warehouse from public aggregated data via Parquet; Recharts trends on the transparency page (lazy); Vega-Lite static report; MCP server `jonokotha-analytics`; `docs/aibc/warehouse.md`.
**WP C** (`wp/c`; needs a Neo4j instance): read-only derived graph from public data; Graph RAG for routing and help answers, measured against today's routing; MCP server `jonokotha-graph`; D3 view on one page; `docs/aibc/graph-rag.md` and an update to `graph-evaluation.md`.
**WP B1** (`wp/b1`): office case assistant over the staff MCP tools (only `propose_note` writes) in LangGraph.js, Mastra, OpenAI Agents SDK; 30+ question harness; `docs/aibc/agent-frameworks.md`; code in `agents/ts/`.
**WP B2** (`wp/b2`): same task in Pydantic-AI; DSPy optimising the intake prompt on a training split (never the eval set); code in `agents/py/`.
**WP A2** (`wp/a2`, after WP A): separate synthetic training set; QLoRA on Qwen 2.5 1.5B or 3B; GGUF in Ollama; honest eval against the base model and the keyword fallback; `docs/aibc/fine-tuning.md`.

### Tier 4: before Congress Day

**BM-5 Proof pages** (`wp/bm-5`, migration 0146): `/results` (resolved public cases with before and after; honest empty state); "problems solved" counter on home above the privacy threshold; area report card print; QR poster per area.
**BM-6 SMS and announcements** (`wp/bm-6`, migration 0147; needs the user's SMS account): channels on; office announcements to SMS, WhatsApp (after Meta verification) and the app at once; every message metered into BM-3.
**BM-7 Pilot and donor kit** (`wp/bm-7`): letter-of-intent and pilot agreement templates (Bangla, English); one-page offer per buyer type; pilot-to-plan terms; donor one-pager and grant budget template (PDF 4.4); update `docs/aibc/pilot/onboarding-training.md`.
**SEC-1 Shared rate limiter** (`wp/sec-1`, migration 0148): replace the in-memory limiter in `src/lib/rate-limit.ts` with a shared store (database-backed or a hosted key-value store; the user approves any new service).
**SEC-2 Two-step sign-in on** (`wp/sec-2`): follow `docs/runbooks/mfa-launch.md`; test enrolment and recovery with a real authenticator app on a staging account; switch on enforcement only with the user's yes.
**PERF Home page speed** (`wp/perf`): the four steps noted on 7 Dec (split string groups per page, non-blocking stylesheet, subset and preload the Bangla font, first-load JS under budget with the Playwright check), then re-measure with the same method in `docs/aibc/hardening-report.md`.
**J-1 Video check**: the YouTube demo is 3 minutes or less, has a thumbnail and matches the product; re-record if not.

### Tier 5: after Congress Day (27 Dec 2026 to 31 Jan 2027)

| ID | Package | Who |
|---|---|---|
| P5-1 | Real pilots in 1 to 3 offices (CSV), private-sector trial sites after P5-15 (PDF phase 1); KPI baselines from real use; AI accuracy re-measured on real anonymised reports | Team + session |
| P5-2 | Legal review of privacy notice and terms | Team (counsel) |
| P5-3 | e-GP registration | Team |
| P5-4 | Utility partnership (water or power) and onboarding to the agency liaison portal | Team + session |
| P5-5 | Independent pentest; security and accessibility certificates | Team (outside testers) |
| P5-6 | Malware scanner connected to the existing upload hook | Session |
| P5-7 | Flood and cyclone mode | Session |
| P5-8 | Phone line for complaints | Session + team (telephony account) |
| P5-9 | Live Q&A for MP meetings | Session |
| P5-10 | Scanning paper complaints in Bangla (model image reading first, OCR fallback) | Session |
| P5-11 | "Is it fixed?" reminder a few weeks after closure (uses the BM-6 sender) | Session |
| P5-12 | Budget lines linked to projects | Session |
| P5-13 | Paid surveys for offices | Session |
| P5-14 | Confidence and sources on the remaining AI texts (citizen side) | Session |
| P5-15 | Private-sector discovery: housing societies, factories, campuses (interviews, then a tenant design) | Team + session |
| P5-16 | Payments through local rails (licensing research first; fees paid by the office, section 8) | Team + session |
| P5-17 | Volunteer-assisted reporting through NGO partners (PDF phase 2) | Team + session |
| P5-18 | PostGIS geospatial indexing (PDF phase 3) | Session |
| P5-19 | Dadu voice guidance roll-out after testing with users (PDF phase 3) | Session + team |
| P5-20 | Embeddable ward issue widget for news portals (per section 8) | Session |
| P5-21 | Release 1.1 upsell to pilot offices; expansion to neighbouring areas (PDF phase 2) | Team |
| P5-22 | Older roadmap leftovers still Partial or Planned (tracked in `.claude/research-local/master-roadmap.md` Appendix A and the webbook) | Sessions |
| P5-23 | Data products for outside buyers: trend reports, contractor directory (only within section 8) | Team + session |
| P5-24 | Constituency retainers for mayors and councillors' offices (offices only, section 8) | Team |

## 6. Schedule

Several developers and Claude accounts work in parallel (user, 2026-12-09); capacity is the user's call.

| Date | Sessions | PM |
|---|---|---|
| 9 Dec | WP 0 first (30 min), then wave 1: BM-1, BM-2, BM-4, J-4, WP A, WP C, WP D, WP E | Worktrees from `final-round`; claims recorded |
| 10 to 11 Dec | Wave 2 as wave 1 finishes: J-6 draft, J-3, BM-8, BM-3, WP B1, WP B2, WP G, WP F; J-2 prep | Check and merge wave 1 daily |
| 12 to 13 Dec | WP A2 (after A), WP S (13 Dec), catch-up of any slipped package | Merge, full checks on `final-round`, coverage check |
| 14 Dec | | Team leader saves the form; PM re-reads the score |
| 15 Dec | Form fixes only | Form closes |
| 16 to 22 Dec | BM-5, BM-6, BM-7, SEC-1, SEC-2, PERF, J-2 write-up, J-5 | Merge, full checks |
| 22 to 24 Dec | J-6 final deck, J-1 video check | Freeze `final-round` 24 Dec; coverage check with all tier 1 to 4 Done |
| 25 Dec | Two rehearsals | |
| 26 Dec | Congress Day | |
| 27 Dec to 31 Jan | Tier 5 | Weekly coverage check |

Estimated work: tiers 1 to 3 about 100 to 135 hours (by 13 Dec), tier 4 about 25 to 35 hours, tier 5 estimated per package after the final. If a package slips, it moves to the next day; it is not dropped.

## 7. Only the team can do these

1. Interviews and 1 to 3 letters of intent or a free pilot (J-2). Start today.
2. Final prices, "who funds us" facts, licence status (BM-1, BM-4).
3. Team roles and the NRB member's part (J-5).
4. Neo4j instance (WP C), Figma authorisation (WP F), SMS gateway account and Meta WhatsApp verification (BM-6), telephony account (P5-8).
5. Which 2 "MCP servers used" are on the form now, and which other frontend AI tool was really used (WP S, WP F).
6. Spending cap for Claude calls in evals and agent work.
7. Module switches on the host, deployment, GitHub, merging into `main`.
8. Saving the form on 14 Dec; tier 5 team items.

## 8. Settled rules where the two plans differ

Settled 2026-12-09: the user said not to worry about these, so the CSV rules apply and the PDF items are shaped to fit. Not to be raised again.

- **D-1 Data sale.** PDF 4.6 sells anonymised trend reports to telecoms, ISPs and brands, licenses widgets, and runs a contractor directory; PDF 4.3 charges a fee per payment. The CSV says "no ads, no data sale" and "citizens free forever". Rule: open data free, widget free, no contractor directory, payment fees paid by the office, not the citizen.
- **D-2 Political money.** PDF 4.5 includes political candidates; the CSV says "no party money" and MP offices paid centrally. Rule: offices only, no candidates.
- **D-3 Private sector timing.** PDF 4.1 calls it immediate revenue; the CSV leads with public offices. Rule: discovery after the final (P5-15).

## 9. Notices track (separate plan, developer 2)

Added 2026-12-09 at the user's request: a completely separate plan for a second developer, on the branch `notices-track` (package branches `nt/<package>`), in `.claude/notices-track-plan.md` with its own check `.claude/notices-coverage-check.mjs`. It covers six features: government notice board, video upload, area notice board, minister and ministry dashboards, MP works, and free public-service listings. It is not part of this plan's packages; these rules keep the two apart:

- **Migrations 0300 to 0349 are reserved for the notices track.** This plan keeps 0140 to 0153 and tier 5 uses 0160 to 0299. Out-of-order production application is handled as described in the notices plan (dry run, then `supabase db push --include-all` only when the list matches).
- **Never touched by the notices track:** `notify_user`, `trg_notify_announcement`, `save_announcement`, `set_announcement_status` and the channel tables (BM-6); `src/lib/rate-limit.ts` (SEC-1); `me_feed`.
- **Shared database objects the notices track redefines** (listed in its `docs/notices-track.md`): `erase_user_data_unchecked`, `run_retention`, `review_issue_media`, `issue_media_limit`, `mfa_required`, the moderation and approval target-type checks, `decide_approval`, `public_projects` (columns appended only), `set_search_key`, `search_public`, the follows constraints and `add_follow`, `ingest_due_sources`, `register_ingestion_source`, the `issue-video` bucket. A package here that changes one of these tells the notices track owner first.
- **BM-6:** urgent government notices may later go by SMS or WhatsApp, done inside BM-6 and metered by BM-3, only with the user's yes.
- **PERF:** `src/lib/client-dict.ts` has one owner per merge window; the notices home-page block lands only after PERF.
- **P5-6:** the notices track adds `scanForMalwareUrl` (fail-closed); P5-6 plugs the scanner into it.
- **P5-12:** both change `public_projects`; columns are appended only and whoever merges second reconciles (notices track range 0340 to 0349).
- **BM-5:** the notices track uses new print routes `print/notice/[ref]` and `print/board/[key]` and reuses the QR component.
- **WP A and WP B1:** the notices track adds an optional `documents` option to `src/lib/ai/run.ts`; additive only.
- Merging `notices-track` into `final-round` or `main` is the user's decision.

## Appendix A. Coverage: every item from every source

Status values: Open, In progress, Done. The PM updates the status. `node .claude/coverage-check.mjs` fails if any row has no package or date, or names a package not defined in sections 4 and 5.

| ID | Source | Item | Package | Due | Status |
|---|---|---|---|---|---|
| F-01 | Form gap | Graph DB used (5) | WP C | 13 Dec | Open |
| F-02 | Form gap | Lakehouse / warehouse (3) | WP D | 13 Dec | Open |
| F-03 | Form gap | Data source types, 5th (1) | WP S | 14 Dec | Open |
| F-04 | Form gap | Storage targets, 4th (1) | WP D | 13 Dec | Open |
| F-05 | Form gap | Visualization tools x3 (3) | WP D | 13 Dec | Open |
| F-06 | Form gap | Visualization tools "need 1" (2) | WP D | 13 Dec | Open |
| F-07 | Form gap | Publish local environment (4) | WP E | 12 Dec | Open |
| F-08 | Form gap | Tunneling notes (2) | WP E | 12 Dec | Open |
| F-09 | Form gap | Graph RAG bonus (5) | WP C | 13 Dec | Open |
| F-10 | Form gap | Frontend AI builder, 5th (1) | WP F | 13 Dec | Open |
| F-11 | Form gap | Workflow automation, 4th (1) | WP B1 | 13 Dec | Open |
| F-12 | Form gap | Local LLM runtimes +2 (2) | WP A | 12 Dec | Open |
| F-13 | Form gap | Local models +3 (6) | WP A | 12 Dec | Open |
| F-14 | Form gap | Token-optimization tools +2 (2) | WP A | 12 Dec | Open |
| F-15 | Form gap | Agentic frameworks x5 (5) | WP B1 | 13 Dec | Open |
| F-16 | Form gap | Agentic frameworks "need 1" (6) | WP B1 | 13 Dec | Open |
| F-17 | Form gap | Agentic frameworks 4th and 5th | WP B2 | 13 Dec | Open |
| F-18 | Form gap | AI-DLC frameworks +2 (2) | WP G | 12 Dec | Open |
| F-19 | Form gap | Fine-tuning described + text (4) | WP A2 | 13 Dec | Open |
| F-20 | Form gap | MCP built, 2nd existing server listed (3) | WP S | 14 Dec | Open |
| F-21 | Form gap | MCP built, audit server (3) | WP E | 12 Dec | Open |
| F-22 | Form gap | MCP built, analytics server (2) | WP D | 13 Dec | Open |
| F-23 | Form gap | MCP built, graph server (2) | WP C | 13 Dec | Open |
| F-24 | Form gap | MCP used, 3 more (4) | WP E | 12 Dec | Open |
| F-25 | Form gap | Figma link (1) | WP F | 13 Dec | Open |
| F-26 | Form gap | Visualization D3.js (counts with F-05) | WP C | 13 Dec | Open |
| F-27 | Form gap | Fill and save the form | WP S | 14 Dec | Open |
| C-01 | CSV | Turn the live site back on | USER | 13 Dec | Open |
| C-02 | CSV | SMS and WhatsApp working | BM-6 | 22 Dec | Open |
| C-03 | CSV | Switch on built features | BM-8 | 12 Dec | Open |
| C-04 | CSV | Run 1 to 3 real pilots | P5-1 | 31 Jan 2027 | Open |
| C-04a | CSV | First letter of intent or free pilot before the final | J-2 | 22 Dec | Open |
| C-05 | CSV | Results page with before and after | BM-5 | 22 Dec | Open |
| C-06 | CSV | "Problems solved" counter on home | BM-5 | 22 Dec | Open |
| C-07 | CSV | Announcements by SMS, WhatsApp and app at once | BM-6 | 22 Dec | Open |
| C-08 | CSV | Phone line for complaints | P5-8 | 31 Jan 2027 | Open |
| C-09 | CSV | Live Q&A for MP meetings | P5-9 | 31 Jan 2027 | Open |
| C-10 | CSV | QR posters per area | BM-5 | 22 Dec | Open |
| C-11 | CSV | Flood and cyclone mode | P5-7 | 31 Jan 2027 | Open |
| C-12 | CSV | "Who funds us" page | BM-4 | 13 Dec | Open |
| C-13 | CSV | Simple price list | BM-4 | 13 Dec | Open |
| C-14 | CSV | Register on e-GP | P5-3 | 31 Jan 2027 | Open |
| C-15 | CSV | Legal review | P5-2 | 31 Jan 2027 | Open |
| C-16 | CSV | Partner with one utility | P5-4 | 31 Jan 2027 | Open |
| C-17 | CSV | Confidence and sources on AI summaries | P5-14 | 31 Jan 2027 | Open |
| C-18 | CSV | Scan paper complaints with Bangla OCR | P5-10 | 31 Jan 2027 | Open |
| C-19 | CSV | Ask "is it fixed?" after a few weeks | P5-11 | 31 Jan 2027 | Open |
| C-20 | CSV | Area report card (PDF) | BM-5 | 22 Dec | Open |
| C-21 | CSV | Link budget to projects | P5-12 | 31 Jan 2027 | Open |
| C-22 | CSV | Paid surveys for offices | P5-13 | 31 Jan 2027 | Open |
| C-23 | CSV | Security and accessibility certificates | P5-5 | 31 Jan 2027 | Open |
| C-24 | CSV | Rule: citizens free forever, no ads, no data sale, no party money | BM-1 | 13 Dec | Open |
| C-25 | CSV | Rule: offices and institutions pay | BM-1 | 13 Dec | Open |
| C-26 | CSV | Price: Union Parishad | BM-1 | 13 Dec | Open |
| C-27 | CSV | Price: Pourashava / Upazila | BM-1 | 13 Dec | Open |
| C-28 | CSV | Price: MP office, paid centrally | BM-1 | 13 Dec | Open |
| C-29 | CSV | Price: City Corporation | BM-1 | 13 Dec | Open |
| C-30 | CSV | Extra income: setup, training, SMS, surveys, donor projects | BM-1 | 13 Dec | Open |
| C-31 | CSV | Best feature to sell: Needs-to-Proof | BM-1 | 13 Dec | Open |
| P-01 | PDF 1 | Executive summary facts corrected | BM-1 | 13 Dec | Open |
| P-02 | PDF 2 | Five customer segments with value drivers | BM-1 | 13 Dec | Open |
| P-03 | PDF 3 | Modular packaging (core, Release 1.1, Release 2, add-ons) | BM-2 | 13 Dec | Open |
| P-04 | PDF 4.1 | Private-sector white-label | P5-15 | 31 Jan 2027 | Open |
| P-05 | PDF 4.2 | Tiered SaaS and integration fees | BM-1 | 13 Dec | Open |
| P-06 | PDF 4.3 | Payment micro-fees | P5-16 | 31 Jan 2027 | Open |
| P-07 | PDF 4.4 | Donor grants and pilots | BM-7 | 20 Dec | Open |
| P-08 | PDF 4.5 | Digital constituency retainers | P5-24 | 31 Jan 2027 | Open |
| P-09 | PDF 4.6 | Embeddable ward widgets | P5-20 | 31 Jan 2027 | Open |
| P-10 | PDF 4.6 | Trend reports and contractor directory | P5-23 | 31 Jan 2027 | Open |
| P-11 | PDF 4 table | Revenue streams with speed and readiness | BM-1 | 13 Dec | Open |
| P-12 | PDF 5 | Competitive advantage claims checked | BM-1 | 13 Dec | Open |
| P-13 | PDF 5 | Zero-friction sales demo | BM-4 | 13 Dec | Open |
| P-14 | PDF 6 phase 1 | Shared rate limiter | SEC-1 | 20 Dec | Open |
| P-15 | PDF 6 phase 1 | Two-step sign-in for privileged roles | SEC-2 | 20 Dec | Open |
| P-16 | PDF 6 phase 1 | Upload malware scanning | P5-6 | 31 Jan 2027 | Open |
| P-17 | PDF 6 phase 1 | Independent pentest | P5-5 | 31 Jan 2027 | Open |
| P-18 | PDF 6 phase 1 | Constituency pilots and private trial sites | P5-1 | 31 Jan 2027 | Open |
| P-19 | PDF 6 phase 1 | AI accuracy calibrated on real reports | P5-1 | 31 Jan 2027 | Open |
| P-20 | PDF 6 phase 2 | Expansion with pilot KPIs; Release 1.1 upsell | P5-21 | 31 Jan 2027 | Open |
| P-21 | PDF 6 phase 2 | Volunteer-assisted reporting through NGOs | P5-17 | 31 Jan 2027 | Open |
| P-22 | PDF 6 phase 3 | PostGIS indexing | P5-18 | 31 Jan 2027 | Open |
| P-23 | PDF 6 phase 3 | Release 2 modules launched | BM-8 | 12 Dec | Open |
| P-24 | PDF 6 phase 3 | Dadu voice guidance | P5-19 | 31 Jan 2027 | Open |
| P-25 | PDF 6 phase 3 | Utilities on the liaison portal | P5-4 | 31 Jan 2027 | Open |
| P-26 | PDF 6 | Risk table | BM-1 | 13 Dec | Open |
| P-27 | PDF 7 | Five client KPIs | BM-1 | 13 Dec | Open |
| P-28 | PDF 7 | KPIs measured in the product | BM-3 | 13 Dec | Open |
| J-C1 | Judging | Innovation story | J-6 | 24 Dec | Open |
| J-C2 | Judging | Technical execution evidence | J-6 | 24 Dec | Open |
| J-C3 | Judging | Business model + global readiness | BM-1 | 13 Dec | Open |
| J-C3a | Judging | Evidence of market validation | J-2 | 22 Dec | Open |
| J-C3b | Judging | Cross-border applicability | J-3 | 13 Dec | Open |
| J-C4 | Judging | Impact KPIs and ethical safeguards | J-4 | 13 Dec | Open |
| J-C5 | Judging | Scalability and NRB collaboration | J-5 | 22 Dec | Open |
| J-C6 | Judging | Presentation | J-6 | 24 Dec | Open |
| J-D1 | Deliverable | YouTube demo, 3 minutes or less, thumbnail | J-1 | 23 Dec | Open |
| J-D2 | Deliverable | Demo URL | USER | 13 Dec | Open |
| J-D3 | Deliverable | GitHub repo | USER | 13 Dec | Open |
| J-D4 | Deliverable | Pitch deck | J-6 | 24 Dec | Open |
| J-D5 | Deliverable | Full prompt library | WP S | 14 Dec | Open |
| J-D6 | Deliverable | MCP servers built and used | WP S | 14 Dec | Open |
| R-01 | Review | Business plan PDF v2 | BM-1 | 13 Dec | Open |
| R-02 | Review | Real-model eval run (sign-off row 1.7) | WP A | 12 Dec | Open |
| R-03 | Review | Conflicts between the plans (settled: CSV rules, section 8) | BM-1 | 13 Dec | Open |
| O-01 | Earlier note (7 Dec) | Home page speed steps | PERF | 22 Dec | Open |
| O-02 | Earlier note | Garbled title in live row JK-2026-1004 | USER | 22 Dec | Open |
| O-03 | Earlier note | Licence rows for the owner's artwork in `ai-usage.md` | USER | 22 Dec | Open |
| O-04 | Earlier roadmap | Remaining Partial and Planned entries | P5-22 | 31 Jan 2027 | Open |

## Appendix B. Package status

| Package | Branch | Owner (developer or session) | Status |
|---|---|---|---|
| BM-1 | plan-build | plan-build session | Done (docs, PDF v2); open for the team: final prices, add-on prices, funders, licence |
| J-2 | plan-build | plan-build session | Prep done: docs/business/validation-kit/ (interview guide, Bangla survey, letter of intent, results template). Interviews and write-up need the team |
| BM-4 | plan-build | plan-build session | Done: /pricing, /for-offices (estimator, pilot request), /funding; migration 0145 written, NOT applied (below 0312: out-of-order procedure); form not tried against a database |
| J-6 | plan-build | plan-build session | Draft done: docs/pitch/ (13 slides, PDF). Team fills the highlighted boxes; rehearsals need the team |
| BM-2 | plan-build | plan-build session | Done: migrations 0140 to 0142 (NOT applied: out-of-order procedure), /admin/plans, /office/plan; db tests written, not run (no Docker) |
| J-4 | plan-build | plan-build session | Done: docs/aibc/impact.md, bias.md, safeguards.md; AI per-category numbers need one model run (cost) |
| J-3 | plan-build | plan-build session | Done: West Bengal draft pack (not switchable on), docs/global-readiness.md with Open311 and the hardcoded-Bangladesh list; English public pages checked |
| BM-8 | plan-build | plan-build session | Smoke test done (viewing only); one fault fixed (office Area events); switch list in docs/runbooks/feature-flags.md. Admin pages and saving not tested. The team sets the switches on the host |
| J-5 | plan-build | | Needs the team's facts: names, roles, the non-resident Bangladeshi member's part (docs/aibc/team.md, collaborators.md, deck slide 11) |
| BM-3 | plan-build | plan-build session | Done: statement page, admin cost and margin table, migrations 0143 and 0144 (not applied; database tests not run) |
| WP E | plan-build | plan-build session | Done in code: jonokotha-audit server (scripts/mcp-audit.mjs, 9 tests, real stdio run), docs/aibc/mcp-inventory.md, docs/aibc/tunnel.md. The tunnel is untried (cloudflared not installed); team confirms other MCP servers used |
| WP A | plan-build | plan-build session | Partly: local provider for LM Studio and llama.cpp built and unit-tested (docs/aibc/local-llm.md). Not done: installing the three programs and models (needs a yes to download), the model comparison, token savings, the paid Claude eval run (needs a yes to spend) |
| WP G | plan-build | plan-build session | Done: Spec-Kit used for the helper's office answers; three skills installed, `finish-a-change` used on 11 December |
| WP F | plan-build | plan-build session | Not built: needs a Figma login |
| WP S | plan-build | plan-build session | Partly: AI usage and provenance records updated. Filling the submission form needs the team |
| WP 0 | plan-build | plan-build session | Done (c6ed4ed) |
| WP D | plan-build | plan-build session | Done: DuckDB warehouse, static report, analytics MCP server, monthly trend |
| WP C | plan-build | plan-build session | Built: derived graph, graph MCP server, who-handles-what page; gain over current routing within chance. Neo4j loader never run |
| WP B1 | plan-build | plan-build session | Partly: office assistant in four agent frameworks, scores too close to rank |
| WP B2 | plan-build | plan-build session | Partly: with B1; DSPy run made no difference |
| WP A2 | plan-build | plan-build session | Scripts written; no model trained |
| BM-5 | plan-build | plan-build session | Done: area report card and QR poster, results page |
| BM-6 | plan-build | plan-build session | Built; never run against a real SMS or WhatsApp provider |
| BM-7 | plan-build | plan-build session | Drafts done: docs/business/pilot-kit/ (offers per buyer, bn/en pilot agreement, after-pilot terms, donor one-pager, grant budget template) and onboarding-training.md updated. A lawyer and the team must check them before use |
| SEC-1 | plan-build | plan-build session | Done in code; migration 0148 not applied |
| SEC-2 | plan-build | plan-build session | Test sheet written; two-step sign-in not tested on a staging database or phone |
| PERF | plan-build | plan-build session | Partly: Lighthouse 62 to 64, main content 8.6 s to 8.3 s |
| J-1 | plan-build | plan-build session | Video checks and thumbnail prepared; recording needs the team |
| P5 | plan-build | plan-build session | Item by item in docs/after-final/README.md |
