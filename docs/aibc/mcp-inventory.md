# MCP servers: what we built, what we used

Only servers that exist in this repository or were really used. MCP (Model Context Protocol) is the way an AI assistant calls tools.

## Built by us

| Server | Who it is for | How it connects | Tools | Writes? |
|---|---|---|---|---|
| `jonokotha` (`src/lib/mcp.ts`, `/api/mcp`) | Office staff's AI client | HTTP, with the staff member's own sign-in token; every call audited | `search_cases`, `agency_directory`, `case_timeline`, `area_statistics`, `propose_note` | Only a pending note that a person must accept |
| `jonokotha-public` (`src/lib/mcp-public.ts`, `/api/mcp/public`) | Any AI assistant | HTTP, no sign-in, rate limited | `list_categories`, `agency_directory`, `helplines`, `search_public_cases`, `public_case_status`, plus notice tools (`src/lib/mcp-notices.ts`) | No |
| `jonokotha-audit` (`scripts/mcp-audit.mjs`) | Whoever checks that history was not altered | stdio on your own machine; HTTP with a bearer token for a temporary tunnel | `verify_case_chain`, `daily_fingerprints`, `chain_status` | No |
| `jonokotha-analytics` (`scripts/mcp-analytics.mjs`) | Whoever studies the figures | stdio on your own machine; reads local Parquet files (`docs/aibc/warehouse.md`) | `warehouse_info`, `monthly_trend`, `category_totals` | No |
| `jonokotha-graph` (`scripts/mcp-graph.mjs`) | An assistant asked who deals with a problem | stdio on your own machine; reads a local graph file (`docs/aibc/graph-rag.md`) | `graph_info`, `who_handles`, `route_context`, `connections` | No |

## Using `jonokotha-audit`

In Claude Code, from the project folder:

```powershell
claude mcp add jonokotha-audit -e JONOKOTHA_URL=https://YOUR-SITE -- node scripts/mcp-audit.mjs
```

- `daily_fingerprints` and `chain_status` read one public address of the site. No key is needed.
- `verify_case_chain` reads an export file from the folder `audit-exports/` (not committed). An administrator makes it from `GET /api/v1/audit/chain`; the steps are in `docs/aibc/tamper-evident-history.md`.
- It has no database connection and no secret.

**Checked on 11 December 2026:** 9 unit tests (`tests/unit/mcp-audit.test.ts`), including a changed event being found and a file outside the folder being refused; and a real stdio run against the app on a developer machine, reading the live database's public fingerprints. That run found that the chain started on 6 December 2026 and **no daily fingerprint has been recorded yet**. The daily job needs to be switched on (`docs/runbooks/scheduling.md`). `verify_case_chain` has not been run on a real export, because none has been made.

## Used while building

| Server | Used for |
|---|---|
| Built-in browser of the Claude desktop app | Opening pages and checking them at phone and desktop width |

**Team to confirm** any others actually used for Jonokotha (see `docs/aibc/build-provenance.md`, section 2). Do not list a server that was only available.
