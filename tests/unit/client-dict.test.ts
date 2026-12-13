import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { GROUP_PARTS, SERVER_ONLY, groupDict, rootDict, type DictGroup } from "@/lib/client-dict";
import { dict } from "@/lib/i18n";
import { parts } from "@/lib/strings";

const SRC = path.join(process.cwd(), "src");
function* walk(d: string): Generator<string> {
  for (const n of readdirSync(d)) { const p = path.join(d, n); if (statSync(p).isDirectory()) yield* walk(p); else if (/\.tsx?$/.test(n)) yield p; }
}
const ALL_GROUPS = Object.keys(GROUP_PARTS) as DictGroup[];
const rel = (f: string) => path.relative(SRC, f).split(path.sep).join("/");
const serverKeys = SERVER_ONLY.flatMap((p) => Object.keys(p.bn));

/** Every file that ends up in the browser: the "use client" files and everything they import, apart from the dictionary itself. */
function browserFiles(): Map<string, string> {
  const text = new Map([...walk(SRC)].map((f) => [f, readFileSync(f, "utf8")]));
  const find = (from: string, spec: string) => {
    const base = spec.startsWith("@/") ? path.join(SRC, spec.slice(2)) : spec.startsWith(".") ? path.resolve(path.dirname(from), spec) : null;
    return base ? [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), path.join(base, "index.tsx")].find((c) => text.has(c)) : undefined;
  };
  const seen = new Set([...text].filter(([, s]) => /^\s*["']use client["']/m.test(s.slice(0, 300))).map(([f]) => f));
  const queue = [...seen];
  while (queue.length) {
    const f = queue.pop()!;
    for (const m of text.get(f)!.matchAll(/(?:^(?:import|export)\s+(?!type\b)[^;]*?from\s+|import\(\s*)["']([^"']+)["']/gm)) {
      const next = find(f, m[1]);
      if (next && !seen.has(next) && !/^lib\/(strings\/|i18n\.ts|client-dict)/.test(rel(next))) { seen.add(next); queue.push(next); }
    }
  }
  return new Map([...seen].map((f) => [rel(f), text.get(f)!]));
}

describe("browser dictionary split (lib/client-dict.ts)", () => {
  test("the groups are office, admin, the three notices-track groups, the sales pages and work orders", () => {
    expect([...ALL_GROUPS].sort()).toEqual(["admin", "notices", "office", "publisher", "reportMedia", "sales", "work"]);
  });
  test("the root dictionary plus every group is the whole dictionary, in both languages", () => {
    for (const lang of ["bn", "en"] as const) {
      const all = Object.keys(dict[lang]).sort();
      const merged = Object.keys({ ...rootDict(lang), ...groupDict(lang, ...ALL_GROUPS) });
      // A Set: two server-only files may word the same key (a later one wins), which is not a missing string.
      expect([...new Set([...merged, ...serverKeys])].sort()).toEqual(all);
    }
  });
  test("server-only text is not sent to the browser, and no browser file reads it", () => {
    const keys = new Set(serverKeys);
    for (const k of keys) expect(rootDict("bn"), k).not.toHaveProperty(k);
    const files = browserFiles();
    expect(files.size).toBeGreaterThan(200);
    const bad: string[] = [];
    for (const [f, text] of files) for (const w of new Set(text.match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? [])) if (keys.has(w)) bad.push(`${f}: ${w}`);
    expect(bad).toEqual([]);
  });
  test("the root leaves the staff groups out and is clearly smaller", () => {
    expect(JSON.stringify(rootDict("bn")).length).toBeLessThan(JSON.stringify(dict.bn).length * 0.8);
    expect(rootDict("bn")).not.toHaveProperty("owNavAll");
    expect(rootDict("bn")).toHaveProperty("cpCancel");
  });
  test("group keys are defined only in their group files (no other part redefines them)", () => {
    const grouped = new Set<object>(Object.values(GROUP_PARTS).flat());
    const owner = new Map<string, number>();
    for (const p of parts) if (!grouped.has(p)) for (const k of Object.keys(p.bn)) owner.set(k, 1);
    for (const p of grouped) for (const k of Object.keys((p as { bn: object }).bn)) expect(owner.has(k), `${k} is also in a root part`).toBe(false);
  });
  test("the notices-track groups are page-scoped: their keys never sit in the root and no group repeats another's key", () => {
    const seen = new Map<string, DictGroup>();
    const root = rootDict("bn");   // built once: calling it for every key made this the slowest test of the suite
    for (const g of ALL_GROUPS) {
      for (const k of Object.keys(groupDict("bn", g))) {
        expect(root, `${k} (${g}) is in the root`).not.toHaveProperty(k);
        // triageStrings is shared by office and admin on purpose; every other key has one group.
        if (g !== "admin" && g !== "office") expect(seen.has(k), `${k} is in ${seen.get(k)} and ${g}`).toBe(false);
        seen.set(k, g);
      }
    }
  }, 60_000);
  test("no client file outside the office and admin workspaces uses a group key", () => {
    const keys = new Set(Object.keys(groupDict("bn", "office", "admin")));
    const inside = /^(components\/(office|admin|gov-admin|notices-admin|publisher)\/|components\/issue\/(MediaGallery|ProgressEvidence)|app\/(office|admin|dev|publish)\/|lib\/(office|admin)-page|lib\/strings\/|lib\/client-dict|lib\/i18n\.ts)/;
    const bad: string[] = [];
    for (const f of walk(SRC)) {
      const r = rel(f);
      if (inside.test(r)) continue;
      const text = readFileSync(f, "utf8");
      if (!/^\s*["']use client["']/m.test(text.slice(0, 300))) continue;
      for (const w of new Set(text.match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? [])) if (keys.has(w)) bad.push(`${r}: ${w}`);
    }
    expect(bad).toEqual([]);
  });
});
