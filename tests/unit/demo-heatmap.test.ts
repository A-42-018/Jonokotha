import { describe, expect, test } from "vitest";
import { DEMO_CASES } from "@/lib/demo/cases";
import { demoHeatmap } from "@/lib/demo/heatmap";
import { simulate } from "@/lib/demo-sim";

describe("demo map density layer", () => {
  test("the simulator answers it, so the demo map no longer asks a database that is not there", async () => {
    const r = await simulate("/analytics/heatmap?constituency=sample&days=90&cell_m=1000", { method: "GET" });
    expect(r?.data).toMatchObject({ is_sample: true, period_days: 90, cell_size_m: 1000, min_group_size: 5 });
  });
  test("shows only squares with five or more sample cases, and counts the rest", () => {
    const big = demoHeatmap(null, 90, 100_000);
    expect(big.cells.reduce((n, c) => n + c.count, 0)).toBe(DEMO_CASES.filter((c) => c.days <= 90).length);
    const small = demoHeatmap(null, 90, 1000);
    expect(small.cells.every((c) => c.count >= 5)).toBe(true);
    expect(demoHeatmap(null, 90, 10).cells).toEqual([]);
    expect(demoHeatmap(null, 90, 10).cells_hidden).toBeGreaterThan(0);
  });
  test("follows the category filter", () => {
    expect(demoHeatmap("roads", 90, 100_000).cells.every((c) => c.top_category === "roads")).toBe(true);
  });
});
