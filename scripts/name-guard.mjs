// npm run check:names: fails if a name from a LOCAL-ONLY list appears in a file git tracks (or would track), or in a commit message.
// This script holds no names. The list is read from .claude/research-local/name-guard-list.txt (git-ignored), one name per line;
// blank lines and lines starting with # are ignored. Override the path with NAME_GUARD_LIST.
// No list on this machine (for example in CI or a fresh clone): it says so and exits 0, because there is nothing to compare against.
// It never prints the name it matched, only the file and line, so logs stay clean. Matching ignores case and requires the name to
// stand alone (not inside a longer word), so short names do not fire on ordinary words.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { pathToFileURL } from "node:url";

const DEFAULT_LIST = ".claude/research-local/name-guard-list.txt";
const SKIP_PATH = /^(\.claude\/research-local\/|node_modules\/|\.next\/|package-lock\.json$)/;
const BINARY = /\.(png|jpe?g|gif|webp|avif|ico|pdf|woff2?|ttf|otf|mp4|webm|mp3|wav|zip|gz|pbf)$/i;
const MAX_BYTES = 2 * 1024 * 1024;

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Reads the list text into one regex per name. Names under 3 characters are refused: they cannot be matched safely. */
export function parseList(text) {
  const names = [], tooShort = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const n = raw.trim();
    if (!n || n.startsWith("#")) return;
    if ([...n].length < 3) { tooShort.push(i + 1); return; }
    // Unicode-aware "stands alone": not preceded or followed by a letter or digit.
    names.push(new RegExp(`(?<![\\p{L}\\p{N}])${escape(n).replace(/\s+/g, "\\s+")}(?![\\p{L}\\p{N}])`, "iu"));
  });
  return { names, tooShort };
}

/** Returns [{ where, line }] for every line of `text` that matches any name. */
export function findHits(where, text, names) {
  const hits = [];
  text.split(/\r?\n/).forEach((l, i) => { if (names.some((re) => re.test(l))) hits.push({ where, line: i + 1 }); });
  return hits;
}

function git(args) { return execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }); }

export function listFiles() {
  // Tracked files plus untracked files that are not ignored (nothing is committed yet in a fresh repo).
  return git(["ls-files", "-z", "--cached", "--others", "--exclude-standard"]).split("\0").filter(Boolean)
    .filter((f) => !SKIP_PATH.test(f) && !BINARY.test(f) && existsSync(f) && statSync(f).isFile() && statSync(f).size <= MAX_BYTES);
}

function main() {
  const listPath = process.env.NAME_GUARD_LIST || DEFAULT_LIST;
  if (!existsSync(listPath)) { console.log("name guard: no local list on this machine, nothing to compare against (skipped)."); return 0; }
  const { names, tooShort } = parseList(readFileSync(listPath, "utf8"));
  if (tooShort.length) console.log(`name guard: ignored ${tooShort.length} entry(ies) shorter than 3 characters (list lines ${tooShort.join(", ")}).`);
  if (!names.length) { console.log("name guard: the local list is empty (skipped)."); return 0; }

  const hits = [];
  for (const f of listFiles()) hits.push(...findHits(f, readFileSync(f, "utf8"), names));
  // File names and folder names count too.
  for (const f of git(["ls-files", "-z", "--cached", "--others", "--exclude-standard"]).split("\0").filter(Boolean)) if (!SKIP_PATH.test(f) && names.some((re) => re.test(f))) hits.push({ where: `${f} (path)`, line: 0 });
  // Commit messages (none yet in a fresh repo).
  try {
    const log = git(["log", "--format=%H%x00%B%x01"]).split("\x01").filter((x) => x.trim());
    for (const entry of log) { const [h, body] = entry.trim().split("\0"); if (names.some((re) => re.test(body ?? ""))) hits.push({ where: `commit ${h.slice(0, 10)}`, line: 0 }); }
  } catch { /* no commits yet */ }

  if (hits.length) {
    console.error(`name guard FAILED: ${hits.length} place(s) contain a name from the local list (the name is not printed):`);
    for (const h of hits.slice(0, 50)) console.error(`  ${h.where}${h.line ? `:${h.line}` : ""}`);
    if (hits.length > 50) console.error(`  ... and ${hits.length - 50} more`);
    return 1;
  }
  console.log(`name guard OK: ${names.length} name(s) checked against ${listFiles().length} files, and commit messages.`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) process.exit(main());
