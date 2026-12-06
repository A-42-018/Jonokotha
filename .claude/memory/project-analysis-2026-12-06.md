---
name: project-analysis-2026-12-06
description: Full-project analysis done 2026-12-06: size, check results (typecheck, lint, tests, build), strengths, and the problems found with file references
metadata:
  type: project
---

Analysis of the whole project, done 2026-12-06. Checks were run in a scratch copy with placeholder env (as CI does); the user's folder was not changed. The UI components, i18n strings and most of the 283 route handlers were only spot-checked, and SQL policies were checked by pattern, not line by line.

**Size:** 98 pages, 283 API route handlers; about 36.7k lines of TypeScript (`app` 4.5k, `components` 14.2k, `lib` 18k); 177 test files (18.3k lines); 48 migrations (10.3k lines of SQL); 166 docs files.

**Check results:** typecheck pass; lint 0 errors and 8 warnings; 944 unit tests pass, 1 skipped (104 files pass, 1 skipped); `build` and `check:bundle` pass; `eval` and `eval:gate` pass (category 61 vs floor 58, routing 64.4 vs floor 60); `lint:migrations` pass. Not run: database, RLS and API suites (need Docker and local Supabase), Playwright e2e, `npm audit`.

**Strengths:** one request pipeline (`run()` in `src/lib/api.ts`: auth, rate limits, idempotency, origin check, MFA gate, request ids, one error format); security enforced in the database (RLS on every table with a test that fails otherwise, migration lint, every SECURITY DEFINER function checked pins `search_path`, service-role key created only in `src/lib/supabase/service.ts`); the AI wrapper `runAgent` (forced tool call, Zod validation, fallback, logged, PII redacted first); a careful service worker (no pages or API cached, generic push text); runbooks, nightly encrypted backup, reviewed migration workflow.

**Problems found, most important first:**
1. `src/app/api/intake/route.ts` is public and calls the AI model; its only limit is the in-memory per-IP limiter (`src/lib/rate-limit.ts`), per server instance on serverless. Cost-abuse risk if `ANTHROPIC_API_KEY` is set. Its `ai_runs` rows carry no user or request id.
2. Legacy routes skip `run()`: `src/app/api/cases/[ref]/approve/route.ts` (used by the office UI for "refer"; no origin check, drops the staff note, see `src/lib/office-actions.ts:55`) and `src/app/api/cases/route.ts` (skips the emergency detection that `/api/v1/issues` does; no UI caller found, only tests).
3. Scheduling is thin: the GitHub schedules for jobs and uptime are switched off (Actions budget); only two daily Vercel crons exist (`vercel.json`: maintenance, notification delivery) plus delivery triggered by traffic. Nothing in the repo schedules `/api/internal/jobs/run` or `/api/internal/ingest`; no uptime monitor runs.
4. The build shows 387 dynamic routes and 1 static; even `/about`, `/privacy`, `/terms` are dynamic because the shared layout reads the session. No CDN caching of public pages.
5. Off by default and needed before launch: CSP is report-only until `CSP_MODE=enforce`; MFA enforcement flag is off; `DEMO_LOGIN=true` lets anyone become an MP or moderator. Tracked already by `npm run check:release` and `config/environments.json`.
6. Small items: the "numbers must increase" check in `scripts/lib/migration-lint.mjs:17` can never fire; `/api/health` hits the database on every call with no limit; unsubscribe (`src/app/api/v1/notifications/unsubscribe/route.ts`) changes state on GET; body readers load the whole body before checking size when there is no `Content-Length`; lint warnings (`src/components/ui/Photo.tsx:6` img without alt, `src/lib/helper/chat.ts:3` unused import).
7. README does not match the folder: refers to `.env.example` (absent, and `.gitignore` `.env*` would exclude it), a `video/` project (absent), and "107 unit test files" (105 run; 2 are helpers).

AI quality is measured only on synthetic data, and the CI gate tests the keyword fallback, not the live model. Next step: see [[project-backlog]].
