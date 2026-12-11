// WP D: a small analytical copy of the PUBLIC data, kept as Parquet files and read with DuckDB. Only counts are stored:
// no reference, no title, no text, no place finer than the constituency. Used by scripts/warehouse.mjs and scripts/mcp-analytics.mjs.
import { DuckDBInstance } from "@duckdb/node-api";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const MIN_GROUP = 5;
const SOLVED = new Set(["resolved", "closed"]);

/** Same rule as the app (src/lib/trends.ts): under five is hidden, and so is anything subtraction would reveal. */
export function hideSmall(reported, solved) {
  if (reported < MIN_GROUP) return { reported: null, solved: null };
  const rest = reported - solved;
  return { reported, solved: solved < MIN_GROUP || (rest > 0 && rest < MIN_GROUP) ? null : solved };
}

const monthInDhaka = (iso) => new Date(Date.parse(iso) + 6 * 3_600_000).toISOString().slice(0, 7);

/** Counts by month and by category, for each constituency and for "all". Sample reports are counted apart from real ones. */
export function aggregate(rows) {
  const monthly = new Map(), categories = new Map();
  const add = (map, parts, solved) => {
    const key = JSON.stringify(parts);
    const v = map.get(key) ?? { parts, reported: 0, solved: 0 };
    v.reported += 1; v.solved += solved ? 1 : 0;
    map.set(key, v);
  };
  for (const r of rows) {
    const sample = !!r.is_demo, solved = SOLVED.has(r.status_detail);
    for (const area of ["all", r.constituency_key].filter(Boolean)) {
      add(monthly, [area, sample, monthInDhaka(r.created_at)], solved);
      add(categories, [area, sample, r.category], solved);
    }
  }
  const rowsOf = (map, third) => [...map.values()]
    .map(({ parts: [area, sample, x], reported, solved }) => ({ area, sample, [third]: x, ...hideSmall(reported, solved) }))
    .sort((a, b) => `${a.area}|${a.sample}|${a[third]}`.localeCompare(`${b.area}|${b.sample}|${b[third]}`));
  return { monthly: rowsOf(monthly, "month"), categories: rowsOf(categories, "category") };
}

const quoted = (path) => `'${path.replaceAll("\\", "/").replaceAll("'", "''")}'`;
const TABLES = { monthly: "month", categories: "category" };

async function connect() {
  return (await DuckDBInstance.create(":memory:")).connect();
}

export async function writeWarehouse(dir, data, meta) {
  mkdirSync(dir, { recursive: true });
  const db = await connect();
  try {
    for (const [table, column] of Object.entries(TABLES)) {
      await db.run(`create table ${table}(area varchar, sample boolean, "${column}" varchar, reported integer, solved integer)`);
      // The rows go in as one JSON text, so DuckDB does the typing and empty counts stay empty.
      const file = join(dir, `${table}.json`);
      writeFileSync(file, JSON.stringify(data[table]));
      if (data[table].length) await db.run(`insert into ${table} select area, sample, "${column}", reported, solved from read_json(${quoted(file)}, columns = {area: 'varchar', sample: 'boolean', "${column}": 'varchar', reported: 'integer', solved: 'integer'})`);
      rmSync(file);
      await db.run(`copy ${table} to ${quoted(join(dir, `${table}.parquet`))} (format parquet)`);
    }
  } finally { db.closeSync(); }
  writeFileSync(join(dir, "meta.json"), JSON.stringify(meta, null, 2));
}

/** Rows of one table for one area, from the Parquet file. */
export async function readTable(dir, table, { area = "all", sample = false } = {}) {
  const column = TABLES[table];
  if (!column) throw new Error("unknown table");
  if (!/^[a-z0-9-]{1,60}$/.test(area)) throw new Error("bad area");
  const db = await connect();
  try {
    const reader = await db.runAndReadAll(`select "${column}", reported, solved from read_parquet(${quoted(join(dir, `${table}.parquet`))}) where area = '${area}' and sample = ${sample ? "true" : "false"} order by "${column}"`);
    return reader.getRowObjectsJson();
  } finally { db.closeSync(); }
}

export const readMeta = (dir) => JSON.parse(readFileSync(join(dir, "meta.json"), "utf8"));
