// npm run check:flags — prints which NEXT_PUBLIC_FLAG_* host switches are on in the environment this runs in (process env, then .env.local and .env
// in the project root; the shell wins). Reads only the names found in src/lib/flags*.ts, prints on/off and never any other value.
// Options: --helper  require the Dadu helper switch (exit 1 if DADU is not on). --json  machine-readable.
// Next.js reads these at BUILD time: a change on the host needs a redeploy. Database switches (/admin/flags) are separate and not read here.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd(), args = new Set(process.argv.slice(2));
const env = { ...process.env };
for (const f of process.env.CHECK_FLAGS_NO_FILES === "1" ? [] : [".env", ".env.local"]) {
  const p = join(root, f); if (!existsSync(p)) continue;
  for (const line of readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = /^\s*(NEXT_PUBLIC_FLAG_[A-Z0-9_]+)\s*=\s*"?([^"#\s]*)"?/.exec(line);
    if (m && !(m[1] in process.env)) env[m[1]] = m[2];
  }
}
const dir = join(root, "src/lib");
const names = new Set();
for (const f of readdirSync(dir).filter((x) => /^flags.*\.ts$/.test(x))) for (const m of readFileSync(join(dir, f), "utf8").matchAll(/NEXT_PUBLIC_FLAG_[A-Z0-9_]+(?=\b)/g)) names.add(m[0]);
const umbrella = { NEXT_PUBLIC_FLAG_RELEASE11: "every Release 1.1 page", NEXT_PUBLIC_FLAG_RELEASE2: "every Release 2 page" };
const helper = ["NEXT_PUBLIC_FLAG_DADU", "NEXT_PUBLIC_FLAG_DADU_AI", "NEXT_PUBLIC_FLAG_DADU_VOICE"];
const on = (n) => env[n] === "1";
const rows = [...names].sort().map((n) => ({ name: n, on: on(n), note: umbrella[n] ?? (helper.includes(n) ? "Dadu helper" : "") }));
if (args.has("--json")) console.log(JSON.stringify(rows, null, 2));
else {
  for (const r of rows) console.log(`${r.on ? "ON " : "off"}  ${r.name}${r.note ? `  (${r.note})` : ""}`);
  console.log(`\n${rows.filter((r) => r.on).length} of ${rows.length} host switches on. Only the value 1 counts as on.`);
  console.log(on(helper[0]) ? "Dadu helper: ON (button on every page)" + (on(helper[1]) ? ", AI answers on" : ", AI answers off") + (on(helper[2]) ? ", voice on" : ", voice off")
    : "Dadu helper: OFF. Set NEXT_PUBLIC_FLAG_DADU=1 on the host and redeploy; then switch the database rows helper, helper_ai, helper_speech in /admin/flags.");
}
if (args.has("--helper") && !on(helper[0])) { console.error("NEXT_PUBLIC_FLAG_DADU is not 1"); process.exit(1); }
