import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { adapterFor } from "@/lib/country";
import { SAMPLE_COUNTRY } from "@/lib/country/sample";
import { GOV_KINDS, HOLDER_TITLES } from "@/lib/gov-rules";
import { NOTICE_PARSERS } from "@/lib/ingest/parsers";
import { domainAllowed } from "@/lib/notice-rules";

/** NT-X1, global readiness: what differs by country is declared in the adapter, and shared code does not name the country's domain. */

const root = process.cwd();
const walk = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const p = path.join(dir, name);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

describe("the government part of the country adapter", () => {
  const bd = adapterFor("BD").gov;

  it("Bangladesh declares the same lists the forms, the collector and the database use", () => {
    expect(bd.bodyKinds).toEqual(GOV_KINDS);
    expect(bd.holderTitles).toEqual(HOLDER_TITLES);
    expect(bd.noticeParsers).toEqual(NOTICE_PARSERS);
  });

  it("its domain suffixes are the ones migration 0304 seeds as the default allowlist", () => {
    const sql = readFileSync(path.join(root, "supabase/migrations/0304_notices_core.sql"), "utf8");
    const seed = sql.slice(sql.indexOf("insert into gov_source_domains"));
    const first = seed.slice(0, seed.indexOf(";"));
    expect([...first.matchAll(/\(\s*'(\.[a-z.]+)'/g)].map((m) => m[1])).toEqual(bd.domainSuffixes);
  });

  it("the sample country is its own configuration and allows no domain", () => {
    expect(SAMPLE_COUNTRY.gov.domainSuffixes).toEqual([]);
    expect(domainAllowed("https://a.gov.bd/x", SAMPLE_COUNTRY.gov.domainSuffixes)).toBe(false);
    for (const k of SAMPLE_COUNTRY.gov.bodyKinds) expect(GOV_KINDS).toContain(k);
    for (const p of SAMPLE_COUNTRY.gov.noticeParsers) expect(NOTICE_PARSERS).toContain(p);
  });
});

describe("no shared module hardcodes the country's government domain", () => {
  /** bd.ts is where it belongs. demo-data.ts is the sample agency directory that predates this track: links as data, not a rule. */
  const ALLOWED = new Set(["src/lib/country/bd.ts", "src/lib/demo-data.ts"]);

  it("in src/ and scripts/", () => {
    const hits = [...walk(path.join(root, "src")), ...walk(path.join(root, "scripts"))]
      .filter((f) => /\.(ts|tsx|mjs|js)$/.test(f))
      .map((f) => path.relative(root, f).replace(/\\/g, "/"))
      // the two MP scripts read the parliament's own member list: a named source, not a domain rule
      .filter((f) => !ALLOWED.has(f) && !/^scripts\/(fetch-mp-photos|verify-mps)\.mjs$/.test(f))
      .filter((f) => readFileSync(path.join(root, f), "utf8").includes("gov.bd"));
    expect(hits).toEqual([]);
  });

  it("among this track's migrations, only 0304 names it", () => {
    const dir = path.join(root, "supabase/migrations");
    expect(readdirSync(dir).filter((f) => /^03\d\d_/.test(f) && readFileSync(path.join(dir, f), "utf8").includes("gov.bd"))).toEqual(["0304_notices_core.sql"]);
  });
});
