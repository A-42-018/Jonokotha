// node --env-file=.env scripts/warehouse.mjs [--input rows.json] [--out warehouse]
// Builds the warehouse (Parquet) and a static report from the public view of reports. It reads with the public (anonymous) key,
// so it sees exactly what any visitor sees. --input reads rows from a file instead, without any network.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { aggregate, readTable, writeWarehouse } from "./lib/warehouse.mjs";
import { reportHtml } from "./lib/warehouse-report.mjs";

const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : fallback; };
const out = arg("--out", "warehouse");
const input = arg("--input");

async function publicRows() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) { console.error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (node --env-file=.env …), or use --input."); process.exit(2); }
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const res = await fetch(`${url}/rest/v1/public_cases?select=created_at,category,constituency_key,status_detail,is_demo&order=ref`, { headers: { apikey: key, authorization: `Bearer ${key}`, range: `${from}-${from + 999}` } });
    if (!res.ok) { console.error(`The database answered ${res.status}.`); process.exit(1); }
    const page = await res.json();
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

const rows = input ? JSON.parse(readFileSync(input, "utf8")) : await publicRows();
const meta = { built_at: new Date().toISOString(), source_rows: rows.length, sample_rows: rows.filter((r) => r.is_demo).length, source: input ? "file" : "public_cases" };
await writeWarehouse(out, aggregate(rows), meta);
const sets = [];
for (const [title, sample] of [["Real reports", false], ["Sample reports (invented, for demonstration)", true]]) {
  sets.push({ title, monthly: await readTable(out, "monthly", { sample }), categories: await readTable(out, "categories", { sample }) });
}
writeFileSync(join(out, "report.html"), await reportHtml(sets, meta));
console.log(`${meta.source_rows} public reports (${meta.sample_rows} sample). Wrote ${out}/monthly.parquet, categories.parquet and report.html.`);
