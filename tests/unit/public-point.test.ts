import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Mirror of the SQL trigger in supabase/migrations/0316_public_point_cell_centre.sql (default 300 m cell).
const g = 300 / 111320.0;
const fixedPublicPoint = (lat: number, lng: number) => {
  const clat = Math.floor(lat / g) * g + g / 2;
  const gl = g / Math.max(0.2, Math.cos((clat * Math.PI) / 180));
  return { lat: Math.round(clat * 1e5) / 1e5, lng: Math.round((Math.floor(lng / gl) * gl + gl / 2) * 1e5) / 1e5 };
};
// The old rule (migration 0015): width from the exact latitude.
const oldPublicPoint = (lat: number, lng: number) => {
  const gl = g / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  return { lat: Math.round((Math.floor(lat / g) * g + g / 2) * 1e5) / 1e5, lng: Math.round((Math.floor(lng / gl) * gl + gl / 2) * 1e5) / 1e5 };
};

describe("public map point (B2)", () => {
  const lng = 90.36842523754422;
  const lats = Array.from({ length: 60 }, (_, i) => 23.8102 + i * 0.00003); // spans a little over one cell (~0.0027 deg)
  const cell = (lat: number) => Math.floor(lat / g);

  it("two exact points in the same cell give the same public point", () => {
    const a = fixedPublicPoint(23.810243494509734, lng), b = fixedPublicPoint(23.81031, lng + 0.00001);
    expect(a).toEqual(b);
  });

  it("the public longitude no longer depends on the exact latitude within a cell", () => {
    const byCell = new Map<number, Set<number>>();
    for (const lat of lats) {
      const k = cell(lat); (byCell.get(k) ?? byCell.set(k, new Set()).get(k)!).add(fixedPublicPoint(lat, lng).lng);
    }
    for (const s of byCell.values()) expect(s.size).toBe(1);
  });

  it("the old rule did leak: longitude varied with latitude inside one cell", () => {
    const k0 = cell(lats[0]);
    const same = lats.filter((l) => cell(l) === k0);
    expect(new Set(same.map((l) => oldPublicPoint(l, lng).lng)).size).toBeGreaterThan(1);
  });

  it("the public values stay within half a cell of the exact point", () => {
    for (const lat of lats) {
      const p = fixedPublicPoint(lat, lng);
      expect(Math.abs(p.lat - lat)).toBeLessThanOrEqual(g / 2 + 1e-5);
    }
  });

  it("the migration uses the cell-centre latitude for the longitude width and re-derives existing rows", () => {
    const sql = readFileSync("supabase/migrations/0316_public_point_cell_centre.sql", "utf8");
    expect(sql).toMatch(/clat := floor\(new\.lat \/ g\) \* g \+ g \/ 2/);
    expect(sql).toMatch(/cos\(radians\(clat\)\)/);
    expect(sql).not.toMatch(/cos\(radians\(new\.lat\)\)/);
    expect(sql).toMatch(/update issues/);
  });
});
