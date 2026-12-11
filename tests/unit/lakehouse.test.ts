import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readLakehouse, versions, writeLakehouse } from "../../scripts/lib/lakehouse.mjs";

// Needs Python with scripts/lakehouse-requirements.txt, so it is skipped unless LAKEHOUSE_PYTHON points at one.
const python = process.env.LAKEHOUSE_PYTHON;
const report = (n: number, over: Record<string, unknown> = {}) => Array.from({ length: n }, () => ({ created_at: "2026-11-15T06:00:00Z", category: "roads", constituency_key: "bd-001", status_detail: "submitted", is_demo: false, title: "secret words", ref: "JK-1", ...over }));

describe.skipIf(!python)("the lakehouse layer (Delta Lake)", () => {
  it("keeps each build as a version that DuckDB can read, with small counts still hidden", async () => {
    const dir = mkdtempSync(join(tmpdir(), "jk-lake-"));
    const warehouse = join(dir, "out");
    const build = (rows: unknown[]) => {
      writeFileSync(join(dir, "rows.json"), JSON.stringify(rows));
      const built = spawnSync(process.execPath, ["scripts/warehouse.mjs", "--input", join(dir, "rows.json"), "--out", warehouse], { encoding: "utf8" });
      expect(built.stderr).toBe("");
    };

    build([...report(7), ...report(2, { constituency_key: "bd-002" })]);
    expect(await writeLakehouse(warehouse, { python })).toContain("monthly: version 0");
    build([...report(7), ...report(2, { constituency_key: "bd-002" }), ...report(6, { status_detail: "resolved" })]);
    expect(await writeLakehouse(warehouse, { python })).toContain("monthly: version 1");

    expect(versions(warehouse, "monthly")).toEqual([0, 1]);
    expect(await readLakehouse(warehouse, "monthly")).toMatchObject([{ month: "2026-11", reported: 15, solved: 6 }]);
    expect(await readLakehouse(warehouse, "monthly", { version: 0 })).toMatchObject([{ month: "2026-11", reported: 9, solved: null }]);
    expect(await readLakehouse(warehouse, "monthly", { area: "bd-002" })).toMatchObject([{ reported: null, solved: null }]);
    expect(JSON.stringify(await readLakehouse(warehouse, "categories"))).not.toMatch(/secret words|JK-1/);
    await expect(readLakehouse(warehouse, "monthly", { area: "x' or 1=1 --" })).rejects.toThrow("bad area");
  }, 180_000);
});
