// Sends supabase/seed/data/admin-units-bd.json to the server in batches of at most 500 (POST /api/v1/admin/admin-units/import). The data file is built by
// scripts/build-admin-units.mjs from sourced files only. Needs an ADMIN session: pass its cookie header, because the API has no bearer tokens.
//
//   node scripts/import-admin-units.mjs --check                         validate only (no network)
//   node scripts/import-admin-units.mjs --out dir                       write the batch bodies to dir/admin-units-<n>.json (for curl or the admin console)
//   node scripts/import-admin-units.mjs --post https://host --cookie "sb-...=..."   send them (staging first, then production)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { batches, checkAdminUnits, checkSource } from "./lib/area-data.mjs";

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };
const file = arg("file") ?? "supabase/seed/data/admin-units-bd.json";
if (!existsSync(file)) { console.error(`${file} does not exist. Build it first with scripts/build-admin-units.mjs (it needs sourced files and a Bangla-name list). Nothing was imported.`); process.exit(1); }
const doc = JSON.parse(readFileSync(file, "utf8"));
const bad = [...checkSource(doc.source), ...checkAdminUnits(doc.units ?? [])];
if (bad.length) { console.error(bad.slice(0, 40).join("\n")); process.exit(1); }
console.log(`OK    ${doc.units.length} units, source "${doc.source.name}" (${doc.source.fetched_at}).`);
if (process.argv.includes("--check")) process.exit(0);

const parts = batches(doc.units, 500).map((units) => ({ source: { name: doc.source.name, url: doc.source.url, license: doc.source.license, fetched_at: doc.source.fetched_at, country: doc.source.country ?? "BD" }, units }));
if (arg("out")) { mkdirSync(arg("out"), { recursive: true }); parts.forEach((p, i) => writeFileSync(`${arg("out")}/admin-units-${i + 1}.json`, JSON.stringify(p))); console.log(`wrote ${parts.length} batch file(s) to ${arg("out")}`); }
if (arg("post")) {
  if (!arg("cookie")) { console.error("--cookie is required with --post (an admin session)"); process.exit(1); }
  for (const [i, p] of parts.entries()) {
    const res = await fetch(`${arg("post").replace(/\/$/, "")}/api/v1/admin/admin-units/import`, { method: "POST", headers: { "content-type": "application/json", cookie: arg("cookie"), origin: arg("post").replace(/\/$/, "") }, body: JSON.stringify(p) });
    console.log(`batch ${i + 1}/${parts.length}: HTTP ${res.status}`);
    if (!res.ok) { console.error(await res.text()); process.exit(1); }
  }
}
