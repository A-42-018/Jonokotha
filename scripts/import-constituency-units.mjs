// Sends supabase/seed/data/constituency-units-bd.json to POST /api/v1/admin/constituency-units/import in batches of at most 500. Run
// scripts/check-constituency-units.mjs first. Needs an ADMIN session cookie (the API has no bearer tokens). Staging before production.
//
//   node scripts/import-constituency-units.mjs --check | --out dir | --post https://host --cookie "sb-...=..."
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { batches, checkSource } from "./lib/area-data.mjs";

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };
const file = arg("file") ?? "supabase/seed/data/constituency-units-bd.json";
if (!existsSync(file)) { console.error(`${file} does not exist. It is transcribed by a person from the delimitation gazette and checked with scripts/check-constituency-units.mjs. Nothing was imported.`); process.exit(1); }
const doc = JSON.parse(readFileSync(file, "utf8"));
const bad = checkSource(doc.source, { needsReviewer: true });
if (bad.length || !Array.isArray(doc.items) || !doc.items.length) { console.error([...bad, ...(doc.items?.length ? [] : ["no items"])].join("\n")); process.exit(1); }
console.log(`OK    ${doc.items.length} constituencies, source "${doc.source.name}" (${doc.source.fetched_at}), reviewed by ${doc.source.reviewed_by}.`);
if (process.argv.includes("--check")) process.exit(0);

const parts = batches(doc.items, 500).map((items) => ({ source: { name: doc.source.name, url: doc.source.url, license: doc.source.license, fetched_at: doc.source.fetched_at, reviewed_by: doc.source.reviewed_by, country: "BD" }, items }));
if (arg("out")) { mkdirSync(arg("out"), { recursive: true }); parts.forEach((p, i) => writeFileSync(`${arg("out")}/constituency-units-${i + 1}.json`, JSON.stringify(p))); console.log(`wrote ${parts.length} batch file(s) to ${arg("out")}`); }
if (arg("post")) {
  if (!arg("cookie")) { console.error("--cookie is required with --post (an admin session)"); process.exit(1); }
  for (const [i, p] of parts.entries()) {
    const res = await fetch(`${arg("post").replace(/\/$/, "")}/api/v1/admin/constituency-units/import`, { method: "POST", headers: { "content-type": "application/json", cookie: arg("cookie"), origin: arg("post").replace(/\/$/, "") }, body: JSON.stringify(p) });
    console.log(`batch ${i + 1}/${parts.length}: HTTP ${res.status}`);
    if (!res.ok) { console.error(await res.text()); process.exit(1); }
  }
}
