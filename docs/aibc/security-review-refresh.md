# Security review refresh (work packages 1 to 17)

Date: 2026-12-07. Previous review: `docs/aibc/security-review.md` (2026-11-16, migrations 0001 to 0023). This refresh covers what was added since: routes, tables and AI routes from the 2026-12 build (migrations up to 0132). Method: code reading, grep proofs, a read-only SELECT on the live database catalog, `npm run check:bundle`. **This is a self-review. It is not an independent penetration test, and no ASVS L2 or other sign-off is claimed.**

## 1. Every route goes through `run()`

- 320 route files under `src/app/api`. 308 call `run()` from `src/lib/api.ts` (grep for `run(` in each route file).
- 12 do not. All 12 are intentional and each has its own gate:

| Route | Gate |
|---|---|
| `internal/audit/fingerprint`, `internal/eval-record`, `internal/ingest`, `internal/jobs/run`, `internal/maintenance`, `internal/notifications/deliver`, `internal/urgent-cases` | `Bearer CRON_SECRET` (`cronAuthorized`, constant-time compare); 401 otherwise. `eval-record` also caps the body at 8 KB and validates with a strict Zod schema |
| `v1/notifications/unsubscribe` | signed link (HMAC, `verifyUnsubscribe`), 403 on a bad link, non-essential types only |
| `mcp`, `mcp/public` | `mcp`: staff access token as Bearer, row-level security applies as that user, 120 requests per minute per IP. `mcp/public`: 60 requests per minute per IP |
| `demo-login` | 404 unless `demoEnabled()` |
| `health` | public status route |

- The 42 route files written or changed during the December build (modified after 2026-12-05) were listed one by one: 40 use `run()`, the other 2 are the cron routes above.
- Not checked: whether any route outside `src/app/api` (for example a server action) writes data. None were looked for.

## 2. Origin check on writes

`run()` refuses any non-GET, non-HEAD request whose `Origin` names another host with 403 `cross_site` (`src/lib/api.ts` line 137, helper `sameOrigin`). Because every new write route uses `run()`, all inherit it. The session cookie is also SameSite=Lax. Existing tests are in `tests/api/phase3.test.ts`; no new test was written for the new routes individually and the API suite was not run in this pass (see the report).

## 3. Row-level security on tables

Read-only catalog query against the live project (migrations 0001 to 0132 applied, latest version `0132`):

- 132 base tables in `public`: **132 have RLS enabled, 0 without.** 48 views.
- Tables with RLS on and no policy (deny-all for the `anon` and `authenticated` roles, reachable only through the service role or security-definer functions): `app_settings`, `channel_conversations`, `channel_messages`, `idempotency_keys`, `issue_chain_heads`, `issue_embeddings`, `login_otps`, `mfa_recovery_codes`, `open_datasets`, `pending_file_deletions`, `rate_limits`. This is the intended shape for the recovery codes, the chain heads, OTPs and rate-limit counters. The role grants on `mfa_recovery_codes`, `issue_chain_heads`, `rate_limits`, `login_otps`, `idempotency_keys` give nothing to `anon` or `authenticated`. `app_settings` and `issue_embeddings` grant SELECT and UPDATE to `authenticated`, but with no policy the rows are not reachable.
- `anon` has no INSERT, UPDATE or DELETE grant on any table in `public` (query returned 0 tables).
- New tables of the December build checked for a policy: `ai_eval_runs`, `chain_fingerprints`, `issue_opens`, `issue_steps`, `project_evidence`, `triage_shadow` each have one policy. The theme, question-support and answer-check tables were not individually listed in the query above (names guessed did not all exist); the global result (every table has RLS) covers them, but the per-table policy text for those was **not read**.
- The RLS test suite (`npm run test:rls`, with the coverage guard `tests/rls/coverage.test.ts`) was **not run**: it needs a local throw-away database and writes test data, and the only database here is the live project.

## 4. Secrets in the client bundle

`npm run build` then `npm run check:bundle` (build made into a separate output folder so the running dev server was not disturbed): `OK: 186 files in .next-prod/static checked, 6 server-only values compared, no secrets found.` The service-role key, the model key, the speech keys and the signing secrets are server-only values in that comparison. Keys named `NEXT_PUBLIC_*` are public by design.

## 5. Rate limits on the new write routes

