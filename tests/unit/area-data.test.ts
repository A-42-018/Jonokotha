import { describe, expect, test } from "vitest";
import { batches, checkAdminUnits, checkConstituencyUnits, checkSource, coverage, findParent, inRing, reviewSample } from "../../scripts/lib/area-data.mjs";

const unit = (level: string, code: string, parent?: string, extra = {}) => ({ level, code, name_bn: `${code}-bn`, name_en: `${code}-en`, ...(parent ? { parent_code: parent } : {}), ...extra });
const GOOD = [unit("division", "D1"), unit("district", "S1", "D1"), unit("upazila", "U1", "S1"), unit("union", "N1", "U1")];

describe("checkAdminUnits: only a clean, sourced-shaped file can be imported", () => {
  test("a division > district > upazila > union chain passes", () => expect(checkAdminUnits(GOOD)).toEqual([]));
  test("parents must come first and match the level", () => {
    expect(checkAdminUnits([unit("district", "S1", "D1"), unit("division", "D1")])[0]).toMatch(/missing or comes later/);
    expect(checkAdminUnits([unit("division", "D1"), unit("union", "N1", "D1")])[0]).toMatch(/cannot sit under/);
  });
  test("a non-division without a parent, a bad code and a missing Bangla name are all reported", () => {
    const bad = checkAdminUnits([unit("division", "D1"), { level: "district", code: "bad code!", name_bn: "x", name_en: "x" }]);
    expect(bad.join("|")).toMatch(/code must match/);
    expect(bad.join("|")).toMatch(/needs a parent_code/);
    expect(bad.join("|")).toMatch(/name_bn equals name_en/);
  });
  test("a duplicate code in one level is reported", () => {
    expect(checkAdminUnits([unit("division", "D1"), unit("division", "D1")]).join()).toMatch(/duplicate/);
  });
});

describe("batches, source and coverage", () => {
  test("batches of at most 500, order kept", () => {
    const items = Array.from({ length: 1201 }, (_, i) => i);
    const b = batches(items, 500);
    expect(b.map((x: number[]) => x.length)).toEqual([500, 500, 201]);
    expect(b.flat()).toEqual(items);
  });
  test("a source needs name, link, licence, date and (for constituency units) a second reviewer", () => {
    const src = { name: "n", url: "https://x.test/g", license: "l", fetched_at: "2026-12-09" };
    expect(checkSource(src)).toEqual([]);
    expect(checkSource(src, { needsReviewer: true })[0]).toMatch(/reviewed_by/);
    expect(checkSource({ ...src, url: "ftp://x" }).join()).toMatch(/http/);
    expect(checkSource({ ...src, fetched_at: "09/12/2026" }).join()).toMatch(/date/);
    expect(checkSource(undefined)[0]).toMatch(/no source/);
  });
  test("coverage says how many seats have units", () => expect(coverage([1, 2, 3], 300)).toEqual({ linked: 3, total: 300, percent: 1 }));
  test("the review sample is every tenth item and repeatable", () => {
    const items = Array.from({ length: 100 }, (_, i) => i);
    expect(reviewSample(items)).toHaveLength(10);
    expect(reviewSample(items)).toEqual(reviewSample(items));
    expect(reviewSample([])).toEqual([]);
  });
});

describe("checkConstituencyUnits", () => {
  const seats = new Set(["bd-001", "bd-002"]);
  const units = new Set(["U1", "U2"]);
  test("unknown seat, unknown unit, empty list and a seat listed twice are reported", () => {
    const bad = checkConstituencyUnits([{ constituency_key: "bd-999", unit_codes: ["U1"] }, { constituency_key: "bd-001", unit_codes: ["ZZ"] }, { constituency_key: "bd-001", unit_codes: [] }], seats, units);
    expect(bad.join("|")).toMatch(/unknown constituency key/);
    expect(bad.join("|")).toMatch(/unknown unit code ZZ/);
    expect(bad.join("|")).toMatch(/listed twice/);
    expect(bad.join("|")).toMatch(/unit_codes is empty/);
  });
  test("a clean file passes", () => expect(checkConstituencyUnits([{ constituency_key: "bd-001", unit_codes: ["U1", "U2"] }], seats, units)).toEqual([]));
});

describe("geometry used to find a unit's parent", () => {
  const sq = (x: number, y: number, s: number) => ({ type: "Polygon", coordinates: [[[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]]] });
  test("point in ring", () => {
    expect(inRing([1, 1], sq(0, 0, 2).coordinates[0])).toBe(true);
    expect(inRing([3, 1], sq(0, 0, 2).coordinates[0])).toBe(false);
  });
  test("the parent is the outline that holds the child's centre", () => {
    const parents = [{ properties: { shapeID: "A" }, geometry: sq(0, 0, 10) }, { properties: { shapeID: "B" }, geometry: sq(10, 0, 10) }];
    expect(findParent({ geometry: sq(12, 2, 3) }, parents)?.properties.shapeID).toBe("B");
    expect(findParent({ geometry: sq(1, 1, 3) }, parents)?.properties.shapeID).toBe("A");
    expect(findParent({ geometry: sq(50, 50, 1) }, parents)).toBeNull();
  });
});
