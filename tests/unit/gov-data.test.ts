import { describe, expect, test } from "vitest";
import { batches, checkGovBodies, checkSource, summarize } from "../../scripts/lib/gov-data.mjs";

const TODAY = "2026-12-09";
const body = (slug: string, extra: Record<string, unknown> = {}) => ({ slug, kind: "ministry", level: "national", name_bn: `${slug}-bn`, name_en: `${slug}-en`, ...extra });

describe("checkSource", () => {
  const src = { name: "Official list (test)", url: "https://example.test/list", license: "public record", fetched_at: TODAY };
  test("a complete header passes", () => expect(checkSource(src, TODAY)).toEqual([]));
  test("name, https link, licence and a real date are all needed", () => {
    expect(checkSource({ ...src, license: "" }, TODAY).join()).toMatch(/license/);
    expect(checkSource({ ...src, url: "http://x" }, TODAY).join()).toMatch(/https/);
    expect(checkSource({ ...src, fetched_at: "09/12/2026" }, TODAY).join()).toMatch(/date/);
    expect(checkSource({ ...src, fetched_at: "2027-01-01" }, TODAY).join()).toMatch(/future/);
    expect(checkSource(undefined, TODAY)[0]).toMatch(/no source/);
  });
});

describe("checkGovBodies", () => {
  test("parents first and child level not above the parent", () => {
    const good = [body("m1"), body("d1", { kind: "department", parent_slug: "m1" })];
    expect(checkGovBodies(good, { today: TODAY })).toEqual([]);
    expect(checkGovBodies([good[1], good[0]], { today: TODAY }).join()).toMatch(/comes later/);
    expect(checkGovBodies([body("u1", { kind: "field_office", level: "union", admin_unit_code: "U1" }), body("m1", { parent_slug: "u1" })], { today: TODAY }).join()).toMatch(/cannot sit under/);
  });
  test("a parent from an earlier import is allowed through `known`", () => {
    expect(checkGovBodies([body("d1", { kind: "department", parent_slug: "m1" })], { known: new Set(["m1"]), today: TODAY })).toEqual([]);
  });
  test("local bodies need a unit at the matching level", () => {
    const u = body("up1", { kind: "union_parishad", level: "union" });
    expect(checkGovBodies([u], { today: TODAY }).join()).toMatch(/needs admin_unit_code/);
    expect(checkGovBodies([{ ...u, admin_unit_code: "U1" }], { today: TODAY })).toEqual([]);
    expect(checkGovBodies([{ ...u, level: "district", admin_unit_code: "U1" }], { today: TODAY }).join()).toMatch(/belongs at level union/);
  });
  test("duplicates, bad slugs, kinds, links and a missing Bangla name are all reported", () => {
    const bad = checkGovBodies([body("a"), body("a"), { slug: "Bad Slug", kind: "x", level: "y", name_bn: "same", name_en: "same", website_url: "http://x" }], { today: TODAY }).join("|");
    expect(bad).toMatch(/duplicate slug/);
    expect(bad).toMatch(/slug must be/);
    expect(bad).toMatch(/unknown kind/);
    expect(bad).toMatch(/unknown level/);
    expect(bad).toMatch(/name_bn equals name_en/);
    expect(bad).toMatch(/website_url must be an https/);
  });
  test("the website must sit on an official domain; a future check date is refused", () => {
    expect(checkGovBodies([body("a", { official_domains: ["a.gov.bd"], website_url: "https://b.example" })], { today: TODAY }).join()).toMatch(/not on one of its official_domains/);
    expect(checkGovBodies([body("a", { source_checked_at: "2027-01-01" })], { today: TODAY }).join()).toMatch(/not in the future/);
  });
});

describe("batches and summary", () => {
  test("batches of at most 500 keep their order", () => {
    const items = Array.from({ length: 1001 }, (_, i) => i);
    expect(batches(items).map((b: number[]) => b.length)).toEqual([500, 500, 1]);
    expect(batches(items).flat()).toEqual(items);
  });
  test("the summary counts kinds and levels and the bodies without a website", () => {
    const s = summarize([body("a", { website_url: "https://a.gov.bd" }), body("b"), body("c", { kind: "department" })]);
    expect(s).toMatchObject({ total: 3, kinds: { ministry: 2, department: 1 }, levels: { national: 3 }, withoutWebsite: 2 });
  });
});
