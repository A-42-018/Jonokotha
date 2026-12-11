# Rate limits

| Who | Where it is counted |
|---|---|
| A signed-in user | In the database (`consume_rate_limit`, migration 0009). Shared by all servers. Already on |
| A network address (API `/api/v1`, and both MCP endpoints) | In each server's memory; with the switch below, also in the database so all servers share it |
| The demo sign-in | In each server's memory only |

## Switching the shared address limit on

The host settings (all server side; never prefix with `NEXT_PUBLIC_` except the address that already is):

| Variable | Needed for | Effect |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | the shared count | already set for the app |
| `SUPABASE_SERVICE_ROLE_KEY` | the shared count | already set for jobs; also used as the secret that hashes addresses |
| `RATE_LIMIT_STORE` | optional | `database` forces it on, `memory` forces it off. Unset: **automatic**, on in production when both settings above are present |

1. Apply migration `0148_shared_rate_limit.sql`. Its number is lower than migrations the live database already has, so follow "Two tracks, numbers out of order" in `docs/aibc/runbooks/deploy-and-rollback.md`.
2. Set the variables above on the host (on Vercel, the first two are normally there already, so nothing more is needed).
3. Redeploy. Run `npm run check:env`, which prints `rate limit store: database` or `memory` and why.

If production runs without the settings, the server logs one line `shared_rate_limit_off` with the reason. That is the warning: address limits are then counted per server instance only.

To switch it off, set `RATE_LIMIT_STORE=memory`. Nothing else changes.

## What to expect

- Each limited request makes one extra database call, with a limit of 0.8 seconds.
- If the database cannot answer, requests are served using the in-memory count, a line `shared_rate_limit_unavailable` is logged, and the database is not asked again for a minute.
- No network address is stored: only a hash made with a server secret, deleted after two hours.

## Checking it

After switching on, look for `shared_rate_limit_unavailable` in the server log. If it appears continuously, the migration is missing or the service key is wrong.

**Not yet verified:** the SQL has not been run against any database. The application side is covered by `tests/unit/rate-limit-shared.test.ts`.
