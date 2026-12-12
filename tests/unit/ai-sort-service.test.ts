import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const runAgent = vi.fn();
vi.mock("@/lib/ai/run", () => ({ runAgent: (o: unknown) => runAgent(o), defaultModel: () => "test-model" }));

import { decideAiSort, loadAiSort, runAiSort } from "@/lib/ai/priority-service";
import { contentHash, type SortCase } from "@/lib/ai/priority";
import type { Ctx } from "@/lib/api";
import { loadQueueSignals } from "@/lib/office-queue-service";

type Row = Record<string, unknown>;
const AREA = "area-uuid";
const issue = (n: number): Row => ({ id: `id-${n}`, ref: `JK-${n}`, title: `Problem ${n}`, description: "Something is broken.", area: "Ward 1", category: "roads", duration_text: null, affected_who: null, created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, 1000 - n)).toISOString() });
const asCase = (r: Row): SortCase => ({ id: r.id as string, ref: r.ref as string, title: r.title as string, description: r.description as string, category: r.category as string, area: r.area as string, durationText: null, affectedWho: null, affectedCount: 0, photos: 0, videos: 0 });

/** A stand-in for the database: the tables the service reads and the two functions it writes through. */
function db(issues: Row[], stored: Row[] = [], { missing = false } = {}) {
  const calls: { fn: string; args: Row }[] = [];
  const table = (name: string) => {
    let ids: string[] | null = null, single = false;
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "not", "order", "limit", "neq", "gt"]) q[m] = () => q;
    q.in = (_col: string, v: string[]) => { ids = v; return q; };
    q.maybeSingle = () => { single = true; return q; };
    q.then = (resolve: (v: unknown) => void) => {
      if (missing && name.startsWith("ai_priorit")) return resolve({ data: null, error: { code: "PGRST205" } });
      const data = name === "constituencies" ? { id: AREA } : name === "issues" ? issues : name === "ai_priorities" ? stored.filter((s) => ids!.includes(s.issue_id as string)) : single ? null : [];
      resolve({ data, error: null });
    };
    return q;
  };
  const rpc = async (fn: string, args: Row) => {
    calls.push({ fn, args });
    if (fn === "issue_affected_counts") return { data: [], error: null };
    if (fn === "begin_ai_priority_run") return { data: "run-1", error: null };
    if (fn === "finish_ai_priority_run") {
      for (const r of args.p_rows as Row[]) stored.push({ ...r, decision: "pending", final_level: null, sorted_at: "2026-12-12T00:00:00Z", decided_at: null });
      return { data: (args.p_rows as Row[]).length, error: null };
    }
    if (fn === "decide_ai_priority") return { data: { ref: args.p_ref, decision: args.p_decision, final_level: args.p_level, decided_at: "now" }, error: null };
    return { data: null, error: { code: "PGRST202" } };
  };
  return { sb: { from: table, rpc } as never, calls, stored };
}

const actor = (officeRole: string) => ({ id: "u1", role: "staff", aal: "aal1", offices: [{ constituencyId: AREA, officeRole }] });
let key = 0;
const ctx = (sb: never, body: unknown = {}, role = "office_manager", params: Record<string, string> = {}) =>
  ({ sb, body: { constituency: `area-${++key}`, ...(body as object) }, actor: actor(role), user: { id: "u1" }, rid: "rid-12345678", params }) as unknown as Ctx;
const reply = async (o: { input: string }) => ({
  ok: true, runId: null, latencyMs: 1,
  data: { cases: o.input.split("\n").slice(1).map((l) => ({ id: JSON.parse(l).id, level: "normal", reason: "A routine repair.", danger_words: [], people_at_risk: "", affected: "", evidence: "" })) },
});

beforeEach(() => { runAgent.mockReset(); runAgent.mockImplementation(reply); process.env.ANTHROPIC_API_KEY = "test-key"; });

