#!/usr/bin/env node
// NT-C1: try one official page before registering it as a source. Reads robots.txt, fetches the page politely, runs the chosen parser and prints what the
// collector WOULD read. Writes nothing and needs no database. Read the site's licence or terms yourself: this tool cannot.
//   node scripts/check-notice-source.mjs <https address> <parser>
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

const load = async (path) => (await runnerImport(fileURLToPath(new URL(path, import.meta.url)), { configFile: false, logLevel: "error" })).module;

const [url, parser] = process.argv.slice(2);
const { NOTICE_PARSERS, parseNotices } = await load("../src/lib/ingest/parsers/index.ts");
if (!url || !NOTICE_PARSERS.includes(parser)) {
  console.error(`Usage: node scripts/check-notice-source.mjs <https address> <${NOTICE_PARSERS.join("|")}>`);
  process.exit(2);
}
const { politeFetch } = await load("../src/lib/ingest/fetcher.ts");
const res = await politeFetch(url, { minIntervalMs: 5000, maxBytes: 5_242_880 }, {});
console.log(`fetch: ${res.outcome}  http: ${res.httpStatus ?? "-"}  bytes: ${res.bytes ?? "-"}  robots allows: ${res.robotsAllowed ?? "unknown"}`);
if (res.outcome !== "ok" || res.body === undefined) {
  if (res.error) console.log(`reason: ${res.error}`);
  process.exit(1);
}
const { BANGLADESH } = await load("../src/lib/country/bd.ts");
const { domainAllowed } = await load("../src/lib/notice-rules.ts");
const suffixes = BANGLADESH.gov.domainSuffixes;
if (!domainAllowed(url, suffixes)) console.log(`note: ${new URL(url).hostname} is not under ${suffixes.join(", ")}; an administrator must add it to the official domains first.`);
let items;
try {
  items = parseNotices(parser, res.body, { baseUrl: url, timeZone: (await load("../src/lib/country/bd.ts")).BANGLADESH.timezone });
} catch (e) {
  console.log(`parse failed: ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
}
console.log(`found ${items.length} item(s); the first ${Math.min(items.length, 10)}:`);
for (const i of items.slice(0, 10)) {
  console.log(`- ${i.title}\n  ${i.url}\n  kind: ${i.kind ?? "?"}  issued: ${i.issued_on ?? "?"}  closes: ${i.closes_at ?? "-"}  memo: ${i.memo_no ?? "-"}  files: ${i.attachments.length}`);
}
