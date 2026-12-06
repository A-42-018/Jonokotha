import { describe, expect, it, vi } from "vitest";
import { ApiError, type Ctx } from "@/lib/api";
import { BATCH_MAX, batchEligible, boundsOf, cellOf, gapTotals, groupByArea, nextStep, nudgeCounts, project, refsInBox, refsInCells, safeGap, stepProgress, type CoverageGap, type QueuePoint } from "@/lib/office-ops";
import { runBatch } from "@/lib/office-ops-service";
import { p2 } from "@/lib/strings";
import { isAllowedTransition } from "@/lib/transitions";
import { readFileSync, readdirSync } from "node:fs";

const P = (ref: string, lat: number, lng: number, area = "", status: QueuePoint["status"] = "submitted"): QueuePoint => ({ ref, title: ref, category: "roads", status, priority: "normal", area, lat, lng, mine: false, assigned: false });

describe("map geometry", () => {
  const pts = [P("A", 23.0, 90.0), P("B", 23.5, 90.5), P("C", 24.0, 91.0)];
  const b = boundsOf(pts)!;
  it("puts north up and keeps every point in the unit square", () => {
    expect(project(pts[2], b)).toEqual({ x: 1, y: 0 });
    expect(project(pts[0], b)).toEqual({ x: 0, y: 1 });
    expect(project(pts[1], b)).toEqual({ x: 0.5, y: 0.5 });
  });
  it("centres a single point instead of dividing by zero, and has no bounds for none", () => {
    const one = boundsOf([pts[0]])!;
    expect(project(pts[0], one)).toEqual({ x: 0.5, y: 0.5 });
    expect(boundsOf([])).toBeNull();
  });
  it("selects by square and by box", () => {
    const c = cellOf(project(pts[0], b));
    expect(refsInCells(pts, b, [`${c.row}:${c.col}`])).toEqual(["A"]);
    expect(refsInCells(pts, b, [])).toEqual([]);
    expect(refsInBox(pts, b, { x: 0.4, y: 0 }, { x: 1, y: 0.6 }).sort()).toEqual(["B", "C"]);
    expect(refsInBox(pts, null, { x: 0, y: 0 }, { x: 1, y: 1 })).toEqual([]);
  });
  it("groups by written place name, biggest first, ignoring blanks", () => {
    const g = groupByArea([P("A", 1, 1, "Ward 2"), P("B", 1, 1, "Ward 1"), P("C", 1, 1, "Ward 1"), P("D", 1, 1, "  ")]);
    expect(g).toEqual([{ area: "Ward 1", refs: ["B", "C"] }, { area: "Ward 2", refs: ["A"] }]);
  });
});

describe("batch eligibility mirrors the state machine", () => {
  it("acknowledge only where the table allows it", () => {
    for (const s of ["submitted", "under_review", "needs_information", "reopened", "acknowledged", "assigned", "in_progress", "resolved", "closed"] as const) {
      expect(batchEligible("acknowledge", s), s).toBe(isAllowedTransition(s, "acknowledged"));
    }
  });
  it("assign is not offered on finished cases", () => {
    expect(batchEligible("assign_me", "submitted")).toBe(true);
    for (const s of ["resolved", "closed", "rejected", "duplicate", "out_of_jurisdiction"] as const) expect(batchEligible("assign_me", s), s).toBe(false);
  });
});

describe("coverage gap keeps the small-count rule", () => {
  const g = (cells: CoverageGap["cells"]): CoverageGap => ({ cells, cols: 2, rows: 1, min_group_size: 5, cell_size_m: 1000, period_days: 90, reports_without_position: 0, constituency: "x" });
  it("drops a count below 5 even if the server sent one", () => {
    const s = safeGap(g([{ row: 0, col: 0, lat: 0, lng: 0, level: "ok", count: 3 }, { row: 0, col: 1, lat: 0, lng: 0, level: "few", count: 2 }, { row: 1, col: 0, lat: 0, lng: 0, level: "ok", count: 7 }]));
    expect(s.cells.map((c) => [c.level, c.count])).toEqual([["few", null], ["few", null], ["ok", 7]]);
    expect(gapTotals(s)).toEqual({ none: 0, few: 2, ok: 1 });
  });
  it("migration 0104 never returns a count under 5", () => {
    const sql = readFileSync("supabase/migrations/0104_office_operations.sql", "utf8");
    expect(sql).toMatch(/case when p\.n >= k then p\.n end/);
    expect(sql).toMatch(/k constant integer := 5/);
  });
});

describe("nudge ladder and steps", () => {
  it("counts rungs", () => {
    expect(nudgeCounts({ without_target: 0, items: [{ ref: "a", rung: 1, due_kind: "update", hours_late: 2, assigned: true }, { ref: "b", rung: 3, due_kind: "update", hours_late: 99, assigned: false }] })).toEqual({ 1: 1, 2: 0, 3: 1 });
  });
  it("shows progress and the first open step", () => {
    const s = [{ id: "2", position: 2, title: "b", agency_name: null, note: null, done_at: null }, { id: "1", position: 1, title: "a", agency_name: null, note: null, done_at: "2026-01-01" }];
    expect(stepProgress(s)).toEqual({ done: 1, total: 2 });
    expect(nextStep(s)?.id).toBe("2");
    expect(nextStep([{ ...s[0], done_at: "x" }])).toBeNull();
  });
});

