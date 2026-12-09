// Checks supabase/seed/data/gov-bodies-bd.json (ministries, divisions and other bodies with their official links) before anything is imported. Needs no
// network and no database. The file is made by a person from the Cabinet Division's official list (and each body's own site), with the page address,
// the licence or terms, and the date it was checked; nothing here fetches or guesses.
//
//   node scripts/check-gov-bodies.mjs [--file f]
// Exit 0 = the file can be imported (as drafts: a different person still verifies every body in the admin screen).
import { existsSync, readFileSync } from "node:fs";
import { checkGovBodies, checkSource, summarize } from "./lib/gov-data.mjs";

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };
const file = arg("file") ?? "supabase/seed/data/gov-bodies-bd.json";
if (!existsSync(file)) { console.error(`${file} does not exist. The list of bodies is written by a person from the Cabinet Division's official list; it is not generated and not guessed. Nothing was checked.`); process.exit(1); }
const doc = JSON.parse(readFileSync(file, "utf8"));
const bad = [...checkSource(doc.source), ...checkGovBodies(doc.items ?? [])];
if (bad.length) { console.error(bad.slice(0, 60).join("\n") + (bad.length > 60 ? `\n... and ${bad.length - 60} more` : "")); process.exit(1); }
const s = summarize(doc.items);
console.log(`OK    ${s.total} bodies from "${doc.source.name}" (fetched ${doc.source.fetched_at}, licence: ${doc.source.license}).`);
console.log(`      kinds: ${JSON.stringify(s.kinds)}; levels: ${JSON.stringify(s.levels)}; ${s.withoutWebsite} without an official website.`);
console.log("      Imported bodies are drafts. A different person verifies each one in /admin/gov before it is public.");