All new `run()` routes declare `limit: { user, ip }`. Writes (from the list of 42):

| Route | Per user per minute | Per IP |
|---|---|---|
| `POST /office/batch` | 10 | 30 |
| `POST /office/staff/{id}/role`, `/status` | 10 | 30 |
| `POST /office/themes/generate` (AI) | 4 | 20 |
| `POST /office/themes/{ref}/decision` | 30 | 60 |
| `POST /office/issues/{ref}/steps`, `DELETE/POST steps/{id}` | 120 / 60 | 240 / 120 |
| `POST /office/issues/{ref}/duplicates` | 30 | 60 |
| `POST/GET /office/projects/{ref}/evidence` | 30 | 60 |
| `POST /questions/{ref}/support`, `answer-check` | 30 / 60 | 90 / 120 |
| `POST /mfa/recovery` | 5 | 10 |
| `POST /mfa/recovery-codes`, `/admin/mfa` | 30 | 60 |
| `POST /shadow/triage` | 60 | 120 |
| `POST /ai/idea-assist` (AI) | 10 | 30 |

Caveat carried over from the first review: the per-IP counter lives in the memory of one server instance, so on serverless hosting it is best effort. The per-user counter is in the database and shared.

## 6. Input limits on the new AI routes

- `run()` caps every JSON body at 16 KB by default.
- `POST /ai/idea-assist`: 8 KB body, title at most 120 characters, text at most 2000, strict Zod schema, forced tool output, runs recorded in `ai_runs`, fallback to simple rules when no model answers.
- `POST /office/themes/generate`: takes no free text from the caller; the model reads already stored public and approved items. 4 runs per user per minute. Theme text is checked against the source data before staff can approve it (`themeInventedCaught` floor 100 in the eval gate).
- `POST /shadow/triage`: 1 KB body, strict Zod schema, rules only (no model).
- Voice and speech: `helper/speech` and `ai/speak`, `ai/transcribe` are older routes; the read-aloud route has a daily character cap (`TTS_DAILY_CHARS`, default 20000, per instance).
- Not tested here: abuse of these routes with a real model key at volume; no cost-cap load test was run.

## 7. Open findings (ranked)

| # | Finding | Severity | Status |
|---|---|---|---|
| 1 | Demo login (`DEMO_LOGIN`) lets anyone sign in as demo staff while on. Must be off and the demo users removed before real users. `npm run check:release` fails while it is on | High before launch | Open (runbook `docs/runbooks/mfa-launch.md` lists the order) |
| 2 | MFA enforcement is off. Recovery codes and the enforcement switch are built (WP 16) but no real authenticator has been used against a live auth server | High before launch | Open |
| 3 | CSP is report-only (`CSP_MODE=enforce` not set); no nonce | Medium | Open |
| 4 | Per-IP rate limit is per instance, and Supabase Auth sign-in/OTP limits were not reviewed in the dashboard | Medium | Open |
| 5 | No malware scan configured for uploads (photos are re-encoded; videos are only type-sniffed and size-limited) | Medium | Open. Video retention period is not decided (signoffs row 2.8) |
| 6 | Tamper-evident history protects against edits by anyone except the database owner until someone publishes the daily fingerprint outside the database | Medium | Open (decision for the user) |
| 7 | The API, DB and RLS suites for the new migrations (0090 to 0132) were never run against a throw-away database. The migrations are applied to the live project; the SQL behaviour is checked only by reading and by catalog queries | Medium | Open (needs Docker or a scratch Supabase) |
| 8 | A model gateway (third party, `api.mwapi.dev`) sits between the app and the model. Data sovereignty review of that provider's terms is open (`docs/aibc/data-sovereignty.md`) | Medium | Open |
| 9 | Speech provider for read-aloud is an outside service; Bangla quality and terms unreviewed | Low to Medium | Open |
| 10 | `/office/*` and `/admin/*` pages were reached only signed out (they redirect to sign-in); no staff session was available to test them | Info | Not tested |
| 11 | No independent penetration test, no ZAP scan, no load or denial-of-service test | Info | Not done |

## 8. Not done in this refresh

Independent penetration test; ASVS line-by-line; dynamic scanning; review of Supabase dashboard settings (auth rate limits, password policy, storage policies beyond the catalog); the RLS, DB and API suites; reading the policy text of every table added after 0023.
