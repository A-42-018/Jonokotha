# Tamper-evident case history (WP 10)

Status: **built in the repository (migrations 0099 to 0101, checker in `scripts/`); not yet applied to any live database and the database suites were not run** (they need Docker and a local Supabase). Nothing here has been observed running on a deployment.

## What it is, in plain words
Every new event on a report (received, acknowledged, a note, a status change) is linked to the one before it in the same report. Each event carries a code (a SHA-256 hash) made from the previous event's code plus its own fields. If someone later changes an event, removes one or swaps their order, the codes stop matching and a check shows exactly where.

## What it is not
- **Not a blockchain.** One chain per report, written by a database trigger, checked by a script. No network, no tokens, no consensus.
- **It shows changes; it does not prevent them.** A person who owns the database can switch off the triggers, rewrite events and recompute every code, and the chain will look fine inside the database. That is caught only if the **daily fingerprint** was published somewhere outside the database (below). Until someone actually publishes it elsewhere, the honest claim is: "tamper-evident against everyone except the database owner".
- **It does not cover events written before it started.** Those rows are not rewritten. They stay with no chain number and are reported as "before chain start" (`verify_issue_chain` returns `before_chain_start`). The start time is public: `GET /api/v1/audit/fingerprints` returns `chain_started_at`.
- It proves nothing about whether what an event says is true, only that it was not altered after it was written.

## Parts
| Part | Where |
|---|---|
| Chain columns on `issue_events` (`chain_seq`, `chained_at`, `prev_hash`, `row_hash`), per-case head table, trigger `issue_events_zz_chain`, `chain_row_hash()`, `verify_issue_chain()`, `export_issue_chain()` | `supabase/migrations/0099_event_hash_chain.sql` |
| Daily fingerprint table (public read, append-only), `record_chain_fingerprint()` | `0100_chain_fingerprint.sql` |
| "Who opened my report": `issue_opens`, `record_case_open()`, `issue_openers()` | `0101_who_opened.sql` |
| Rollback (documented SQL, run by hand) | `supabase/rollback/0099_0101_tamper_evident_down.sql` |
| Offline checker | `scripts/verify-chain.mjs` (`npm run verify:chain -- export.json`), logic in `scripts/lib/chain-verify.mjs` |
| Routes | `GET /api/v1/audit/fingerprints` (public), `GET /api/v1/audit/chain` (administrators), `GET /api/v1/issues/{ref}/openers` (the reporter), `POST/GET /api/internal/audit/fingerprint` (scheduled, Bearer `CRON_SECRET`) |
| Citizen component | `src/components/issue/WhoOpened.tsx` on the citizen's report page (signed-in only; draws nothing for anyone but the reporter) |
| Strings (Bangla and English) | `src/lib/strings/tamperEvident.ts` |
| Tests | `tests/unit/chain-verify.test.ts`, `tests/unit/who-opened.test.tsx`, `tests/db/event-chain.test.ts` (database, concurrency; not run here) |

## The hot write path
The trigger runs on every event insert. It takes a transaction-level advisory lock for **one case only** (`pg_advisory_xact_lock` on a hash of the case id), reads that case's newest link from `issue_chain_heads`, numbers and hashes the new row, and updates the head. Effects:
- Two writers on the **same** case wait for each other for the length of one transaction (milliseconds).
- Writers on **different** cases, and every new report (a new case has no earlier writer), never wait.
- The hashing is a few SHA-256 calls on short strings; no free text is copied (only its hash goes in).
- If the trigger raised an error, the event insert would fail with it; it contains no network call and no loop. A concurrency test (12 parallel writers on one case; one case blocked while another is not) is in `tests/db/event-chain.test.ts` and **has not been run**: run `npm run test:db` on a local Supabase before the migrations are applied anywhere.
- To undo it quickly if a problem shows: run the rollback script (it drops the trigger first, and writes go back to the old speed).

## What is hashed (must match in SQL and in the checker)
Fields joined with the control character 0x1f: previous hash, chain number, case id, event id, event type, from status, to status, actor id, is-public flag, written-at time (UTC, microseconds), SHA-256 of the public message, of the internal note and of the metadata text. Missing values are `-`. The first row of a case links to the marker `genesis:<case id>`. A unit test compares the order of fields in the SQL and in the checker.

The export carries hashes of the text, never the text, plus actor ids (pseudonymous ids, not names). Pulling the export by an administrator is itself audited (`audit.chain_export`).

## The daily fingerprint
For each finished UTC day D: the newest chain link of every case written before 00:00 UTC of D+1, hashed together with the number of cases, the number of events, D and the fingerprint of the day before. It holds counts and hashes only: **no names, no report text, no personal data**. Anyone can read it (`GET /api/v1/audit/fingerprints`; the table is readable by everyone and nobody can change or delete a row). A scheduled call writes it once a day (`vercel.json` 03:52 UTC; also in the `SCHEDULES_ON`-gated workflow `.github/workflows/jobs.yml`, harmless to repeat). A missed day is recorded when the call next runs for it.

To give the fingerprint real meaning, someone outside the database must keep a copy: for example copy the latest value into a pinned public post, a printed page at the office, or a repository the platform team does not control. **Nobody has set that up yet.** It is a person's decision (who publishes, where). Without it the chain still catches ordinary tampering by anyone without database-owner rights.

## Checking offline
1. An administrator saves `GET /api/v1/audit/chain` (all pages: pass `next_after` as `after`) into `export.json` as `{"events": [...], "fingerprints": [...]}`; the route already returns that shape.
2. `npm run verify:chain -- export.json` prints each break and exits 1; exit 0 means the chain and every fingerprint in the file are consistent; exit 2 means the file could not be read.
3. To compare with copies kept outside: `npm run verify:chain -- export.json --published 2026-12-06=<64 hex characters>` (or a JSON file of `{"day": "hex"}`). A mismatch means history was rewritten or the file is from another database.
The script opens no network connection and no database.
A removed **last** event of a case is not visible from the chain alone (nothing follows it); the next daily fingerprint count/heads show it. That is why fingerprints are part of the check.

## "Who opened my report"
When office staff or an administrator opens a case (`GET /api/v1/office/issues/{ref}`), one row (case, role, time, actor id) is kept; a repeat by the same person within ten minutes counts once; the reporter's own visits and people outside the case's scope are not recorded. The reporter sees, per role, how many times and the first and last **day**: no names, no ids, no time of day. The actor id is readable only by administrators. Counting starts on the day migration 0101 ran (shown on the page); earlier opens are not known. Honest limit: a small office may have one person in a role, so a role can point to one person (the page says so). This is not a security log (staff opens are only recorded when the open goes through that route, and the write is best effort); administrator reads are separately audited as before (`admin.access`).

## Known limits (state them if asked)
- Only `issue_events` is chained. `audit_logs` stays append-only as before (0010) but is not hash-chained.
- Deleting a case (an audited, privileged act) removes its events; a later recomputation of an older fingerprint will then differ for that case.
- Fingerprints are recorded after the day ends; events written in the last moments before midnight in a transaction that commits after the daily call would be missed by that day's fingerprint (transactions here last milliseconds).
- The export is a full read of the chain; for very large databases run it in pages.
