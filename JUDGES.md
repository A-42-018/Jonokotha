# Jonokotha: a guide for judges

Jonokotha (জনকথা) is a Bangla-first, installable web app where people in Bangladesh report local problems (roads, drains, water, power, waste) to the office that must answer, such as their MP's office.
An AI helper drafts the report from typed, spoken or photographed words; the citizen checks and sends it; the office gets a sorted queue with an AI copilot; and every step shows on a public timeline.
The rule throughout: **people decide, AI assists.** No AI output changes a case or reaches a citizen until a person approves it.

| | |
|---|---|
| Live site | <https://jonokotha.vercel.app> (demo with invented sample data, no sign-in: <https://jonokotha.vercel.app/demo>) |
| Judges' video (2:59, Bangla, English subtitles) | <https://youtu.be/4lgzYRy_SZA> |
| Film about the whole site (about 4 minutes) | <https://youtu.be/L5Jsuhe4GhY> |
| Repository | <https://github.com/A-42-018/Jonokotha> |
| Full overview | [README.md](README.md) · [বাংলা README](README.bn.md) · [Documentation index](docs/README.md) |

**Status, said plainly** ([README](README.md#status-and-known-limits)): the product is built and tested. No office uses it yet, no pilot is signed, nobody pays, and AI quality is measured only on invented test cases.

## 1. Innovation (20%)

- **Themes with sources:** the AI groups what citizens said in public into themes for one area. Every theme links back to at least 2 source texts, and staff approve it before it is shown ([themes-with-sources.md](docs/aibc/themes-with-sources.md)).
- **Tamper-evident case history:** each case event carries a SHA-256 code chained to the one before it, so a changed, removed or reordered event shows up when the chain is checked ([tamper-evident-history.md](docs/aibc/tamper-evident-history.md), [0099_event_hash_chain.sql](supabase/migrations/0099_event_hash_chain.sql)).
- **Two-layer helper (Mina):** a keyword brain with no model answers everyone. A model sees only the questions left over, and its answer is checked before it is shown ([helper-relevance.md](docs/aibc/helper-relevance.md)). With graph retrieval the model named the right office for 16 of 24 "who deals with this?" questions, against 0 of 24 without it ([graph-rag.md](docs/aibc/graph-rag.md)).
- **Explainable triage without a model:** "how serious" and "how sure" gauges come from fixed rules, show their reasons, and are withheld when the text is too thin ([explainable-triage.md](docs/aibc/explainable-triage.md)).
- **Paper complaints and three input languages:** a photo of a handwritten complaint becomes text that the citizen checks; reports work in Bangla, English and Banglish ([prompts/index.ts](src/lib/ai/prompts/index.ts), prompts `paper_read` and `intake`).
- **Five MCP servers** let AI assistants read cases, notices, the audit chain, figures and the office graph. They are read-only, except one tool that proposes a note a person must accept ([mcp-inventory.md](docs/aibc/mcp-inventory.md)).

Honest limits: the quality of the themes when a live model writes them is not measured. Embedding-based duplicate search is not measured either.

## 2. Technical Execution (20%)

- **Input to processing to output:** every model call passes through one gateway, `runAgent`, in this order: clean the text, remove personal data, fence the text as data, force a tool call, check the answer against a schema, then log it ([run.ts](src/lib/ai/run.ts), [ai-architecture.md](docs/aibc/ai-architecture.md)). The diagrams are in the [README](README.md#how-ai-works-here-workflow).
- **Why each model:** the default is `claude-opus-5-5`; the measured runs used `claude-sonnet-5-5`; an optional cheap-model-first mode (`claude-haiku-5-5`) scored 94.9% at about 44% of the cost. Small local models were tried and rejected: none of four beat the keyword rule ([README model facts](README.md#model-and-provider-facts), [token-savings.md](docs/aibc/token-savings.md), [local-llm.md](docs/aibc/local-llm.md)).
- **Measured quality on 118 invented cases:** the AI draft picked the right category for 95.8% (113/118, 11 December 2026), and the agency route for 97.5%. The keyword fallback scored 61.0% (72/118). 0 of 118 drafts added a number the person never wrote ([eval-results.md](docs/aibc/eval-results.md)).
- **Reliability:** when the provider fails, each AI feature returns a typed outcome and switches to a non-AI path (keyword draft, rule-based reply, directory lookup). An offline evaluation gate runs in CI ([eval-floor-check.mjs](scripts/eval-floor-check.mjs), [ci.yml](.github/workflows/ci.yml)).
- **The database decides:** row-level security is on every table, and a test fails if any table lacks it. The 13 report statuses move only through an audited SQL function ([coverage.test.ts](tests/rls/coverage.test.ts), [state-machine.md](docs/state-machine.md), [api.ts](src/lib/api.ts)).
- **Tests measured on 14 December 2026:** 2,445 unit tests and 851 database, RLS and API tests passed; there are 103 migration files and 7 GitHub workflows ([README Quality and CI](README.md#quality-and-ci), [supabase/migrations](supabase/migrations)).

Honest limits: each figure comes from one run on invented text written by one author, so it is not field accuracy. The model in use by default (`claude-opus-5-5`) has not been measured on its own. No independent penetration test has been done ([ai-security.md](docs/aibc/ai-security.md)).

## 3. Business Model + Global Readiness (20%)

- **Value and who pays:** citizens use it free, forever. The public office that must answer pays a monthly fee for the work tools. Donor-funded pilots carry the first offices. There is no advertising, no sale of data and no party money ([business-model.md](docs/business/business-model.md), [business-plan-v2.md](docs/business/business-plan-v2.md)).
- **Launch prices, to test:** BDT 3,000 a month for a Union Parishad, 15,000 for a Pourashava or Upazila, 20,000 for an MP office (paid centrally, never by the MP), and 150,000 to 300,000 for a City Corporation ([pricing.md](docs/business/pricing.md)).
- **Unit economics (a model, not a measurement):** serving one MP office costs about BDT 7,800 a month, against the BDT 20,000 plan ([unit-economics.md](docs/business/unit-economics.md)). The three-year projection shows a loss in every year, a gap of about BDT 1.04 crore that donor pilots are meant to cover ([projection.md](docs/business/projection.md)).
- **How users adopt it:** a free 3-month pilot for one office, measured on five KPIs against a week-1 baseline, then a plan or the office leaves with its data. Citizens arrive through area QR posters and office announcements ([go-to-market.md](docs/business/go-to-market.md), [kpis.md](docs/business/kpis.md), [pilot-kit](docs/business/pilot-kit/README.md)).
- **Across borders:** a country is configuration (languages, currency, levels of government, phone formats). A second place, West Bengal (India), is drafted but cannot be switched on. Public reports can be served in the Open311 GeoReport v2 standard ([global-readiness.md](docs/global-readiness.md), [west-bengal.ts](src/lib/country/west-bengal.ts)).
- **Market validation:** an interview guide, a citizen survey and a letter-of-intent template are ready ([validation-kit](docs/business/validation-kit/README.md)).

Honest limits: **no market validation yet.** No interview or survey has been held, and there is no customer, no revenue and no tested price. Several things in the code are still tied to Bangladesh, such as the 999 emergency number and the phone patterns ([global-readiness.md](docs/global-readiness.md)).

## 4. Real-World Impact + Ethical AI (20%)

- **The problem:** reports to representatives travel by phone calls, personal contacts and social media; they get lost, duplicated or misrouted, and the citizen never learns what happened ([problem.md](docs/aibc/problem.md)).
- **Measurable outcomes:** seven impact KPIs with targets were written before any data exists, for example 80% of reports answered within the office's reply-time goal ([impact.md](docs/aibc/impact.md), [kpi-baselines.md](docs/aibc/pilot/kpi-baselines.md)).
- **Responsible data use:** phones, emails, ID numbers and links are removed before any model call (10 of 10 planted items removed, 0 false alarms on 110 clean cases). Groups under five are never shown as a number. A privacy impact assessment is written ([pii.ts](src/lib/pii.ts), [pia.md](docs/aibc/pia.md), [privacy-notice.md](docs/aibc/privacy-notice.md), [eval-results.md](docs/aibc/eval-results.md)).
- **Bias, measured and published:** the AI draft is right for 95.5% of Bangla cases and 97.3% of English cases, a gap of 1.8 points. The keyword fallback is weak on Banglish (40.0%), and this is said openly ([bias.md](docs/aibc/bias.md)).
- **Transparency and human control:** AI output is labelled, and a person approves every suggestion. AI never rejects a report, ranks citizens or guesses anyone's politics ([ethics.md](docs/aibc/ethics.md), [safeguards.md](docs/aibc/safeguards.md)). The input filter noticed 43 of 53 attack texts and flagged 0 of 53 real-style complaints ([ai-security.md](docs/aibc/ai-security.md)).

Honest limits: **no impact has been measured**, because there has been no pilot and no study. `problem.md` has no sourced statistics and no interview evidence yet (not yet recorded). Names and house addresses are not detected by the redaction. The database is in Sydney, and whether data may leave Bangladesh is a counsel decision not yet made ([data-sovereignty.md](docs/aibc/data-sovereignty.md)).

## 5. Scalability + NRB Collaboration (10%)

- **Modular design:** one Next.js application with 16 domain modules on Supabase Postgres. The services hold no state and the rules live in SQL, so adding app instances does not change security ([architecture.md](docs/architecture.md), [scalability.md](docs/aibc/scalability.md)).
- **Cloud and operations:** Vercel and Supabase, a job runner with retries and dead letters, nightly backups and uptime checks. A partial restore drill on production (public schema only) was done on 2026-11-16 ([.github/workflows](.github/workflows/), [restore-drill.md](docs/aibc/restore-drill.md), [runbooks](docs/runbooks/README.md)).
- **Switching on in steps:** feature flags turn modules on and off, and serve as kill switches if abuse appears ([feature-flags.md](docs/runbooks/feature-flags.md)).
- **Speed:** on a local model of the network distance, the signed-in home page fell from about 1,137 ms to 271 ms after fewer database trips. The home page loads 148.2 KB of JavaScript, inside a 150 KB budget checked by a test ([2026-12-14-speed-fix.md](docs/performance/2026-12-14-speed-fix.md), [README Performance](README.md#performance), [perf.spec.ts](tests/e2e/perf.spec.ts)).
- **International standards:** an Open311 GeoReport v2 endpoint, the Model Context Protocol, and accessibility checks. Lighthouse accessibility scored 100 on three pages ([global-readiness.md](docs/global-readiness.md), [lighthouse-0.8.md](docs/aibc/lighthouse-0.8.md)).
- **NRB and global collaboration:** the record of outside collaborators and the team roles are in [collaborators.md](docs/aibc/collaborators.md) and [team.md](docs/aibc/team.md).

Honest limits: no load test has been run against the real deployment. Capacity is sized for tens of areas, and PostGIS is not enabled. **The NRB member's role is not yet written down:** `team.md` does not yet record who holds each role, and `collaborators.md` records no outside collaborator (not yet done; the team has not confirmed in writing whether there were any).

## 6. Presentation (10%)

- **Videos:** a 2:59 judges' video telling one story (a blocked drain, from voice report to proof photo), a 4-minute film, and 14 in-app how-to videos ([README Videos](README.md#videos), [video-script.md](docs/aibc/video-script.md), [tutorials.ts](src/lib/tutorials.ts)).
- **Demo:** `/demo` runs every screen on invented sample data with no database or key ([README](README.md#try-it-in-two-minutes), [src/lib/demo](src/lib/demo)).
- **Pitch deck:** 13 slides, one per judging criterion plus the team and the ask, with every number sourced at the foot of its slide ([jonokotha-pitch-deck.pdf](docs/pitch/jonokotha-pitch-deck.pdf), [docs/pitch/README.md](docs/pitch/README.md)).
- **Explaining AI decisions:** a timed three-minute pitch script, a Q&A sheet (why AI, hallucination, privacy, who pays), a one-page summary, and a rehearsal pack ([demo-kit](docs/aibc/demo-kit/README.md), [rehearsal.md](docs/aibc/rehearsal.md)).

Honest limits: the deck is a **draft**. Its highlighted boxes (problem size, interviews, team, contact) are still for the team to fill in, and the rehearsal pack has not yet been rehearsed by a person.

## Final Program deliverables

| Deliverable | Where | State |
|---|---|---|
| YouTube demo (3 minutes or less, with a thumbnail) | <https://youtu.be/4lgzYRy_SZA> (2:59); thumbnail [thumbnail.jpg](docs/aibc/demo-kit/thumbnail.jpg) | Done |
| Demo URL | <https://jonokotha.vercel.app/demo> | Done |
| GitHub repo | <https://github.com/A-42-018/Jonokotha> | Done |
| Pitch deck | [jonokotha-pitch-deck.pdf](docs/pitch/jonokotha-pitch-deck.pdf) (source [deck.html](docs/pitch/deck.html)) | Draft, 13 slides |
| Prompt library | The product's prompts are in code, each with a version: 13 entries in [prompts/index.ts](src/lib/ai/prompts/index.ts), plus [themes.ts](src/lib/ai/themes.ts). They are listed in [build-provenance.md](docs/aibc/build-provenance.md) §4.1 | Product prompts: done. **The prompts used to build the app are not in the repository** (build-provenance.md §4.2 is still to fill in) |
| MCP servers built and used | 5 built: staff (`/api/mcp`), public (`/api/mcp/public`), audit, analytics, graph ([mcp-inventory.md](docs/aibc/mcp-inventory.md), [mcp.ts](src/lib/mcp.ts), [mcp-public.ts](src/lib/mcp-public.ts)) | Done. Of the servers used while building, only the built-in browser is listed; the team is still to confirm any others |
