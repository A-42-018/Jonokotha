// Coverage check for .claude/master-plan-final-round.md (PM tool, not product code).
// Fails (exit 1) if any item in Appendix A has no valid package, no due date or a bad status,
// if any CSV row (C-01..C-31), judging criterion (J-C1..J-C6) or deliverable (J-D1..J-D6) is missing,
// or if a package in the order table is missing from Appendix B.
// Usage: node .claude/coverage-check.mjs            (ownership check)
//        node .claude/coverage-check.mjs --freeze   (also fails if an item due on or before 26 Dec is not Done)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const text = readFileSync(join(here, "master-plan-final-round.md"), "utf8");
const freeze = process.argv.includes("--freeze");
const errors = [];

const section = (start, end) => {
  const a = text.indexOf(start);
  if (a < 0) { errors.push(`missing section: ${start}`); return ""; }
  const b = end ? text.indexOf(end, a + start.length) : -1;
  return text.slice(a, b < 0 ? undefined : b);
};
const rows = (block) => block.split("\n")
  .filter((l) => l.startsWith("| ") && !/^\|\s*-/.test(l))
  .map((l) => l.slice(1, -1).split("|").map((c) => c.trim()))
  .slice(1); // drop header row

// Packages defined in Appendix B, plus tier 5 packages, plus USER and DECISION.
const statusRows = rows(section("## Appendix B", null));
const packages = new Set(statusRows.map((r) => r[0]));
for (const r of rows(section("### Tier 5", "## 6."))) if (/^P5-\d+$/.test(r[0])) packages.add(r[0]);
packages.add("USER"); packages.add("DECISION");

// Every package named in the order table must have a status row.
for (const r of rows(section("## 4. Order of work", "## 5."))) {
  const name = r[1] ?? "";
  const m = name.match(/^(BM-\d+|J-\d+|WP [A-Z0-9]+|SEC-\d+|PERF)\b/);
  if (m && !packages.has(m[1])) errors.push(`order table names ${m[1]} but Appendix B has no row for it`);
}

const coverage = rows(section("## Appendix A", "## Appendix B"));
const ids = new Set();
const okStatus = new Set(["Open", "In progress", "Done"]);
const months = { Dec: 11, Jan: 0 };
const dueDate = (due) => {
  const m = due.match(/^(\d{1,2}) (Dec|Jan)(?: (\d{4}))?$/);
  if (!m) return null;
  return new Date(Number(m[3] ?? 2026), months[m[2]], Number(m[1]));
};
const finalDay = new Date(2026, 11, 26);

for (const r of coverage) {
  const [id, source, item, pkg, due, status] = r;
  if (r.length !== 6) { errors.push(`${id ?? "?"}: expected 6 cells, found ${r.length}`); continue; }
  if (ids.has(id)) errors.push(`${id}: duplicate id`);
  ids.add(id);
  if (!item) errors.push(`${id}: no item text`);
  if (!pkg) errors.push(`${id}: no package`);
  else if (!packages.has(pkg)) errors.push(`${id}: package "${pkg}" is not defined`);
  const d = dueDate(due ?? "");
  if (!d) errors.push(`${id}: due date "${due}" is missing or not like "13 Dec" / "31 Jan 2027"`);
  if (!okStatus.has(status)) errors.push(`${id}: status "${status}" must be Open, In progress or Done`);
  if (freeze && d && d <= finalDay && status !== "Done") errors.push(`${id}: due ${due} but status is ${status}`);
  if (!source) errors.push(`${id}: no source`);
}

const need = [
  ...Array.from({ length: 31 }, (_, i) => `C-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 6 }, (_, i) => `J-C${i + 1}`),
  ...Array.from({ length: 6 }, (_, i) => `J-D${i + 1}`),
];
for (const id of need) if (!ids.has(id)) errors.push(`${id}: required item is missing from Appendix A`);

const counts = {};
for (const r of coverage) counts[r[5]] = (counts[r[5]] ?? 0) + 1;
console.log(`items: ${coverage.length}  packages known: ${packages.size}  status: ${JSON.stringify(counts)}${freeze ? "  (freeze mode)" : ""}`);
if (errors.length) {
  console.error(`FAIL: ${errors.length} problem(s)`);
  for (const e of errors) console.error(`- ${e}`);
  process.exit(1);
}
console.log("OK: every item has a package, a due date and a valid status");
