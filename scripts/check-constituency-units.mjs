// Checks supabase/seed/data/constituency-units-bd.json (which units each of the 300 seats covers, transcribed from the Election Commission delimitation
// gazette by a person, with the gazette URL, the date checked and a second reviewer) against the seat list and the admin-unit file. Needs no network.
//
//   node scripts/check-constituency-units.mjs [--file f] [--units admin-units-bd.json] [--seats mps-13th-2026-11-16.json]
// Prints the coverage (how many seats have units: partial coverage is shown honestly in the app) and a 10% sample for the second person to re-check against the gazette.
import { existsSync, readFileSync } from "node:fs";
import { checkConstituencyUnits, checkSource, coverage, reviewSample } from "./lib/area-data.mjs";

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };
const file = arg("file") ?? "supabase/seed/data/constituency-units-bd.json";
const unitsFile = arg("units") ?? "supabase/seed/data/admin-units-bd.json";
const seatsFile = arg("seats") ?? "supabase/seed/data/mps-13th-2026-11-16.json";
for (const f of [file, unitsFile, seatsFile]) if (!existsSync(f)) { console.error(`${f} does not exist. The constituency-unit file is transcribed by a person from the delimitation gazette; it is not generated and not guessed. Nothing was checked.`); process.exit(1); }
const doc = JSON.parse(readFileSync(file, "utf8"));
const seats = new Set(JSON.parse(readFileSync(seatsFile, "utf8")).seats.map((s) => s.key));
const units = new Set(JSON.parse(readFileSync(unitsFile, "utf8")).units.map((u) => u.code));
const bad = [...checkSource(doc.source, { needsReviewer: true }), ...checkConstituencyUnits(doc.items ?? [], seats, units)];
if (bad.length) { console.error(bad.slice(0, 50).join("\n")); process.exit(1); }
const cov = coverage(doc.items, seats.size);
console.log(`OK    ${cov.linked} of ${cov.total} seats have units (${cov.percent}%). Source "${doc.source.name}", checked ${doc.source.fetched_at}, second reviewer ${doc.source.reviewed_by}.`);
console.log("Second-person sample (re-check these against the gazette):");
for (const it of reviewSample(doc.items)) console.log(`  ${it.constituency_key}: ${it.unit_codes.join(", ")}`);
