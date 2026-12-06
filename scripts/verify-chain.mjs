// npm run verify:chain -- export.json [--published published.json | --published 2026-12-06=<hex> ...]
// Offline: reads one export file and checks it. Never opens a network connection or a database.
// Exit 0 = the chain and every fingerprint in the file are consistent; 1 = a break was found; 2 = the input could not be read.
// How to get the file: an administrator calls GET /api/v1/audit/chain (and GET /api/v1/audit/fingerprints) and saves the answers as
// {"events": [...], "fingerprints": [...]}; docs/aibc/tamper-evident-history.md shows the steps.
import { readFileSync } from "node:fs";
import { verifyChain } from "./lib/chain-verify.mjs";

const args = process.argv.slice(2);
const file = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--published");
const published = {};
for (let i = 0; i < args.length; i++) {
  if (args[i] !== "--published" || !args[i + 1]) continue;
  const v = args[++i];
  const m = /^(\d{4}-\d{2}-\d{2})=([0-9a-f]{64})$/.exec(v);
  if (m) published[m[1]] = m[2];
  else try { Object.assign(published, JSON.parse(readFileSync(v, "utf8"))); } catch { console.error(`Cannot read published fingerprints from ${v}`); process.exit(2); }
}
if (!file) { console.error("Usage: node scripts/verify-chain.mjs export.json [--published file.json | --published YYYY-MM-DD=<hex>]"); process.exit(2); }
let exp;
try { exp = JSON.parse(readFileSync(file, "utf8")); } catch { console.error(`Cannot read ${file} as JSON`); process.exit(2); }
if (exp && typeof exp === "object" && exp.data && !exp.events) exp = exp.data;   // the API wraps answers in {data}
const r = verifyChain(exp, { published });
for (const p of r.problems.slice(0, 50)) console.log(`FAIL  [${p.code}] ${p.message}`);
if (r.problems.length > 50) console.log(`... and ${r.problems.length - 50} more`);
console.log(r.ok
  ? `OK    ${r.stats.cases} cases, ${r.stats.events} events, ${r.stats.fingerprints} daily fingerprints, ${r.stats.published} published copies: no break found.\nNote: this shows the file is consistent. Only fingerprints published outside the database show that the database itself was not rewritten.`
  : `\n${r.problems.length} problem(s). The history in this file has been changed, or the file is incomplete.`);
process.exit(r.ok ? 0 : 1);
