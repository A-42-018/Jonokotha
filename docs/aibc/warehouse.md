# Data warehouse and trends

A small analytical copy of our **public** data, and three ways to read it.

| What | Where |
|---|---|
| Monthly trend on the transparency page: a table and a chart (Recharts, loaded only on that page) | `/transparency`, `src/lib/trends.ts` |
| Warehouse: counts stored as Parquet files, written and read with DuckDB | `scripts/warehouse.mjs`, `scripts/lib/warehouse.mjs` |
| Static report with a Vega-Lite chart: one HTML file, no script, opens offline | `warehouse/report.html` after a build |
| MCP server `jonokotha-analytics`: an AI assistant asks the warehouse | `scripts/mcp-analytics.mjs` |
| Lakehouse: every build kept as a version in Delta Lake tables, read with DuckDB | `scripts/lakehouse.mjs` |

The transparency page reads the live database itself; it does not read the warehouse. The warehouse is for analysis away from the live system.

## Build it

From the project folder, with the two public Supabase values in `.env`:

```powershell
node --env-file=.env scripts/warehouse.mjs
```

It reads the public view `public_cases` with the public (anonymous) key, so it sees exactly what a visitor sees, and writes into `warehouse/` (not committed):

| File | Columns |
|---|---|
| `monthly.parquet` | `area`, `sample`, `month`, `reported`, `solved` |
| `categories.parquet` | `area`, `sample`, `category`, `reported`, `solved` |
| `meta.json` | when it was built and from how many reports |
| `report.html` | the report |

To try it without a database, give it a JSON list of rows: `node scripts/warehouse.mjs --input rows.json --out somewhere`.

## Lakehouse: the same counts as Delta Lake tables

Added 11 December 2026. Each warehouse build overwrites the last one. The lakehouse step keeps the history: it writes the build into [Delta Lake](https://delta.io) tables (Parquet files plus a transaction log, an open format), where every build stays readable as its own version.

| Step | With |
|---|---|
| Write | `deltalake` 1.7.0, the delta-rs library, in Python (`scripts/lakehouse_write.py`) |
| Read, latest or an older version | DuckDB 2.0.1 and its `delta` extension (`scripts/lib/lakehouse.mjs`) |
| Files | `warehouse/delta/monthly` and `warehouse/delta/categories`, not committed |

One time:

```powershell
python -m pip install -r scripts/lakehouse-requirements.txt
```

After each warehouse build, from the project folder (set `LAKEHOUSE_PYTHON` if the Python with that package is not plain `python`):

```powershell
node scripts/lakehouse.mjs
```

A recorded run on invented rows, after a second build:

```text
monthly: version 1, 6 rows
categories: version 1, 2 rows

Real reports, all areas, by month, as DuckDB reads each version (an empty count means fewer than 5, or not shown):
  version 0: 2026-10 reported 20 solved 12; 2026-11 reported 7 solved -
  version 1: 2026-10 reported 20 solved 14; 2026-11 reported 15 solved 9; 2026-12 reported - solved -
```

Only the counts already in the warehouse go in, with the same hiding rule. Because old versions are kept, comparing two of them can show that a count moved by one or two. These are counts of reports that are public one by one, but delete `warehouse/delta` if that rule ever changes.

Test: `tests/unit/lakehouse.test.ts` writes two versions and reads both back. It is skipped unless `LAKEHOUSE_PYTHON` is set, so `npm test` does not need Python. It passed on 11 December. The tables have only been built on a developer's computer, and the website does not read them.

## What is kept out

- Only counts are stored: no reference, no title, no text, no person, no place finer than the constituency.
- `area` is a constituency key, or `all`. Months are Bangladesh months.
- Sample reports are counted apart (`sample = true`) and never mixed with real ones.
- A count under 5 is left empty. A "solved" count is also left empty when the unsolved rest is 1 to 4, because subtracting would give it away. So an empty "reported" means fewer than 5, while an empty "solved" only means not shown.

**Limit:** this rule works within one row. Someone who subtracts every other area from the `all` row could still work out a small area's count. The reports themselves are public one by one, so this reveals nothing new, but do not reuse the rule on private data.

## Ask it from an AI assistant

Build the warehouse first, then in Claude Code, from the project folder:

```powershell
claude mcp add jonokotha-analytics -- node scripts/mcp-analytics.mjs
```

Tools: `warehouse_info`, `monthly_trend`, `category_totals`. All read-only. The server has no network access and no key; it reads only the Parquet files.

## Checked on 11 December 2026

- Unit tests: `tests/unit/trends.test.tsx` and `tests/unit/warehouse.test.ts`, including a real build to Parquet and the MCP server reading it back.
- A build from the live public data: 6 reports, none of them sample, so almost every count is hidden. The transparency page says there are not enough reports yet.
- The chart was looked at with made-up numbers, at phone width and on desktop in dark mode. The report page was looked at with made-up numbers at phone width.

Not done: no scheduled rebuild (run it by hand), and `jonokotha-analytics` has not been connected to an AI client.
