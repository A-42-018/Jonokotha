// npm run check:migration-order — fails when the database schema depends on the order in which migrations are applied.
//
//   Database A: every migration in number order.
//   Database B: 0001-0132, then 0300-0349 (notices track), then all the rest in number order.
//   Then the normalised schema-only dumps (tables, views, policies, triggers and function bodies of `public`), the storage policies and the storage
//   bucket settings of the two databases are compared. Any difference is fixed with a forward migration in 0340 to 0349.
//
// With no 03xx migration both orders are identical, so the check passes without starting anything.
// Needs Docker and the local Supabase CLI (`npx supabase`). It RESETS THE LOCAL Supabase database twice (local data is lost), so it asks for
// `--yes` (or JK_MIGRATION_ORDER_YES=1) before doing so. It never touches a remote database.
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { firstDifference, hasNoticesTrackMigrations, normaliseDump, orderA, orderB, renumber } from "./lib/migration-order.mjs";

const root = process.cwd();
const migDir = path.join(root, "supabase", "migrations");
const names = readdirSync(migDir).filter((f) => f.endsWith(".sql"));
const A = orderA(names);
const B = orderB(names);

if (!hasNoticesTrackMigrations(names) || A.join("|") === B.join("|")) {
  console.log(`OK    ${names.length} migrations, none in 0300-0349 (or both orders are identical): nothing to compare, the check passes trivially.`);
  process.exit(0);
}

const yes = process.argv.includes("--yes") || process.env.JK_MIGRATION_ORDER_YES === "1";
if (!yes) {
  console.error("This check resets the LOCAL Supabase database twice. Re-run with --yes (or JK_MIGRATION_ORDER_YES=1) to allow it.");
  process.exit(2);
}

const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { encoding: "utf8", shell: process.platform === "win32", maxBuffer: 256 * 1024 * 1024, ...opts });
  if (r.status !== 0) {
    console.error(`FAIL  ${cmd} ${args.join(" ")}\n${r.stderr || r.stdout}`);
    process.exit(1);
  }
  return r.stdout;
};

for (const tool of [["docker", ["--version"]], ["npx", ["supabase", "--version"]]]) {
  const r = spawnSync(tool[0], tool[1], { encoding: "utf8", shell: process.platform === "win32" });
  if (r.status !== 0) {
    console.error(`FAIL  ${tool[0]} is not available: this check needs Docker and the local Supabase CLI. It did not run, so nothing is proven.`);
    process.exit(1);
  }
}

const config = readFileSync(path.join(root, "supabase", "config.toml"), "utf8");
const projectId = /^project_id\s*=\s*"([^"]+)"/m.exec(config)?.[1];
if (!projectId) {
  console.error("FAIL  project_id not found in supabase/config.toml");
  process.exit(1);
}
const container = `supabase_db_${projectId}`;

/** One workdir holding a copy of supabase/ with the migrations laid out in the given order. */
function workdirFor(order, label) {
  const dir = mkdtempSync(path.join(tmpdir(), `jk-order-${label}-`));
  cpSync(path.join(root, "supabase"), path.join(dir, "supabase"), { recursive: true });
  const target = path.join(dir, "supabase", "migrations");
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  for (const { from, to } of renumber(order)) copyFileSync(path.join(migDir, from), path.join(target, to));
  return dir;
}

const psql = (sql) => run("docker", ["exec", container, "psql", "-U", "postgres", "-d", "postgres", "-At", "-c", sql]);
const SNAPSHOT_SQL = [
  "select 'bucket ' || id || ' public=' || public || ' limit=' || coalesce(file_size_limit::text,'-') || ' mime=' || coalesce(array_to_string(allowed_mime_types, ','),'-') from storage.buckets order by id",
  "select 'policy ' || schemaname || '.' || tablename || ' ' || policyname || ' ' || cmd || ' roles=' || roles::text || ' using=' || coalesce(qual,'-') || ' check=' || coalesce(with_check,'-') from pg_policies where schemaname = 'storage' and tablename in ('objects','buckets') order by 1",
].join(" union all ");

function snapshot(order, label) {
  const dir = workdirFor(order, label);
  try {
    console.log(`....  database ${label}: applying ${order.length} migrations`);
    run("npx", ["supabase", "start", "--workdir", dir]);
    run("npx", ["supabase", "db", "reset", "--workdir", dir, "--no-seed"]);
    const dump = run("docker", ["exec", container, "pg_dump", "-U", "postgres", "-d", "postgres", "--schema-only", "--no-owner", "--no-privileges", "--schema=public"]);
    return normaliseDump(dump) + "\n-- storage --\n" + psql(SNAPSHOT_SQL);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const a = snapshot(A, "A");
const b = snapshot(B, "B");
writeFileSync(path.join(tmpdir(), "jk-order-A.sql"), a);
writeFileSync(path.join(tmpdir(), "jk-order-B.sql"), b);
const d = firstDifference(a, b);
if (d) {
  console.error(`FAIL  the schema depends on migration order. First difference at line ${d.line}:\n--- A (number order)\n${d.a.join("\n")}\n--- B (0001-0132, 0300-0349, rest)\n${d.b.join("\n")}\nFull dumps: ${path.join(tmpdir(), "jk-order-A.sql")} and jk-order-B.sql. Fix with a forward migration in 0340-0349.`);
  process.exit(1);
}
console.log(`OK    both orders give the same schema (${a.split("\n").length} lines compared).`);
