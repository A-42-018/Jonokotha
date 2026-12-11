# Rate limits

| Who | Where it is counted |
|---|---|
| A signed-in user | In the database (`consume_rate_limit`, migration 0009). Shared by all servers. Already on |
| A network address (API `/api/v1`, and both MCP endpoints) | In each server's memory; with the switch below, also in the database so all servers share it |
| The demo sign-in | In each server's memory only |

## Switching the shared address limit on

1. Apply migration `0148_shared_rate_limit.sql`. Its number is lower than migrations the live database already has, so follow "Two tracks, numbers out of order" in `docs/aibc/runbooks/deploy-and-rollback.md`.
2. On the server, set `RATE_LIMIT_STORE=database` (it also needs `SUPABASE_SERVICE_ROLE_KEY`, already used for other jobs).
3. Redeploy.

To switch it off, remove `RATE_LIMIT_STORE`. Nothing else changes.

## What to expect

- Each limited request makes one extra database call, with a limit of 0.8 seconds.
- If the database cannot answer, requests are served using the in-memory count, a line `shared_rate_limit_unavailable` is logged, and the database is not asked again for a minute.
- No network address is stored: only a hash made with a server secret, deleted after two hours.

## Checking it

After switching on, look for `shared_rate_limit_unavailable` in the server log. If it appears continuously, the migration is missing or the service key is wrong.

**Not yet verified:** the SQL has not been run against any database. The application side is covered by `tests/unit/rate-limit-shared.test.ts`.
