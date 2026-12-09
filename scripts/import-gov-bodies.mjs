// Sends supabase/seed/data/gov-bodies-bd.json to POST /api/v1/admin/gov/import in batches of at most 500 (parents first). Run scripts/check-gov-bodies.mjs first.
// Needs an ADMIN session cookie (the API has no bearer tokens). Staging before production. Imported bodies are DRAFTS; people are never imported (office holders
// are entered one by one in the admin screen, each with its own source).
//
//   node scripts/import-gov-bodies.mjs --check | --out dir | --post https://host --cookie "sb-...=..."
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { batches, checkGovBodies, checkSource } from "./lib/gov-data.mjs";

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };
const file = arg("file") ?? "supabase/seed/data/gov-bodies-bd.json";
if (!existsSync(file)) { console.error(`${file} does not exist. It is written by a person from the Cabinet Division's official list and checked with scripts/check-gov-bodies.mjs. Nothing was imported.`); process.exit(1); }
const doc = JSON.parse(readFileSync(file, "utf8"));
const bad = [...checkSource(doc.source), ...checkGovBodies(doc.items ?? [])];
if (bad.length) { console.error(bad.slice(0, 60).join("\n")); process.exit(1); }
console.log(`OK    ${doc.items.length} bodies, source "${doc.source.name}" (${doc.source.fetched_at}).`);
if (process.argv.includes("--check")) process.exit(0);

const parts = batches(doc.items, 500).map((items) => ({ source: { name: doc.source.name, url: doc.source.url, license: doc.source.license, fetched_at: doc.source.fetched_at }, items }));
if (arg("out")) { mkdirSync(arg("out"), { recursive: true }); parts.forEach((p, i) => writeFileSync(`${arg("out")}/gov-bodies-${i + 1}.json`, JSON.stringify(p))); console.log(`wrote ${parts.length} batch file(s) to ${arg("out")}`); }
if (arg("post")) {
  if (!arg("cookie")) { console.error("--cookie is required with --post (an admin session)"); process.exit(1); }
  const host = arg("post").replace(/\/$/, "");
  for (const [i, p] of parts.entries()) {
    const res = await fetch(`${host}/api/v1/admin/gov/import`, { method: "POST", headers: { "content-type": "application/json", cookie: arg("cookie"), origin: host }, body: JSON.stringify(p) });
    console.log(`batch ${i + 1}/${parts.length}: HTTP ${res.status}`);
    if (!res.ok) { console.error(await res.text()); process.exit(1); }
  }
}
