import { describe, expect, test } from "vitest";
import { GOV_KINDS as KINDS_MJS, GOV_LEVELS as LEVELS_MJS, LOCAL_KIND_LEVEL as LOCAL_MJS } from "../../scripts/lib/gov-data.mjs";
import { bodyProblems, GOV_KINDS, GOV_LEVELS, holderProblems, levelRank, LOCAL_KIND_LEVEL, onOfficialDomain, parseDomains } from "@/lib/gov-rules";

const TODAY = "2026-12-09";
const ok = { slug: "ministry-of-testing", kind: "ministry", level: "national", name_bn: "পরীক্ষা মন্ত্রণালয়", name_en: "Ministry of Testing" };

describe("the Node scripts repeat the same lists as the app", () => {
  test("kinds, levels and the local-body rule are identical", () => {
    expect([...KINDS_MJS]).toEqual([...GOV_KINDS]);
    expect([...LEVELS_MJS]).toEqual([...GOV_LEVELS]);
    expect(LOCAL_MJS).toEqual(LOCAL_KIND_LEVEL);
  });
});

describe("bodyProblems: the form marks what the database would refuse", () => {
  test("a plain national ministry passes", () => expect(bodyProblems(ok, TODAY)).toEqual([]));
  test("slug, kind, level and names", () => {
    expect(bodyProblems({ ...ok, slug: "Bad Slug" }, TODAY)).toContain("slug");
    expect(bodyProblems({ ...ok, kind: "kingdom" }, TODAY)).toContain("kind");
    expect(bodyProblems({ ...ok, level: "galaxy" }, TODAY)).toContain("level");
    expect(bodyProblems({ ...ok, name_bn: " ", name_en: "x" }, TODAY)).toEqual(expect.arrayContaining(["name_bn", "name_en"]));
  });
  test("a local body needs a unit at the matching level; a national one has none", () => {
    const local = { ...ok, kind: "union_parishad", level: "union" };
    expect(bodyProblems(local, TODAY)).toContain("admin_unit_code");
    expect(bodyProblems({ ...local, admin_unit_code: "U1" }, TODAY)).toEqual([]);
    expect(bodyProblems({ ...local, level: "district", admin_unit_code: "U1" }, TODAY)).toContain("level");
    expect(bodyProblems({ ...ok, admin_unit_code: "U1" }, TODAY)).toContain("admin_unit_code");
  });
  test("links are https only, domains are valid, the website sits on an official domain", () => {
    expect(bodyProblems({ ...ok, website_url: "http://x.gov.bd" }, TODAY)).toContain("website_url");
    expect(bodyProblems({ ...ok, official_domains: "not a domain!" }, TODAY)).toContain("official_domains");
    expect(bodyProblems({ ...ok, official_domains: "test.gov.bd", website_url: "https://other.example" }, TODAY)).toContain("website_url");
    expect(bodyProblems({ ...ok, official_domains: "test.gov.bd", website_url: "https://www.test.gov.bd/en" }, TODAY)).toEqual([]);
  });
  test("a check date in the future is refused", () => expect(bodyProblems({ ...ok, source_checked_at: "2027-01-01" }, TODAY)).toContain("source_checked_at"));
});

describe("domains and ranks", () => {
  test("parseDomains trims, lower-cases, de-duplicates and sorts", () => expect(parseDomains(" B.gov.bd, a.gov.bd\nb.gov.bd ")).toEqual(["a.gov.bd", "b.gov.bd"]));
  test("onOfficialDomain accepts the domain and its subdomains, not look-alikes", () => {
    expect(onOfficialDomain("https://moa.gov.bd/x", ["moa.gov.bd"])).toBe(true);
    expect(onOfficialDomain("https://www.moa.gov.bd", ["moa.gov.bd"])).toBe(true);
    expect(onOfficialDomain("https://evilmoa.gov.bd", ["moa.gov.bd"])).toBe(false);
    expect(onOfficialDomain("https://moa.gov.bd.evil.example", ["moa.gov.bd"])).toBe(false);
    expect(onOfficialDomain("https://anything.example", [])).toBe(true);
  });
  test("levels run from national down to union", () => expect(levelRank("national")).toBeLessThan(levelRank("union")));
});

describe("holderProblems", () => {
  const h = { body_slug: "ministry-of-testing", name_bn: "নাম", name_en: "Name", title: "minister", term_start: "2026-01-01", source_url: "https://x.gov.bd/p", source_checked_at: TODAY };
  test("a complete record passes", () => expect(holderProblems(h, TODAY)).toEqual([]));
  test("one source link per person, dates not in the future, a known title", () => {
    expect(holderProblems({ ...h, source_url: "" }, TODAY)).toContain("source_url");
    expect(holderProblems({ ...h, term_start: "2027-01-01" }, TODAY)).toContain("term_start");
    expect(holderProblems({ ...h, source_checked_at: "2027-01-01" }, TODAY)).toContain("source_checked_at");
    expect(holderProblems({ ...h, title: "king" }, TODAY)).toContain("title");
  });
});

describe("official domain: userinfo that imitates a port", () => {
  test("is refused", () => {
    expect(onOfficialDomain("https://a.example.test:pw@evil.test/", ["example.test"])).toBe(false);
    expect(onOfficialDomain("https://a.example.test:443@evil.test/", ["example.test"])).toBe(false);
    expect(onOfficialDomain("https://a.example.test:8443/x", ["example.test"])).toBe(true);
  });
});
