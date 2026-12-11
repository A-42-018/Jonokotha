import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { hideSmall as appRule } from "@/lib/trends";
import { aggregate, hideSmall } from "../../scripts/lib/warehouse.mjs";

const report = (n: number, over: Record<string, unknown> = {}) => Array.from({ length: n }, () => ({ created_at: "2026-11-30T20:00:00Z", category: "roads", constituency_key: "bd-001", status_detail: "submitted", is_demo: false, title: "secret words", ref: "JK-1", ...over }));
const rows = [...report(7), ...report(6, { status_detail: "resolved" }), ...report(2, { category: "water", constituency_key: "bd-002" }), ...report(9, { is_demo: true, constituency_key: "demo-1" })];

describe("warehouse counts (WP D)", () => {
  it("uses the same hiding rule as the app", () => {
    for (let reported = 0; reported < 25; reported++) for (let solved = 0; solved <= reported; solved++) expect(hideSmall(reported, solved)).toEqual(appRule(reported, solved));
  });
  it("counts by Bangladesh month, keeps sample reports apart and hides small groups", () => {
    const { monthly, categories } = aggregate(rows);
    expect(monthly.find((r) => r.area === "bd-001")).toEqual({ area: "bd-001", sample: false, month: "2026-12", reported: 13, solved: 6 });
    expect(monthly.find((r) => r.area === "all" && !r.sample)).toMatchObject({ reported: 15, solved: 6 });
    expect(monthly.find((r) => r.area === "bd-002")).toMatchObject({ reported: null, solved: null });
    expect(monthly.find((r) => r.area === "all" && r.sample)).toMatchObject({ reported: 9 });
    expect(categories.find((r) => r.area === "all" && !r.sample && "category" in r && r.category === "water")).toMatchObject({ reported: null });
  });
  it("keeps no text and no reference", () => {
    expect(JSON.stringify(aggregate(rows))).not.toMatch(/secret words|JK-1/);
  });
});

describe("building and asking the warehouse", () => {
  it("writes Parquet and a report, and the MCP server reads them back", () => {
    const dir = mkdtempSync(join(tmpdir(), "jk-wh-"));
    const input = join(dir, "rows.json");
    writeFileSync(input, JSON.stringify(rows));
    const out = join(dir, "out");
    const built = spawnSync(process.execPath, ["scripts/warehouse.mjs", "--input", input, "--out", out], { encoding: "utf8" });
    expect(built.stderr).toBe("");
    expect(built.status).toBe(0);
    for (const f of ["monthly.parquet", "categories.parquet", "report.html"]) expect(existsSync(join(out, f))).toBe(true);
    const html = readFileSync(join(out, "report.html"), "utf8");
    expect(html).toContain("<svg");
    expect(html).toContain("fewer than 5");
    expect(html).toContain("not shown");

    const ask = [
      { jsonrpc: "2.0", id: 1, method: "tools/list" },
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "monthly_trend", arguments: { area: "bd-001" } } },
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "monthly_trend", arguments: { area: "x' or 1=1 --" } } },
      { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "category_totals", arguments: { area: "bd-002" } } },
    ];
    const mcp = spawnSync(process.execPath, ["scripts/mcp-analytics.mjs"], { input: ask.map((m) => JSON.stringify(m)).join("\n") + "\n", encoding: "utf8", env: { ...process.env, WAREHOUSE_DIR: out } });
    const answers = mcp.stdout.trim().split("\n").map((l) => JSON.parse(l));
    expect(answers[0].result.tools.map((t: { name: string }) => t.name)).toEqual(["warehouse_info", "monthly_trend", "category_totals"]);
    expect(JSON.parse(answers[1].result.content[0].text).rows).toEqual([{ month: "2026-12", reported: 13, solved: 6 }]);
    expect(answers[2].result.isError).toBe(true);
    expect(JSON.parse(answers[3].result.content[0].text).rows).toEqual([{ category: "water", reported: null, solved: null }]);
  }, 60_000);
});
