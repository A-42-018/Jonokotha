// The lakehouse layer over the warehouse: the same public counts kept as Delta Lake tables, an open table format with a
// transaction log, so that every build stays readable as its own version. Written with the delta-rs library (Python,
// scripts/lakehouse_write.py) and read with DuckDB's Delta extension. Only the counts the warehouse already holds go in.
import { DuckDBInstance } from "@duckdb/node-api";
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { readMeta } from "./warehouse.mjs";

const COLUMN = { monthly: "month", categories: "category" };
const WRITER = join("scripts", "lakehouse_write.py");   // run from the project folder, like the other scripts
const quoted = (path) => `'${path.replaceAll("\\", "/").replaceAll("'", "''")}'`;

async function withDb(work) {
  const db = await (await DuckDBInstance.create(":memory:")).connect();
  try { return await work(db, async (sql) => (await db.runAndReadAll(sql)).getRowObjectsJson()); }
  finally { db.closeSync(); }
}

/** Adds the current warehouse build as a new version of each Delta table under <warehouse>/delta. Returns what the writer printed. */
export async function writeLakehouse(warehouse, { python = "python" } = {}) {
  const built_at = readMeta(warehouse).built_at;
  const tables = await withDb(async (_, rows) => {
    const out = {};
    for (const name of Object.keys(COLUMN)) out[name] = (await rows(`select * from read_parquet(${quoted(join(warehouse, `${name}.parquet`))})`)).map((r) => ({ ...r, built_at }));
    return out;
  });
  const run = spawnSync(python, ["-I", WRITER, join(warehouse, "delta")], { input: JSON.stringify(tables), encoding: "utf8" });
  if (run.status !== 0) throw new Error(`The Delta writer failed: ${(run.stderr || run.error?.message || "").trim().split("\n").pop()}`);
  return run.stdout.trim();
}

/** The versions a Delta table has, oldest first, read from its transaction log. */
export const versions = (warehouse, table) => readdirSync(join(warehouse, "delta", table, "_delta_log")).filter((f) => /^\d{20}\.json$/.test(f)).map((f) => Number(f.slice(0, 20))).sort((a, b) => a - b);

/**
 * Rows of one Delta table for one area, at the latest version or an earlier one.
 * @param {string} warehouse
 * @param {string} table
 * @param {{ area?: string, sample?: boolean, version?: number }} [options]
 */
export async function readLakehouse(warehouse, table, { area = "all", sample = false, version } = {}) {
  const column = COLUMN[table];
  if (!column) throw new Error("unknown table");
  if (!/^[a-z0-9-]{1,60}$/.test(area)) throw new Error("bad area");
  if (version !== undefined && !(Number.isInteger(version) && version >= 0)) throw new Error("bad version");
  return withDb(async (db, rows) => {
    await db.run("install delta");   // from DuckDB's own repository; a no-op once it is on the machine
    await db.run("load delta");
    const source = `delta_scan(${quoted(join(warehouse, "delta", table))}${version === undefined ? "" : `, version = ${version}`})`;
    return rows(`select "${column}", reported, solved, built_at from ${source} where area = '${area}' and sample = ${sample ? "true" : "false"} order by "${column}"`);
  });
}
