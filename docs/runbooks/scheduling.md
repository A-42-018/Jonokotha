# Scheduling: what runs, how often, and how to see a failure

Status labels: **configured** = in the repository; **needs you** = something only the account owner can switch on; nothing here has been observed running on a live deployment yet.

## What is scheduled

| Job | Endpoint (Bearer `CRON_SECRET`) | Where | How often |
|---|---|---|---|
| Maintenance: retention sweep, erasure after grace period, health check with alert, public-data ingestion of due sources, helpline expiry | `/api/internal/maintenance` | `vercel.json` cron | daily 03:17 UTC (configured) |
| Job runner: periodic jobs, retries with backoff, dead letters | `/api/internal/jobs/run` | `vercel.json` cron (new) | daily 03:32 UTC (configured). Every 5 minutes through GitHub when switched on |
| Notice delivery (email, web push, others when their keys exist) | `/api/internal/notifications/deliver` | `vercel.json` cron | daily 03:47 UTC (configured). Every 5 minutes through GitHub when switched on |
| Daily fingerprint of the case history (WP 10; counts and hashes, no personal data; repeating it the same day changes nothing) | `/api/internal/audit/fingerprint` | `vercel.json` cron | daily 03:52 UTC (configured). Also in the 5-minute GitHub run when switched on |
| "Is it still fixed?" reminder (three weeks after a report is solved; migration 0160) | none of its own: it is a step of the `poll_maintenance` job, which `/api/internal/jobs/run` enqueues (once an hour at most) and runs | covered by the daily `jobs/run` cron above | daily on Vercel Hobby (configured); every 5 minutes only with the GitHub switch. Not observed running live |
| Uptime check of `/api/health` | none (public) | `.github/workflows/uptime.yml` | every 15 minutes when switched on |
| Real-model quality run (weekly, capped calls, result recorded for `/admin/ai-evals`; needs `ANTHROPIC_API_KEY` and `CRON_SECRET` as repository secrets) | `/api/internal/eval-record` | `.github/workflows/eval-real.yml` | weekly Monday 02:17 UTC when switched on; manual run any time (new) |
| Backup dump | none | `.github/workflows/backup.yml` | daily (unchanged) |
| Notice collector: official pages due for a refresh (`docs/runbooks/notice-collector.md`) | `/api/internal/ingest` | `.github/workflows/collector.yml` | hourly when switched on; the schedule runs only once the workflow is on the default branch (not yet) |

Maintenance also runs the due sources once a day, so without the switch they are read daily.

Between schedules, delivery also runs opportunistically: after any write request the app starts a small delivery batch, at most once a minute per instance (`OPPORTUNISTIC_DELIVERY=off` disables it). With real traffic this keeps notices reasonably fresh even on daily crons; with no traffic nothing is sent until the next cron.

Vercel Hobby allows a cron at most once a day, so every entry in `vercel.json` is daily on purpose. `tests/unit/cron-schedule.test.ts` fails if an entry is faster than daily, points at a missing route, or if an internal route has no trigger anywhere (schedule file, a workflow or the n8n flow).

## The cost switch (needs you)

Vercel Hobby crons run at most once a day, so the 5-minute and 15-minute runs use GitHub Actions. They cost minutes of the account budget, so they are **off by default**: the workflows contain the schedule, but their jobs only run when the repository variable `SCHEDULES_ON` is `true` (Settings > Secrets and variables > Actions > Variables). Unset, each tick is skipped without a runner and sends no email.

To switch on for judging or a pilot:
1. Add the repository secret `CRON_SECRET` (same value as in Vercel; 16+ characters) and, if the address is not the default, the variable `APP_URL`.
2. Set `SCHEDULES_ON` to `true`. To stop: delete it or set it to anything else.
3. Cost cap: the calls are plain HTTP posts with a 60 s timeout and a 5 minute job limit. The two schedules above make no model calls. The real-model quality run is separate: it is capped by `EVAL_MAX_CALLS` (repository variable, 1 to 200, **no default: unset means the run is skipped**; invented text only; never runs on a fork; see `docs/runbooks/real-model-run.md`) and fails the run when a metric falls below its floor (`src/lib/eval-floors.ts`).

## How a failure becomes visible

- A failed call (HTTP error, 401, timeout) fails the GitHub run; GitHub emails the repository watchers. A failed uptime check does the same after three tries.
- Failed jobs retry with backoff, then dead-letter. Dead letters show in `/admin` system health and `GET /api/v1/admin/jobs?status=dead`; follow `docs/runbooks/jobs-dead-letters.md`.
- The daily maintenance run raises alerts (stuck queues, failed retention) to `ALERT_WEBHOOK_URL` when it is set.
- Without the cost switch, a stopped scheduler is visible only as late notices and an old "last run" in system health. Say so at a demo rather than implying live monitoring.

## Provider keys notices need (WP 18)

Email: `EMAIL_PROVIDER`, `EMAIL_API_KEY`, `EMAIL_FROM`. Web push: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`node scripts/gen-vapid.mjs` makes a pair). SMS and WhatsApp stay planned until an account and approved templates exist. Without keys, delivery runs but nothing leaves the system.
