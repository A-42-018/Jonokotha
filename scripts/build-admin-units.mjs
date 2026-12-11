// Builds supabase/seed/data/admin-units-bd.json (division > district > upazila > union) from the geoBoundaries gbOpen files for Bangladesh (ADM1 to ADM4)
// plus a licence-checked list of Bangla names. It NEVER invents a name: a unit without a Bangla name stops the build.
//
//   node scripts/build-admin-units.mjs --adm1 a1.geojson --adm2 a2.geojson [--adm3 a3.geojson] [--adm4 a4.geojson] --bangla names-bn.json [--out file]
//   node scripts/build-admin-units.mjs --fetch --bangla names-bn.json       (downloads the four files from the geoBoundaries API first; needs the network)
//
// --bangla is a JSON object { "<English shapeName>": "<Bangla name>" } from a source whose licence allows reuse; its name, link and licence go in
// --bangla-source "name|url|licence". geoBoundaries gbOpen is CC BY 3.0 IGO: keep the attribution in the output header (it is written there).
// ADM3 and ADM4 are optional: a file with only divisions and districts is valid. City corporations and wards are not in geoBoundaries and are added only
// from a sourced file in a later import.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { checkAdminUnits, findParent } from "./lib/area-data.mjs";

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };
const LEVELS = [["adm1", "division"], ["adm2", "district"], ["adm3", "upazila"], ["adm4", "union"]];

async function fetchLevel(adm) {
  const meta = await (await fetch(`https://www.geoboundaries.org/api/current/gbOpen/BGD/${adm.toUpperCase()}/`)).json();
  const geo = await (await fetch(meta.simplifiedGeometryGeoJSON ?? meta.gjDownloadURL)).json();
  return { geo, meta: { license: meta.licenseDetail ?? meta.boundaryLicense, build: meta.buildDate, url: meta.gjDownloadURL } };
}

const bnFile = arg("bangla");
if (!bnFile) { console.error("--bangla <names.json> is required: this script never invents Bangla names."); process.exit(1); }
const bn = JSON.parse(readFileSync(bnFile, "utf8"));
const [bnName, bnUrl, bnLicence] = (arg("bangla-source") ?? "").split("|");
if (!bnName || !bnUrl || !bnLicence) { console.error('--bangla-source "name|url|licence" is required (where the Bangla names come from, and under which licence).'); process.exit(1); }

const files = {};
for (const [adm] of LEVELS) {
  if (process.argv.includes("--fetch")) files[adm] = await fetchLevel(adm).catch((e) => { console.error(`could not fetch ${adm}: ${e.message}`); return null; });
  else if (arg(adm)) files[adm] = { geo: JSON.parse(readFileSync(arg(adm), "utf8")), meta: { license: "CC BY 3.0 IGO", build: null, url: "https://www.geoboundaries.org/" } };
}
if (!files.adm1 || !files.adm2) { console.error("at least ADM1 (divisions) and ADM2 (districts) are required."); process.exit(1); }

const units = [];
const missing = [];
let parents = [];
for (const [adm, level] of LEVELS) {
  const f = files[adm];
  if (!f) break;
  const here = [];
  for (const ft of f.geo.features) {
    const en = ft.properties.shapeName;
    const code = ft.properties.shapeID;
    if (!bn[en]) { missing.push(`${level}: ${en}`); continue; }
    const par = level === "division" ? null : findParent(ft, parents);
    if (level !== "division" && !par) { console.error(`no parent found for ${level} ${en}; build stopped`); process.exit(1); }
    units.push({ level, code, name_bn: bn[en], name_en: en, ...(par ? { parent_code: par.properties.shapeID } : {}) });
    here.push(ft);
  }
  parents = here;
}
if (missing.length) { console.error(`${missing.length} unit(s) have no Bangla name in ${bnFile}; nothing written:\n  ${missing.slice(0, 30).join("\n  ")}${missing.length > 30 ? "\n  ..." : ""}`); process.exit(1); }
const problems = checkAdminUnits(units);
if (problems.length) { console.error(problems.slice(0, 30).join("\n")); process.exit(1); }

const out = arg("out") ?? "supabase/seed/data/admin-units-bd.json";
mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({
  source: { name: "geoBoundaries gbOpen, Bangladesh (names and outlines); Bangla names: " + bnName, url: files.adm1.meta.url ?? "https://www.geoboundaries.org/", license: `${files.adm1.meta.license ?? "CC BY 3.0 IGO"}; Bangla names: ${bnLicence}`,
    fetched_at: new Date().toISOString().slice(0, 10), bangla_names_url: bnUrl, country: "BD" },
  units,
}, null, 1));
console.log(`wrote ${units.length} units to ${out}`);
