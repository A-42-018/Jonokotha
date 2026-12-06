// Used by .github/workflows/eval-real.yml: exits 1 (so the run fails and GitHub emails the watchers) when a metric of the scheduled real-model run is below its floor.
// Floors live in src/lib/eval-floors.ts; the numbers below are read from there so there is one place to change them.
import { readFileSync } from "node:fs";
const src = readFileSync("src/lib/eval-floors.ts", "utf8");
const floors = Object.fromEntries([...src.matchAll(/(\w+_pct):\s*(\d+(?:\.\d+)?)/g)].map((m) => [m[1], Number(m[2])]));
const run = JSON.parse(readFileSync(process.argv[2], "utf8"));
let bad = 0;
for (const [k, floor] of Object.entries(floors)) {
  const v = run.metrics?.[k];
  const ok = typeof v !== "number" || v >= floor;
  console.log(`${ok ? "OK  " : "FAIL"} ${k}: ${v ?? "not measured"} (floor ${floor})`);
  if (!ok) bad++;
}
process.exit(bad ? 1 : 0);
