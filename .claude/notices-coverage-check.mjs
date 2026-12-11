// Coverage check for .claude/notices-track-plan.md (planning tool, not product code).
// Fails (exit 1) if any item in Appendix A has no package, names a package not in Appendix B,
// has a bad status or a duplicate id; if a required item (F1-F6, V-G1-V-G9, V-E1-V-E7) is missing;
// if a package described in section 6 has no row in Appendix B; or if a package covers no item.
// Usage: node .claude/notices-coverage-check.mjs            (ownership check)
//        node .claude/notices-coverage-check.mjs --freeze   (also fails unless every item is Done)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const text = readFileSync(join(here, "notices-track-plan.md"), "utf8").replace(/\r\n/g, "\n");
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
  .map((l) => l.trim().slice(1, -1).split("|").map((c) => c.trim()))
  .slice(1); // drop the header row

const packages = new Set(rows(section("## Appendix B", null)).map((r) => r[0]));
const known = new Set([...packages, "USER"]);

// Every package described in section 6 must have a status row.
for (const m of section("## 6. Work packages", "## 7.").matchAll(/^### (NT-[A-Z0-9]+)\b/gm)) {
  if (!packages.has(m[1])) errors.push(`section 6 describes ${m[1]} but Appendix B has no row for it`);
}

const coverage = rows(section("## Appendix A", "## Appendix B"));
const ids = new Set();
const used = new Set();
const okStatus = new Set(["Open", "In progress", "Done"]);
for (const r of coverage) {
  const [id, source, item, pkg, status] = r;
  if (r.length !== 5) { errors.push(`${id ?? "?"}: expected 5 cells, found ${r.length}`); continue; }
  if (ids.has(id)) errors.push(`${id}: duplicate id`);
  ids.add(id);
  if (!source) errors.push(`${id}: no source`);
  if (!item) errors.push(`${id}: no item text`);
  const list = (pkg ?? "").split(",").map((p) => p.trim()).filter(Boolean);
  if (!list.length) errors.push(`${id}: no package`);
  for (const p of list) {
    if (!known.has(p)) errors.push(`${id}: package "${p}" is not defined in Appendix B`);
    used.add(p);
  }
  if (!okStatus.has(status)) errors.push(`${id}: status "${status}" must be Open, In progress or Done`);
  if (freeze && status !== "Done") errors.push(`${id}: status is ${status}, not Done`);
}

const need = [
  ...Array.from({ length: 6 }, (_, i) => `F${i + 1}`),
  ...Array.from({ length: 9 }, (_, i) => `V-G${i + 1}`),
  ...Array.from({ length: 7 }, (_, i) => `V-E${i + 1}`),
];
for (const id of need) if (!ids.has(id)) errors.push(`${id}: required item is missing from Appendix A`);
for (const p of packages) if (!used.has(p)) errors.push(`${p}: package covers no item in Appendix A`);

const counts = {};
for (const r of coverage) counts[r[4]] = (counts[r[4]] ?? 0) + 1;
console.log(`items: ${coverage.length}  packages: ${packages.size}  status: ${JSON.stringify(counts)}${freeze ? "  (freeze mode)" : ""}`);
if (errors.length) {
  console.error(`FAIL: ${errors.length} problem(s)`);
  for (const e of errors) console.error(`- ${e}`);
  process.exit(1);
}
console.log("OK: every item has a known package and a valid status; every package covers an item");
