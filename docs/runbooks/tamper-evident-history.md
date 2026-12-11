# Runbook: tamper-evident history (WP 10)

Background: `docs/aibc/tamper-evident-history.md`. Say "tamper-evident", never "blockchain".

## Switch on (after review)
1. Run `npm run test:db` on a local Supabase first (includes the concurrency test in `tests/db/event-chain.test.ts`; it was not run when the code was written).
2. Apply migrations 0099, 0100, 0101 in order (the normal migration flow, `docs/aibc/runbooks/deploy-and-rollback.md`). Old events stay unchained and are marked "before chain start".
3. The daily call `/api/internal/audit/fingerprint` is in `vercel.json` (03:52 UTC) and in the `SCHEDULES_ON` workflow (`docs/runbooks/scheduling.md`). Check the next morning: `GET /api/v1/audit/fingerprints` shows yesterday.

### What produces it, and what it needs
`record_chain_fingerprint` (migration 0100) is called by `POST /api/internal/audit/fingerprint`, which `vercel.json` runs daily at 03:52 UTC. The route now records **every finished day that is still missing**, oldest first, up to 14 days per call (`recordMissingFingerprints` in `src/lib/audit/chain.ts`). Before, only yesterday was ever asked for, so a paused host or a missed run left a permanent hole. A day recorded late is computed from the history as it then is (`computed_at` shows when), so it proves less than one recorded the next morning.
It needs `CRON_SECRET` and `SUPABASE_SERVICE_ROLE_KEY` on the host and a running deployment: while the site is switched off, nothing records. Not observed running live.

## Publish the fingerprint outside the database (needs a person's decision)
Pick a place the database owner cannot edit: a pinned public post, a printed notice, an external repository. Copy the newest `day` and `fingerprint` there each day or week. `npm run fingerprints -- --app <address> --out published.json` prints the `day=hash` lines from the public endpoint and writes the file the checker reads. Nothing publishes them for you. Without this the history can be rewritten by whoever owns the database without anyone noticing.

## Check the history
`npm run verify:chain -- export.json [--published day=hex]` (see the design note). Exit 1 = a break: stop, keep the export, and compare against the published copy before anything else is changed.

## If a write problem shows after switching on
Run `supabase/rollback/0099_0101_tamper_evident_down.sql` as the database owner (it drops the trigger first). Save the fingerprints first if any were published (the script says how). Then remove the schedule line in `vercel.json` and the path in `.github/workflows/jobs.yml`.
