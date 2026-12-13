import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The reporter may read their own issue, so listIssueMedia must not hand them an engineer photo the office has not published.
const MEDIA = [
  { id: "report-1", storage_path: "i/a.jpg", phase: "report", visibility: "private", moderation_status: "pending" },
  { id: "work-hidden", storage_path: "i/b.jpg", phase: "completion", visibility: "private", moderation_status: "pending" },
  { id: "work-public", storage_path: "i/c.jpg", phase: "completion", visibility: "public", moderation_status: "approved" },
].map((r) => ({ ...r, media_type: "image", caption: null, width: 1, height: 1, upload_status: "ready", scan_status: "not_scanned", poster_path: null }));

/** Just enough of the query builder: filters are applied, the result is awaited or read with maybeSingle(). */
function table(rows: Record<string, unknown>[]) {
  let out = rows;
  const q = {
    select: () => q, order: () => q,
    eq: (k: string, v: unknown) => { out = out.filter((r) => !(k in r) || r[k] === v); return q; },
    neq: (k: string, v: unknown) => { out = out.filter((r) => r[k] !== v); return q; },
    maybeSingle: async () => ({ data: out[0] ?? null }),
    then: (done: (r: { data: unknown }) => unknown) => done({ data: out }),
  };
  return q;
}
vi.mock("@/lib/supabase/service", () => ({
  serviceClient: () => ({
    from: (name: string) => table(name === "issues" ? [{ id: "issue-1", public_visibility: true }] : MEDIA),
    storage: { from: () => ({ createSignedUrls: async (paths: string[]) => ({ data: paths.map((p) => ({ path: p, signedUrl: `signed:${p}` })) }) }) },
  }),
}));

/** The viewer's own session: row level security decides which work-photo rows it gets (the reporter: published only). */
const viewer = (seesIssue: boolean, workRows: string[]) => ({
  from: (name: string) => table(name === "issues" ? (seesIssue ? [{ id: "issue-1" }] : []) : MEDIA.filter((m) => workRows.includes(m.id))),
}) as never;

describe("engineer photos in the shared media list", () => {
  const ids = async (sb: never) => (await (await import("@/lib/media")).listIssueMedia(sb, "JK-2026-0001")).map((m) => m.id);
  it("reporter: own photos and published work photos only", async () => { expect(await ids(viewer(true, ["work-public"]))).toEqual(["report-1", "work-public"]); });
  it("office: everything", async () => { expect(await ids(viewer(true, ["work-hidden", "work-public"]))).toEqual(["report-1", "work-hidden", "work-public"]); });
  it("public: approved only", async () => { expect(await ids(viewer(false, []))).toEqual(["work-public"]); });
});

describe("the demo chain: send, accept, photo, submit, check", () => {
  beforeEach(async () => { (await import("@/lib/demo/work")).resetDemoWork(); window.history.replaceState({}, "", "/"); });
  afterEach(() => window.history.replaceState({}, "", "/"));
  const run = async <T,>(path: string, method = "GET", body?: unknown) => (await (await import("@/lib/demo-sim")).simulate(path, { method, body }))!.data as T;

  it("shows the citizen every step, and the after photo only once the office confirmed", async () => {
    const REF = "JKD-2026-0108";
    expect(await run(`/issues/${REF}/progress`)).toEqual([]);
    const { referral } = await run<{ referral: string }>(`/office/issues/${REF}/work-order`, "POST", { agency_id: "demo-engineer-office" });
    const eng = (action: string, body?: unknown) => run(`/engineer/work-orders/${referral}/${action}`, "POST", body);
    await expect(eng("stage", { stage: "in_progress" })).rejects.toMatchObject({ status: 409 });   // accept first
    await eng("stage", { stage: "accepted" });
    await expect(eng("submit", { note: "Roof sealed" })).rejects.toMatchObject({ fieldErrors: { _: "photo_needed" } });
    const form = new FormData(); form.append("phase", "completion");
    const photo = await run<{ id: string }>(`/engineer/work-orders/${referral}/photos`, "POST", form);
    await eng("submit", { note: "Roof sealed" });

    const citizen = async () => (await run<{ id: string }[]>(`/issues/${REF}/media`)).map((m) => m.id);
    expect(await citizen()).not.toContain(photo.id);
    expect((await run<{ referral_id: string }[]>("/office/work-orders")).map((o) => o.referral_id)).toContain(referral);
    await run(`/office/work-orders/${referral}/verify`, "POST", { note: "Checked on site", photo_ids: [photo.id] });
    expect(await citizen()).toContain(photo.id);
    const steps = await run<{ stage: string; current_stage: string }[]>(`/issues/${REF}/progress`);
    expect(steps.map((s) => s.stage)).toEqual(["sent", "accepted", "done", "verified"]);
    expect(steps.every((s) => s.current_stage === "verified")).toBe(true);
    // The server-rendered sample page is told through a cookie, so its status and 4-step progress say solved too.
    const { demoCaseRecord } = await import("@/lib/demo/cases");
    const cookie = /jk_demo_solved=([^;]*)/.exec(document.cookie)?.[1];
    expect(demoCaseRecord(REF, "en", cookie)).toMatchObject({ status: "resolved", statusDetail: "resolved" });
  }, 20_000);

  it("has a sample order at each working stage", async () => {
    const stages = (await run<{ stage: string }[]>("/engineer/work-orders")).map((o) => o.stage).sort();
    expect(stages).toEqual(["done", "in_progress", "returned", "scheduled", "sent", "verified"]);
  });
});

