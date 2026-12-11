// node scripts/lakehouse.mjs [--warehouse warehouse]
// Run after scripts/warehouse.mjs. Adds that build to the Delta Lake tables in <warehouse>/delta and reads every version back
// with DuckDB. Writing needs Python with scripts/lakehouse-requirements.txt; set LAKEHOUSE_PYTHON if it is not plain "python".
import { existsSync } from "node:fs";
import { join } from "node:path";
import { readLakehouse, versions, writeLakehouse } from "./lib/lakehouse.mjs";

const i = process.argv.indexOf("--warehouse");
const warehouse = i > -1 ? process.argv[i + 1] : "warehouse";
if (!existsSync(join(warehouse, "meta.json"))) { console.error(`No warehouse in ${warehouse}. Build it first: node scripts/warehouse.mjs`); process.exit(2); }

console.log(await writeLakehouse(warehouse, { python: process.env.LAKEHOUSE_PYTHON || "python" }));
console.log("\nReal reports, all areas, by month, as DuckDB reads each version (an empty count means fewer than 5, or not shown):");
for (const version of versions(warehouse, "monthly")) {
  const rows = await readLakehouse(warehouse, "monthly", { version });
  console.log(`  version ${version}: ${rows.length ? rows.map((r) => `${r.month} reported ${r.reported ?? "-"} solved ${r.solved ?? "-"}`).join("; ") : "no rows"}${rows[0] ? ` (built ${rows[0].built_at})` : ""}`);
}
