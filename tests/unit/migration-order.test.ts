import { describe, expect, test } from "vitest";
import { firstDifference, hasNoticesTrackMigrations, normaliseDump, orderA, orderB, renumber } from "../../scripts/lib/migration-order.mjs";

const names = ["0132_b.sql", "0001_a.sql", "0310_nt.sql", "0140_master.sql", "0300_nt0.sql", "0160_tier5.sql"];

describe("migration order helpers (scripts/lib/migration-order.mjs)", () => {
  test("order A is plain number order", () => {
    expect(orderA(names)).toEqual(["0001_a.sql", "0132_b.sql", "0140_master.sql", "0160_tier5.sql", "0300_nt0.sql", "0310_nt.sql"]);
  });
  test("order B puts 0300-0349 before the master-plan numbers above 0132", () => {
    expect(orderB(names)).toEqual(["0001_a.sql", "0132_b.sql", "0300_nt0.sql", "0310_nt.sql", "0140_master.sql", "0160_tier5.sql"]);
  });
  test("with no 03xx file both orders are identical and the check is trivial", () => {
    const plain = ["0002_x.sql", "0001_y.sql", "0140_z.sql"];
    expect(hasNoticesTrackMigrations(plain)).toBe(false);
    expect(orderB(plain)).toEqual(orderA(plain));
    expect(hasNoticesTrackMigrations(names)).toBe(true);
  });
  test("renumber gives strictly increasing 4-digit prefixes that keep the file names", () => {
    const r = renumber(orderB(names));
    expect(r.map((x: { to: string }) => x.to)).toEqual(["0001_a.sql", "0002_b.sql", "0003_nt0.sql", "0004_nt.sql", "0005_master.sql", "0006_tier5.sql"]);
  });
  test("normaliseDump ignores comments, SET lines, psql meta lines and blank lines", () => {
    const x = "-- header\nSET statement_timeout = 0;\n\\restrict abc123\n\nCREATE TABLE a (id int);  \n";
    const y = "-- other header\n\\restrict zzz999\nCREATE TABLE a (id int);\n";
    expect(normaliseDump(x)).toBe(normaliseDump(y));
  });
  test("firstDifference finds the first changed line and returns null when equal", () => {
    expect(firstDifference("a\nb", "a\nb")).toBeNull();
    expect(firstDifference("a\nb\nc", "a\nx\nc")?.line).toBe(2);
  });
});