describe("overdue and notification links", () => {
  it("is late only while the office still waits for the work", async () => {
    const { isOverdue } = await import("@/lib/work-orders-api");
    expect(isOverdue({ due_date: "2026-01-01", stage: "in_progress" }, "2026-01-02")).toBe(true);
    expect(isOverdue({ due_date: "2026-01-02", stage: "in_progress" }, "2026-01-02")).toBe(false);
    expect(isOverdue({ due_date: "2026-01-01", stage: "done" }, "2026-01-02")).toBe(false);
  });
  it("opens the right screen for each side", async () => {
    const { noticeHref } = await import("@/lib/notifications-api");
    expect(noticeHref({ type: "work_update", ref: "JK-1" })).toBe("/engineer");
    expect(noticeHref({ type: "work_check", ref: "JK-1" })).toBe("/office/JK-1");
    expect(noticeHref({ type: "issue_status", ref: "JK-1" })).toBe("/issue/JK-1");
  });
});

describe("the work stage on My reports", () => {
  const reports = [{ ref: "A", title: "a", category: "roads", area: "", status: "referred", createdAt: "" }, { ref: "B", title: "b", category: "roads", area: "", status: "received", createdAt: "" }] as never;
  const sb = (result: { data: unknown; error: unknown }) => ({ from: () => ({ select: () => ({ in: () => ({ order: async () => result }) }) }) }) as never;

  it("takes the latest step's stage, and leaves reports without a work order alone", async () => {
    const { withWorkStage } = await import("@/lib/my-reports");
    const out = await withWorkStage(sb({ data: [{ case_ref: "A", current_stage: "accepted" }, { case_ref: "A", current_stage: "in_progress" }], error: null }), reports);
    expect(out.map((r) => r.workStage)).toEqual(["in_progress", undefined]);
  });
  it("never breaks the list when the stage cannot be read", async () => {
    const { withWorkStage } = await import("@/lib/my-reports");
    expect(await withWorkStage(sb({ data: null, error: { message: "no view yet" } }), reports)).toEqual(reports);
  });
});

describe("engineer office directory key", () => {
  it("builds a safe directory key from the English name, or none", async () => {
    const { officeKey } = await import("@/lib/engineer-offices-api");
    expect(officeKey("Sample Roads Office (North)")).toBe("ag-sample-roads-office-north");
    expect(officeKey("নমুনা অফিস")).toBe("");
    expect(officeKey("x".repeat(200)).length).toBeLessThanOrEqual(60);
  });
});

describe("engineer office list (server)", () => {
  const AGENCIES = [{ id: "a1", key: "ag-one", name_bn: "ক", name_en: "One", executes_work: true }, { id: "a2", key: null, name_bn: "খ", name_en: "No key", executes_work: false }];
  const DATA: Record<string, unknown[]> = {
    agencies: AGENCIES,
    office_members: [{ id: "m1", user_id: "u1", agency_id: "a1", status: "active", created_at: "2026-12-01", constituencies: { key: "k", name_bn: "এ", name_en: "A" } }],
    office_invitations: [{ id: "i1", email: "x@example.test", agency_id: "a1", expires_at: "2027-01-01", constituencies: null }],
    constituencies: [{ key: "k", name_bn: "এ", name_en: "A" }],
    profiles: [{ id: "u1", display_name: " Sample Engineer " }],
  };
  const sb = {
    from: (t: string) => { const q = { select: () => q, eq: () => q, in: () => q, gt: () => q, order: () => q, limit: () => q, then: (done: (r: unknown) => unknown) => done({ data: DATA[t], error: null }) }; return q; },
    rpc: async (name: string) => ({ data: name === "public_feature_flags" ? [{ key: "work_orders", enabled: false, data_status: "planned" }] : null, error: null }),
  };

  it("is for administrators only", async () => {
    const { listEngineerOffices } = await import("@/lib/engineer-offices");
    await expect(listEngineerOffices({ actor: { role: "staff" }, sb } as never)).rejects.toMatchObject({ code: "forbidden" });
  });
  it("puts accounts and waiting invitations under their office", async () => {
    const { listEngineerOffices } = await import("@/lib/engineer-offices");
    const { data } = (await listEngineerOffices({ actor: { role: "admin" }, sb } as never)) as { data: { enabled: boolean; agencies: { key: string; accounts: { name: string }[]; invitations: unknown[] }[] } };
    expect(data.enabled).toBe(false);
    expect(data.agencies.map((a) => a.key)).toEqual(["ag-one"]);
    expect(data.agencies[0].accounts[0].name).toBe("Sample Engineer");
    expect(data.agencies[0].invitations).toHaveLength(1);
  });
});
