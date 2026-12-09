import { describe, expect, it } from "vitest";
import type { Ctx } from "@/lib/api";
import { runShadowBatch } from "@/lib/ai/triage-service";

/** A fake database client that records every call. Shadow mode may only read, and call its two functions. */
function fakeCtx(role: "admin" | "staff") {
  const calls: string[] = [];
  const issue = { id: "i1", ref: "JK-1", title: "Water pipe broken", description: "The main water pipe on our lane is broken and no water has come for ten days.", area: "Lane 2", category: "water", constituency_id: "c1", assigned_to: null, lat: 1, duration_text: "10 days", affected_who: "40 families" };
  const q = (table: string, data: unknown) => {
    const b: Record<string, unknown> = {};
    for (const m of ["select", "in", "eq", "neq", "order", "limit"]) b[m] = () => { calls.push(`${table}.${m}`); return b; };
    for (const m of ["insert", "update", "delete", "upsert"]) b[m] = () => { calls.push(`WRITE ${table}.${m}`); return b; };
    b.then = (ok: (v: unknown) => void) => ok({ data, error: null });
    return b;
  };
  const sb = {
    from: (t: string) => q(t, t === "issues" ? [issue] : []),
    rpc: async (fn: string, args: Record<string, unknown>) => {
      calls.push(`rpc ${fn}`);
      if (fn === "triage_shadow_pending") return { data: [{ issue_id: "i1", ref: "JK-1" }], error: null };
      if (fn === "record_triage_shadow") { calls.push(`level=${args.p_level} parts=${JSON.stringify(args.p_parts)}`); return { data: {}, error: null }; }
      return { data: [], error: null };
    },
  };
  return { ctx: { sb, actor: { id: "u1", role, offices: [] } } as unknown as Ctx, calls };
}

describe("shadow mode never changes a case", () => {
  it("reads closed cases and only calls the two shadow functions", async () => {
    const { ctx, calls } = fakeCtx("admin");
    const r = await runShadowBatch(ctx, 5);
    expect(r.checked).toBe(1);
    expect(calls.filter((c) => c.startsWith("WRITE"))).toEqual([]);
    expect(calls.filter((c) => c.startsWith("rpc")).sort()).toEqual(["rpc issue_affected_counts", "rpc record_triage_shadow", "rpc triage_shadow_pending"]);
  });
  it("stores ids and points only, never text from the case", async () => {
    const { ctx, calls } = fakeCtx("admin");
    await runShadowBatch(ctx, 5);
    const parts = calls.find((c) => c.startsWith("level="))!;
    expect(parts).not.toMatch(/water|lane|family/i);
    expect(parts).toMatch(/"id":"danger"/);
  });
  it("refuses anyone but an administrator before touching the database", async () => {
    const { ctx, calls } = fakeCtx("staff");
    await expect(runShadowBatch(ctx, 5)).rejects.toMatchObject({ code: "forbidden" });
    expect(calls).toEqual([]);
  });
});
