# Scalability roadmap (DRAFT, written from the repository)

Required by the submission guide (masterplan §2.4). Every statement below points at a file. **Real** = in the code and tested; **Not measured** = designed, no load or field number exists; **Planned** = not built. No performance figure is claimed anywhere in this file.

## 1. Infrastructure today

| Layer | What it is | Evidence |
|---|---|---|
| Application | One Next.js 16 application (a modular monolith), stateless route handlers | `docs/architecture.md` (decision and domain module map) |
| Hosting | Vercel (the staging deployment is currently **paused**; the address judges will use is not yet confirmed by the team) | `vercel.json`, `docs/backend-setup.md` |
| Data | Supabase Postgres with row-level security, Auth, Storage, Realtime; pgvector with HNSW for retrieval | `supabase/migrations/` (103 files), `docs/aibc/build-provenance.md` §6 |
| Region | Current project region is Sydney (no Bangladesh region exists); the residency trade-off is documented, not yet decided by counsel | `docs/aibc/data-sovereignty.md`, `docs/aibc/pilot/governance.md` |
| Background work | A single scheduled job runner with `skip locked` claims (safe to run in parallel), retries with backoff, dead letters | `docs/architecture.md`, `docs/runbooks/scheduling.md`, `docs/runbooks/jobs-dead-letters.md` |
| Delivery | GitHub Actions for checks, migrations, backup, uptime and scheduled calls (the frequent schedules are off by a cost switch) | `.github/workflows/`, `docs/runbooks/scheduling.md` |

## 2. What lets it grow (real)

- **Stateless services, one database.** Authorisation, state transitions and audit live in SQL (RLS, `transition_issue()`, `audit_write()`), so adding app instances does not change security (`docs/architecture.md`).
- **Country as configuration.** Locale, currency, administrative levels, identity checks, notification channels and emergency numbers sit in one adapter per country plus `country_adapters` in the database; shared code never names a country (`src/lib/country/index.ts`, migration 0036). Only Bangladesh exists (`src/lib/country/bd.ts`).
- **Language as data.** Prompts, knowledge and evaluation sets are per locale; strings are in `src/lib/strings`. Adding a language means adding data and review, not code paths (`src/lib/ai/prompts`, `tests/ai/dataset.v0.json`).
- **Documented API with versioning.** `/api/v1/**`, one error format, idempotency keys, rate limits (`docs/api-v1.md`, `src/lib/api.ts`).
- **Plan to split services.** Triggers and a four-step migration are written down; the database does not change in any step (`docs/architecture.md`).
- **Offline-tolerant client.** Installable PWA with an offline page and a queue for reports; this reduces load spikes from bad connections but is not a capacity measure (`docs/frontend.md`).

## 3. Capacity: stated, not measured

The pilot assumption is tens of areas and thousands of public issues (`docs/architecture.md`, "Capacity notes"). **No load test has been run.** Known pressure points, with the fix already named in the repository:

| Pressure point | Why | Next step |
|---|---|---|
| Point-in-polygon in SQL | PostGIS is not enabled | Enable PostGIS past a few hundred polygons |
| Office inbox counts | A trigger recomputes one area's counts on each issue change | Counter table at scale |
| Per-IP rate limits | In memory per instance | A shared limiter (open; per-user limits are already shared in the database) |
| Frequent job runs | Vercel Hobby crons run daily at most | Switch on the GitHub schedule or a paid plan (`docs/runbooks/scheduling.md`) |
| Model cost | Every draft and copilot call costs money | Per-run logging exists in `ai_runs`; per-feature caps and a pilot cost model exist as documents (`docs/aibc/pilot/cost-model.md`); real prices are not entered |

## 4. Roadmap (order, not dates)

1. **Pilot with one real office.** Needs a verified representative, a tester group and named owners; none is recruited yet (`docs/aibc/pilot/pilot-plan.md`, `open-items.md`).
2. **Clear the launch gates.** Counsel review, retention periods, an independent penetration test, malware scanning for uploads, MFA enforcement in the sign-in screens (`docs/security.md` known limits; `docs/aibc/pilot/open-items.md`).
3. **Measure.** Run the AI evaluation on consented real examples with native-Bangla reviewers; set routing and duplicate thresholds from that data (`docs/aibc/pilot/ai-real-use.md`).
4. **Harden operations.** Shared limiter, paid scheduling or uptime service, restore drill on production, load test.
5. **More offices in Bangladesh**, then a **second country** only after local legal, electoral and data-protection review (masterplan §2.8.4). Which country comes second is a team decision still open (`docs/aibc/signoffs.md` once it exists).

## 5. What this file does not claim

No user numbers, no throughput, no latency, no cost per report, and no commitment from any agency or office.