describe("migrations stay read-only on issues and go through audited functions", () => {
  const sql = (n: string) => readFileSync(`supabase/migrations/${n}`, "utf8").replace(/--[^\n]*/g, "");
  it("0104 does not write to issues", () => { expect(sql("0104_office_operations.sql")).not.toMatch(/\b(update|insert into|delete from)\s+issues\b/i); });
  it("0105 has no direct write grants and audits every function", () => {
    const s = sql("0105_issue_steps.sql");
    expect(s).toMatch(/revoke all on issue_steps from anon, authenticated/);
    expect(s).not.toMatch(/grant\s+(insert|update|delete)/i);
    expect((s.match(/perform audit_write/g) ?? []).length).toBe(3);
    expect(s).not.toMatch(/\b(update|insert into)\s+issues\b/i);
  });
});

describe("POST /office/batch (service)", () => {
  type Row = { id: string; status: string };
  function ctx(rows: Record<string, Row>, body: unknown, rpcCalls: { fn: string; args: Record<string, unknown> }[] = []): Ctx {
    const sb = {
      from: () => ({ select: () => ({ eq: (_c: string, ref: string) => ({ maybeSingle: async () => ({ data: rows[ref] ?? null, error: null }) }) }) }),
      rpc: vi.fn(async (fn: string, args: Record<string, unknown>) => {
        rpcCalls.push({ fn, args });
        if (fn === "transition_issue") return { data: { status: args.p_to }, error: null };
        if (fn === "assign_issue") return { data: { assignee: args.p_assignee }, error: null };
        return { data: null, error: null };
      }),
    };
    return { req: new Request("http://x"), url: new URL("http://x"), rid: "r1", ip: "", sb: sb as never, user: { id: "11111111-1111-4111-8111-111111111111" } as never, actor: { id: "u", role: "staff", offices: [{ constituencyKey: "k", officeRole: "office_manager" }], aal: "aal1" } as never, params: {}, body };
  }
  it("refuses a body without confirm: true and runs nothing", async () => {
    const calls: { fn: string; args: Record<string, unknown> }[] = [];
    await expect(runBatch(ctx({ "A-1": { id: "i1", status: "submitted" } }, { action: "acknowledge", refs: ["A-1"] }, calls))).rejects.toBeInstanceOf(ApiError);
    await expect(runBatch(ctx({}, { action: "acknowledge", refs: ["A-1"], confirm: false }, calls))).rejects.toBeInstanceOf(ApiError);
    expect(calls).toEqual([]);
  });
  it("refuses unknown actions, empty lists and lists over the limit", async () => {
    await expect(runBatch(ctx({}, { action: "resolve", refs: ["A-1"], confirm: true }))).rejects.toBeInstanceOf(ApiError);
    await expect(runBatch(ctx({}, { action: "acknowledge", refs: [], confirm: true }))).rejects.toBeInstanceOf(ApiError);
    await expect(runBatch(ctx({}, { action: "acknowledge", refs: Array.from({ length: BATCH_MAX + 1 }, (_, i) => `A-${i + 100}`), confirm: true }))).rejects.toBeInstanceOf(ApiError);
  });
  it("goes through transition_issue per case, skips the ones the state machine refuses, and writes one batch audit row", async () => {
    const calls: { fn: string; args: Record<string, unknown> }[] = [];
    const rows = { "A-1": { id: "i1", status: "submitted" }, "A-2": { id: "i2", status: "closed" } };
    const r = await runBatch(ctx(rows, { action: "acknowledge", refs: ["A-1", "A-2", "A-3", "A-1"], confirm: true }, calls));
    expect(r.data.ok).toBe(1);
    expect(r.data.failed).toBe(2);
    expect(r.data.results).toEqual([{ ref: "A-1", ok: true }, { ref: "A-2", ok: false, code: "invalid_transition" }, { ref: "A-3", ok: false, code: "not_found" }]);
    expect(calls.filter((c) => c.fn === "transition_issue")).toHaveLength(1);
    const audit = calls.find((c) => c.fn === "office_batch_audit")!;
    expect(audit.args).toMatchObject({ p_action: "acknowledge", p_refs: ["A-1", "A-2", "A-3"], p_ok: 1, p_failed: 2 });
  });
  it("takes cases as the caller's own, never for another person", async () => {
    const calls: { fn: string; args: Record<string, unknown> }[] = [];
    await runBatch(ctx({ "A-1": { id: "i1", status: "in_progress" } }, { action: "assign_me", refs: ["A-1"], confirm: true }, calls));
    const a = calls.find((c) => c.fn === "assign_issue" || c.fn === "transition_issue")!;
    expect(JSON.stringify(a.args)).toContain("11111111-1111-4111-8111-111111111111");
  });
});

describe("strings", () => {
  it("Bangla and English have the same keys, and every key is used by a component or the dictionary builder", () => {
    const bn = Object.keys(p2.bn).filter((k) => k.startsWith("oo")), en = Object.keys(p2.en).filter((k) => k.startsWith("oo"));
    expect(bn.sort()).toEqual(en.sort());
    const files = readdirSync("src/components/office").filter((f) => /^(QueueMap|CoverageGap|QueueFlags|StepChecklist)\.tsx$/.test(f)).map((f) => readFileSync(`src/components/office/${f}`, "utf8")).join("\n") + readFileSync("src/app/office/layout.tsx", "utf8") + readFileSync("src/app/office/map/page.tsx", "utf8");
    const dynamic = ["ooCode_", "ooNudgeKind_"];
    const unused = bn.filter((k) => !files.includes(k) && !dynamic.some((d) => k.startsWith(d)));
    expect(unused).toEqual([]);
  });
});