describe("the button (runAiSort)", () => {
  it("sends at most 40 cases, newest first, in batches, and says how many are left", async () => {
    const d = db(Array.from({ length: 47 }, (_, i) => issue(i + 1)));
    const r = await runAiSort(ctx(d.sb));
    expect(r).toMatchObject({ sorted: 40, left: 7 });
    expect(runAgent).toHaveBeenCalledTimes(4);
    expect(d.calls.find((c) => c.fn === "begin_ai_priority_run")!.args.p_count).toBe(40);
    const saved = d.calls.find((c) => c.fn === "finish_ai_priority_run")!.args.p_rows as Row[];
    expect(saved.map((s) => s.issue_id)).toEqual(Array.from({ length: 40 }, (_, i) => `id-${i + 1}`));
    expect(saved[0]).not.toHaveProperty("ref");
    expect(runAgent.mock.calls[0][0]).toMatchObject({ agent: "triage", storeOutput: false, actorId: "u1" });
  });

  it("does not pay twice for an unchanged case, and sorts a changed one or one staff ask to redo", async () => {
    const [a, b] = [issue(1), issue(2)];
    const kept = (r: Row, hash: string) => ({ issue_id: r.id, content_hash: hash, level: "low", reason: "r", facts: {}, emergency: false, decision: "accepted", final_level: null, sorted_at: "x", decided_at: "x" });
    const same = db([a, b], [kept(a, contentHash(asCase(a))), kept(b, contentHash(asCase(b)))]);
    expect(await runAiSort(ctx(same.sb))).toMatchObject({ sorted: 0, left: 0 });
    expect(runAgent).not.toHaveBeenCalled();
    expect(same.calls.some((c) => c.fn === "begin_ai_priority_run")).toBe(false);

    const changed = db([a, b], [kept(a, contentHash(asCase(a))), kept(b, "0".repeat(64))]);
    expect(await runAiSort(ctx(changed.sb))).toMatchObject({ sorted: 1, left: 0 });
    expect(runAgent.mock.calls[0][0].input).toContain("Problem 2");
    expect(runAgent.mock.calls[0][0].input).not.toContain("Problem 1");

    runAgent.mockClear();
    const again = db([a, b], [kept(a, contentHash(asCase(a)))]);
    expect(await runAiSort(ctx(again.sb, { redo: ["JK-1"] }))).toMatchObject({ sorted: 1, left: 1 });
    expect(runAgent.mock.calls[0][0].input).toContain("Problem 1");
  });

  it.each(["timeout", "error", "refused", "invalid_output"])("on %s stores no result, closes the run and says why", async (reason) => {
    runAgent.mockResolvedValue({ ok: false, reason, runId: null });
    const d = db([issue(1)]);
    await expect(runAiSort(ctx(d.sb))).rejects.toMatchObject({ code: "unavailable", fieldErrors: { _: reason } });
    expect(d.calls.find((c) => c.fn === "finish_ai_priority_run")!.args.p_rows).toEqual([]);
    expect(d.stored).toEqual([]);
  });

  it("asks no model without a key, without the permission, or before the database part exists", async () => {
    await expect(runAiSort(ctx(db([issue(1)]).sb, {}, "case_officer"))).rejects.toMatchObject({ code: "forbidden" });
    await expect(runAiSort(ctx(db([issue(1)]).sb, {}, "mp"))).rejects.toMatchObject({ code: "forbidden" });
    await expect(runAiSort(ctx(db([issue(1)], [], { missing: true }).sb))).rejects.toMatchObject({ code: "unavailable", fieldErrors: { _: "not_ready" } });
    delete process.env.ANTHROPIC_API_KEY;
    await expect(runAiSort(ctx(db([issue(1)]).sb))).rejects.toMatchObject({ code: "unavailable", fieldErrors: { _: "no_key" } });
    expect(runAgent).not.toHaveBeenCalled();
  });

  it("limits presses per office", async () => {
    const d = db([]);
    const c = () => ({ ...ctx(d.sb), body: { constituency: "one-office" } }) as Ctx;
    for (let i = 0; i < 4; i++) await runAiSort(c());
    await expect(runAiSort(c())).rejects.toMatchObject({ code: "rate_limited" });
  });
});

describe("reading never sorts", () => {
  it("loading the queue with stored or missing suggestions calls no model and writes nothing", async () => {
    const d = db([issue(1), issue(2)]);
    expect(await loadAiSort(d.sb, "area-read")).toEqual({ items: {}, lastRun: null });
    const s = await loadQueueSignals(d.sb, "area-read", { ai: true });
    expect(s.ai).toEqual({ items: {}, lastRun: null });
    expect((await loadQueueSignals(d.sb, "area-read")).ai).toBeUndefined();
    expect(runAgent).not.toHaveBeenCalled();
    expect(d.calls.some((c) => /ai_priority/.test(c.fn))).toBe(false);
  });

  it("only the POST route of the button can start a sort", () => {
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));
    const users = files("src").filter((f) => /\brunAiSort\b/.test(readFileSync(f, "utf8"))).map((f) => f.replaceAll("\\", "/"));
    expect(users.sort()).toEqual(["src/app/api/v1/office/ai-sort/route.ts", "src/lib/ai/priority-service.ts"]);
  });
});

describe("a person decides", () => {
  it("passes accept, change and ignore to the audited function, and a change needs a level", async () => {
    const d = db([]);
    const call = (body: unknown) => decideAiSort({ sb: d.sb, body, params: { ref: "JK-1" } } as unknown as Ctx);
    await call({ decision: "accept" });
    await call({ decision: "change", level: "low" });
    await call({ decision: "ignore", level: "low" });
    expect(d.calls.map((c) => c.args)).toEqual([
      { p_ref: "JK-1", p_decision: "accepted", p_level: null },
      { p_ref: "JK-1", p_decision: "changed", p_level: "low" },
      { p_ref: "JK-1", p_decision: "ignored", p_level: null },
    ]);
    await expect(call({ decision: "change" })).rejects.toMatchObject({ code: "validation_failed" });
    await expect(call({ decision: "resolve" })).rejects.toMatchObject({ code: "validation_failed" });
  });
});
