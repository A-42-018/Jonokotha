// npm run fingerprints -- [--out published.json] [--app https://host]
// Reads the PUBLIC daily fingerprints (GET /api/v1/audit/fingerprints; counts and hashes, no personal data) and prints one `day=hash` line per day,
// ready to paste into a place the database owner cannot edit (a pinned post, an outside repository). With --out it also writes the JSON file that
// `npm run verify:chain -- export.json --published published.json` reads. It only reads; it posts nothing anywhere.
import { writeFileSync } from "node:fs";
const a = process.argv.slice(2), opt = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
const app = (opt("--app") ?? process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
let body;
try {
  const r = await fetch(`${app}/api/v1/audit/fingerprints?limit=400`, { signal: AbortSignal.timeout(20_000) });
  if (!r.ok) { console.error(`${app} answered ${r.status}`); process.exit(1); }
  body = await r.json();
} catch (e) { console.error(`Cannot reach ${app} (${e.cause?.code ?? e.message})`); process.exit(1); }
const list = body?.data?.fingerprints ?? [];
if (!list.length) { console.log(`No fingerprints recorded yet at ${app}.`); process.exit(2); }
const map = {};
for (const f of [...list].reverse()) { map[f.day] = f.fingerprint; console.log(`${f.day}=${f.fingerprint}`); }
if (opt("--out")) { writeFileSync(opt("--out"), JSON.stringify(map, null, 2)); console.error(`Wrote ${list.length} days to ${opt("--out")}`); }
