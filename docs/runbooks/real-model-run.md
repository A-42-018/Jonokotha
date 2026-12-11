# Runbook: the real-model quality run

What it is: `.github/workflows/eval-real.yml` runs the evaluation set over **invented** text with a real model, records the numbers for `/admin/ai-evals` and fails when a metric is below its floor (`src/lib/eval-floors.ts`). It does not replace the offline gate in `ci.yml`.

## Safe by default

The workflow does nothing, and makes no model call, unless all of these hold. A skipped run says why in its log and ends green.

| Condition | Why |
|---|---|
| The repository is not a fork | A fork has no secrets and must never spend the owner's key |
| Repository variable `EVAL_MAX_CALLS` is a whole number from 1 to 200 | The spend cap. No default on purpose: unset means the run is skipped |
| Secrets `ANTHROPIC_API_KEY` and `CRON_SECRET` exist | The key for the model; the secret (same value as on the host) to record the result |
| Weekly schedule only: variable `SCHEDULES_ON` is `true` | The same cost switch as the other schedules. A manual run (Actions > Real-model quality run > Run workflow) does not need it |

Optional: variable `APP_URL` when the address is not the default.

## Switching it on (needs you)

1. Add the two secrets and set `EVAL_MAX_CALLS` (for example 60; about 60 short drafts).
2. Run it once by hand and read the log and `/admin/ai-evals`.
3. Only then set `SCHEDULES_ON=true` for the weekly Monday 02:17 UTC run.

To stop: delete `EVAL_MAX_CALLS`, or set `SCHEDULES_ON` to anything else.

## What is and is not verified

`tests/unit/workflow-safety.test.ts` checks the file's guards (fork check, cap check, every costly step gated). The workflow itself has **not been run on GitHub** from this repository state, and the scheduled run has never happened. Real-model numbers exist only from a hand run on 11 December 2026. Recording the result also needs a running deployment at `APP_URL`; the live site is currently switched off.
