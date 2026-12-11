import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import sharp from "sharp";
import type { Ctx } from "@/lib/api";

// The storage client is replaced so no test touches a network; `uploads` and `removed` record what the services did.
const storage = { uploads: [] as { path: string; type: string; bytes: number }[], removed: [] as string[], fail: false };
vi.mock("@/lib/supabase/service", () => ({
  serviceClient: () => ({
    storage: {
      from: (bucket: string) => ({
        upload: async (path: string, body: Uint8Array, o: { contentType: string }) => { if (storage.fail) return { error: { message: "x" } }; storage.uploads.push({ path: `${bucket}/${path}`, type: o.contentType, bytes: body.length }); return { error: null }; },
        remove: async (paths: string[]) => { storage.removed.push(...paths.map((p) => `${bucket}/${p}`)); return { error: null }; },
      }),
    },
  }),
}));

import {
  adminAddFile, adminFromLink, adminGetNotice, adminHide, adminListDomains, adminListNotices, adminPublish, adminReview, adminSetDomain, adminUnhide, adminUpdateDraft, adminWithdraw,
  checkUpload, officeAddFile, officeCorrect, officeCreateDraft, officeListNotices, officePublish, officeRemoveFile, officeReturn, officeSubmit, officeUpdateDraft, officeWithdraw,
} from "@/lib/notices";

const BODY = "b1b1b1b1-8a3a-4a43-9d7c-2a4b9f0c1111";
const OTHER_BODY = "c2c2c2c2-8a3a-4a43-9d7c-2a4b9f0c2222";
const FILE_ID = "6f1b1c1e-8a3a-4a43-9d7c-2a4b9f0c3333";
const REF = "NT-2026-7";
const row = (o: Record<string, unknown> = {}) => ({ id: "n1n1n1n1-8a3a-4a43-9d7c-2a4b9f0c4444", ref: REF, origin: "office", status: "draft", issuer_body_id: BODY, kind: "notice", title_bn: "শিরোনাম", source_url: null, created_by: "me", ...o });

type Gov = { bodyId: string; bodySlug: string; govRole: "editor" | "approver" | "viewer" }[];
type Call = [string, unknown];
/**
 * A fake client. `rpc` answers from a table (a result of the form {__error} is a database refusal); `from(table)` is a chain whose end answers with `tables[table]`
 * (one row for maybeSingle, the list for a plain await). Every call is recorded so a test can prove that nothing was written.
 */
function ctx(o: {
  rpc?: Record<string, unknown>; err?: Record<string, { code: string; details?: string; message?: string }>; tables?: Record<string, unknown[]>; params?: Record<string, string>;
  role?: string; aal?: "aal1" | "aal2"; gov?: Gov; body?: unknown; query?: string; req?: Request;
}) {
  const calls: Call[] = [];
  const sb = {
    rpc: async (fn: string, args: unknown) => { calls.push([fn, args]); if (o.err?.[fn]) return { data: null, error: o.err[fn] }; return { data: o.rpc && fn in o.rpc ? o.rpc[fn] : {}, error: null }; },
    from: (t: string) => {
      const rows = o.tables?.[t] ?? [];
      const chain: Record<string, unknown> = {};
      for (const m of ["select", "eq", "neq", "in", "order", "limit", "or"]) chain[m] = (...a: unknown[]) => { calls.push([`from:${t}.${m}`, a]); return chain; };
      chain.maybeSingle = async () => ({ data: rows[0] ?? null, error: null });
      chain.then = (res: (v: unknown) => unknown) => res({ data: rows, error: null });
      return chain;
    },
  };
  const c = {
    sb, req: o.req ?? new Request("http://x.test/api/v1/x"), url: new URL(`http://x.test/api/v1/x${o.query ?? ""}`), params: o.params ?? {},
    actor: { id: "me", role: o.role ?? "staff", aal: o.aal ?? "aal2", offices: [], gov: o.gov }, body: o.body,
  } as unknown as Ctx;
  return { c, calls, wrote: () => calls.filter(([f]) => f.startsWith("notice_") && f !== "notice_source_suffixes" && f !== "notice_possible_duplicates") };
}
const as = (govRole: "editor" | "approver" | "viewer", bodyId = BODY): Gov => [{ bodyId, bodySlug: "m-fisheries", govRole }];

beforeEach(() => { storage.uploads = []; storage.removed = []; storage.fail = false; delete process.env.MALWARE_SCAN_URL; });
afterEach(() => { vi.unstubAllGlobals(); delete process.env.MALWARE_SCAN_URL; });

describe("office routes: the permission check comes before any write", () => {
  const actions: [string, (c: Ctx) => Promise<unknown>, "editor" | "viewer", string][] = [
    ["update draft", officeUpdateDraft, "viewer", "draft"], ["submit", officeSubmit, "viewer", "submit"], ["return", officeReturn, "editor", "return"],
    ["publish", officePublish, "editor", "publish"], ["withdraw", officeWithdraw, "editor", "withdraw"], ["correct", officeCorrect, "editor", "correct"], ["add file", officeAddFile, "viewer", "draft"],
  ];
  test.each(actions)("%s: a member without the right is refused and nothing is written", async (_n, fn, role) => {
    const { c, wrote } = ctx({ gov: as(role), params: { ref: REF }, tables: { notices: [row()] }, body: { note: "ok ok ok", reason: "a public reason here" } });
    await expect(fn(c)).rejects.toMatchObject({ code: "forbidden", fieldErrors: { _: "no_permission" } });
    expect(wrote()).toEqual([]);
  });
  test("a member of ANOTHER body is refused", async () => {
    const { c, wrote } = ctx({ gov: as("approver", OTHER_BODY), params: { ref: REF }, tables: { notices: [row()] } });
    await expect(officePublish(c)).rejects.toMatchObject({ code: "forbidden" });
    expect(wrote()).toEqual([]);
  });
  test("a citizen and an administrator are refused every write (an administrator never posts as a body)", async () => {
    for (const role of ["citizen", "admin", "moderator"]) {
      const { c, wrote } = ctx({ role, params: { ref: REF }, tables: { notices: [row()] }, rpc: { gov_can_explain: "no_permission" } });
      for (const fn of [officeSubmit, officePublish, officeUpdateDraft]) await expect(fn(c)).rejects.toMatchObject({ code: "forbidden" });
      expect(wrote(), role).toEqual([]);
    }
  });
  test("a collected item or a typed link is not an office notice (404)", async () => {
    for (const origin of ["collector", "admin"]) {
      const { c, wrote } = ctx({ gov: as("approver"), params: { ref: REF }, tables: { notices: [row({ origin })] } });
      await expect(officePublish(c)).rejects.toMatchObject({ code: "not_found" });
      expect(wrote()).toEqual([]);
    }
  });
  test("a bad reference is a 404 before the database is asked", async () => {
    const { c, calls } = ctx({ gov: as("approver"), params: { ref: "../etc" } });
    await expect(officePublish(c)).rejects.toMatchObject({ code: "not_found" });
    expect(calls).toEqual([]);
  });
});

describe("the second step (aal2) for publish, withdraw and correct", () => {
  test.each([["publish", officePublish], ["withdraw", officeWithdraw], ["correct", officeCorrect]] as const)("%s without aal2 answers mfa_required and writes nothing", async (_n, fn) => {
    const { c, wrote } = ctx({ gov: as("approver"), aal: "aal1", params: { ref: REF }, tables: { notices: [row({ status: "published" })] }, body: { reason: "this was posted by mistake", note: "fixed the closing date" }, rpc: { gov_can_explain: "mfa_required" } });
    await expect(fn(c)).rejects.toMatchObject({ code: "forbidden", fieldErrors: { _: "mfa_required" } });
    expect(wrote()).toEqual([]);
  });
  test("the database's word wins when the in-memory check says yes but the database says the step is missing", async () => {
    const { c, wrote } = ctx({ gov: as("approver"), aal: "aal2", params: { ref: REF }, tables: { notices: [row({ status: "submitted" })] }, rpc: { gov_can_explain: "mfa_required" } });
    await expect(officePublish(c)).rejects.toMatchObject({ fieldErrors: { _: "mfa_required" } });
    expect(wrote()).toEqual([]);
  });
  test("with the step done, publish reaches the database function", async () => {
    const { c, calls } = ctx({ gov: as("approver"), params: { ref: REF }, tables: { notices: [row({ status: "submitted" })] }, rpc: { gov_can_explain: "ok", notice_publish: { ref: REF, status: "published" } } });
    const r = await officePublish(c);
    expect(calls.map(([f]) => f)).toEqual(["from:notices.select", "from:notices.eq", "gov_can_explain", "notice_publish"]);
    expect(r.headers?.["Cache-Control"]).toBe("private, no-store");
  });
  test("the two-person refusal comes through as rule_not_met / self_approval", async () => {
    const { c } = ctx({ gov: as("approver"), params: { ref: REF }, tables: { notices: [row({ status: "submitted" })] }, rpc: { gov_can_explain: "ok" }, err: { notice_publish: { code: "JK003", details: "self_approval" } } });
    await expect(officePublish(c)).rejects.toMatchObject({ code: "rule_not_met", fieldErrors: { _: "self_approval" } });
  });
  test("a draft that was never submitted, a full day and a repeated page are stable codes too", async () => {
    for (const token of ["self_publish_not_allowed", "daily_cap", "duplicate_memo", "duplicate_source", "body_not_verified"]) {
      const { c } = ctx({ gov: as("approver"), params: { ref: REF }, tables: { notices: [row({ status: "submitted" })] }, rpc: { gov_can_explain: "ok" }, err: { notice_publish: { code: "JK003", details: token } } });
      await expect(officePublish(c)).rejects.toMatchObject({ code: "rule_not_met", fieldErrors: { _: token } });
    }
  });
  test("an illegal move is 409 invalid_transition", async () => {
    const { c } = ctx({ gov: as("approver"), params: { ref: REF }, tables: { notices: [row({ status: "published" })] }, rpc: { gov_can_explain: "ok" }, err: { notice_publish: { code: "JK001" } } });
    await expect(officePublish(c)).rejects.toMatchObject({ code: "invalid_transition" });
  });
});

describe("create and change a draft", () => {
  test("only the keys sent go to the database; a closing day becomes the end of that day in Dhaka time", async () => {
    const { c, calls } = ctx({ gov: as("editor"), tables: { gov_bodies: [{ id: BODY }] }, rpc: { gov_can_explain: "ok", notice_save_draft: { ref: REF } },
      body: { body: "m-fisheries", title_bn: "মাছ ধরা বন্ধ", closes_at: "2026-12-30", scope_level: "district", areas: [{ admin_unit_id: "6f1b1c1e-8a3a-4a43-9d7c-2a4b9f0c5555" }] } });
    const r = await officeCreateDraft(c);
    expect(r.status).toBe(201);
    const save = calls.find(([f]) => f === "notice_save_draft")![1] as Record<string, unknown>;
    expect(save).toEqual({ p_ref: null, p_body: "m-fisheries", p_fields: { title_bn: "মাছ ধরা বন্ধ", closes_at: "2026-12-30T17:59:59.000Z", scope_level: "district" }, p_areas: [{ admin_unit_id: "6f1b1c1e-8a3a-4a43-9d7c-2a4b9f0c5555" }] });
  });
  test("a body the caller cannot see is a 404; a viewer cannot draft", async () => {
    await expect(officeCreateDraft(ctx({ gov: as("editor"), tables: { gov_bodies: [] }, body: { body: "m-x" } }).c)).rejects.toMatchObject({ code: "not_found" });
    const v = ctx({ gov: as("viewer"), tables: { gov_bodies: [{ id: BODY }] }, body: { body: "m-fisheries" } });
    await expect(officeCreateDraft(v.c)).rejects.toMatchObject({ code: "forbidden" });
    expect(v.wrote()).toEqual([]);
  });
  test("unknown keys, bad kinds, HTML, a link that is not https and an area naming both are a 422", async () => {
    const base = { body: "m-fisheries" };
    for (const bad of [{ status: "published" }, { kind: "advert" }, { topics: ["nonsense"] }, { title_bn: "<b>x</b> শিরোনাম" }, { source_url: "http://a.example.test/x" }, { closes_at: "soon" },
                       { areas: [{ admin_unit_id: "6f1b1c1e-8a3a-4a43-9d7c-2a4b9f0c5555", constituency_id: "6f1b1c1e-8a3a-4a43-9d7c-2a4b9f0c6666" }] }, { approved_by: "me" }, { origin: "collector" }]) {
      const { c, wrote } = ctx({ gov: as("editor"), tables: { gov_bodies: [{ id: BODY }] }, rpc: { gov_can_explain: "ok" }, body: { ...base, ...bad } });
      await expect(officeCreateDraft(c), JSON.stringify(bad)).rejects.toMatchObject({ code: "validation_failed" });
      expect(wrote()).toEqual([]);
    }
  });
  test("a field error from the database names the field", async () => {
    const { c } = ctx({ gov: as("editor"), params: { ref: REF }, tables: { notices: [row()] }, rpc: { gov_can_explain: "ok" }, body: { title_bn: "নতুন শিরোনাম" }, err: { notice_save_draft: { code: "JK002", details: "source_domain" } } });
    await expect(officeUpdateDraft(c)).rejects.toMatchObject({ code: "validation_failed", fieldErrors: { source_domain: "required_or_invalid" } });
  });
  test("a patch can clear a text with null and send nothing else", async () => {
    const { c, calls } = ctx({ gov: as("editor"), params: { ref: REF }, tables: { notices: [row()] }, rpc: { gov_can_explain: "ok" }, body: { title_en: null } });
    await officeUpdateDraft(c);
    expect(calls.find(([f]) => f === "notice_save_draft")![1]).toEqual({ p_ref: REF, p_body: null, p_fields: { title_en: null }, p_areas: null });
  });
  test("return and withdraw need their text; correct needs a note", async () => {
    const t = { gov: as("approver"), params: { ref: REF }, tables: { notices: [row({ status: "submitted" })] }, rpc: { gov_can_explain: "ok" } };
    await expect(officeReturn(ctx({ ...t, body: { note: "no" } }).c)).rejects.toMatchObject({ code: "validation_failed" });
    await expect(officeWithdraw(ctx({ ...t, body: { reason: "short" } }).c)).rejects.toMatchObject({ code: "validation_failed" });
    await expect(officeCorrect(ctx({ ...t, body: {} }).c)).rejects.toMatchObject({ code: "validation_failed" });
    const ok = ctx({ ...t, body: { note: "fixed the closing date", fields: { closes_at: "2026-12-31" } } });
    const r = await officeCorrect(ok.c);
    expect(r.status).toBe(201);
    expect(ok.calls.find(([f]) => f === "notice_correct")![1]).toMatchObject({ p_ref: REF, p_note: "fixed the closing date", p_fields: { closes_at: "2026-12-31T17:59:59.000Z" } });
  });
});

describe("lists", () => {
  test("a person with no body gets an empty answer without a query, and the form's allowlist is returned", async () => {
    const none = ctx({ role: "staff", gov: [] });
    const r = await officeListNotices(none.c);
    expect(r.data).toEqual({ items: [], source_suffixes: [] });
    expect(none.calls).toEqual([]);
    const mine = ctx({ gov: as("editor"), tables: { notices: [row()] }, rpc: { notice_source_suffixes: [".example.test"] } });
    expect((await officeListNotices(mine.c)).data).toMatchObject({ items: [{ ref: REF }], source_suffixes: [".example.test"] });
    expect(mine.calls).toContainEqual(["from:notices.neq", ["status", "collected"]]);
  });
  test("naming another body's slug is a 404; paging gives a cursor only when there is more", async () => {
    await expect(officeListNotices(ctx({ gov: as("editor"), query: "?body=m-other", tables: { gov_bodies: [{ id: OTHER_BODY }] } }).c)).rejects.toMatchObject({ code: "not_found" });
    const rows = [1, 2, 3].map((i) => row({ id: `00000000-0000-4000-8000-00000000000${i}`, ref: `NT-2026-${i}`, updated_at: `2026-12-0${i}T00:00:00+00:00` }));
    const r = await officeListNotices(ctx({ gov: as("editor"), query: "?limit=2", tables: { notices: rows }, rpc: { notice_source_suffixes: [] } }).c);
    expect(r.page).toEqual({ next_cursor: "2026-12-02T00:00:00+00:00_00000000-0000-4000-8000-000000000002", limit: 2 });
    await expect(officeListNotices(ctx({ gov: as("editor"), query: "?after=bad" }).c)).rejects.toMatchObject({ code: "validation_failed" });
    await expect(officeListNotices(ctx({ gov: as("editor"), query: "?status=nope" }).c)).rejects.toMatchObject({ code: "validation_failed" });
  });
  test("the review queue is for administrators and moderators and starts with collected items", async () => {
    for (const role of ["citizen", "staff"]) await expect(adminListNotices(ctx({ role }).c)).rejects.toMatchObject({ code: "forbidden" });
    const { c, calls } = ctx({ role: "moderator", tables: { notices: [row({ origin: "collector", status: "collected", issuer_body_id: null })] } });
    await adminListNotices(c);
    expect(calls).toContainEqual(["from:notices.eq", ["status", "collected"]]);
  });
});

describe("administrator and moderator routes", () => {
  const mod = (extra: Parameters<typeof ctx>[0] = {}) => ctx({ role: "moderator", params: { ref: REF }, tables: { notices: [row({ origin: "collector", status: "collected", issuer_body_id: null })] }, rpc: { gov_mfa_ok: true }, ...extra });
  test("every admin function refuses a citizen and a publisher before touching the database", async () => {
    for (const role of ["citizen", "staff"]) {
      const { c, calls } = ctx({ role, gov: as("approver"), params: { ref: REF, id: FILE_ID }, body: { decision: "reject", note: "not official", reason: "legal order received", issuer: "m-x", source_url: "https://a.example.test/x", suffix: "x.test" } });
      for (const f of [adminListNotices, adminGetNotice, adminReview, adminPublish, adminWithdraw, adminHide, adminUnhide, adminFromLink, adminUpdateDraft, adminAddFile, adminListDomains, adminSetDomain]) {
        await expect(f(c), f.name).rejects.toMatchObject({ code: "forbidden" });
      }
      expect(calls, role).toEqual([]);
    }
  });
  test("from-link, unhide, domain changes and typed-draft edits are for administrators only, not moderators", async () => {
    const { c, calls } = mod({ body: { issuer: "m-x", source_url: "https://a.example.test/x", reason: "the legal order is withdrawn", suffix: "x.test" } });
    for (const f of [adminFromLink, adminUnhide, adminSetDomain, adminUpdateDraft]) await expect(f(c), f.name).rejects.toMatchObject({ code: "forbidden" });
    expect(calls).toEqual([]);
  });
  test("approving needs the second step: without it nothing is written; rejecting does not ask for it", async () => {
    const a = mod({ rpc: { gov_mfa_ok: false }, body: { decision: "approve", changes: { issuer: "m-fisheries", title_bn: "শিরোনাম" } } });
    await expect(adminReview(a.c)).rejects.toMatchObject({ fieldErrors: { _: "mfa_required" } });
    expect(a.wrote()).toEqual([]);
    const r = mod({ rpc: { gov_mfa_ok: false, notice_review_collected: { status: "rejected" } }, body: { decision: "reject", note: "not an official page" } });
    await adminReview(r.c);
    expect(r.calls.map(([f]) => f)).toContain("notice_review_collected");
    expect(r.calls.map(([f]) => f)).not.toContain("gov_mfa_ok");
  });
  test("approve passes the reviewer's corrections, the issuer slug and the areas to the database", async () => {
    const { c, calls } = mod({ body: { decision: "approve", note: "checked on the official page", changes: { issuer: "m-fisheries", title_bn: "মাছ ধরা বন্ধ", closes_at: "2026-12-30", areas: [] } }, rpc: { gov_mfa_ok: true, notice_review_collected: { status: "published" } } });
    await adminReview(c);
    expect(calls.find(([f]) => f === "notice_review_collected")![1]).toEqual({
      p_ref: REF, p_decision: "approve", p_note: "checked on the official page", p_duplicate_of: null,
      p_changes: { title_bn: "মাছ ধরা বন্ধ", closes_at: "2026-12-30T17:59:59.000Z", issuer: "m-fisheries" }, p_areas: [],
    });
  });
  test("reject needs a reason, duplicate names the other notice, an unknown decision is a 422", async () => {
    await expect(adminReview(mod({ body: { decision: "reject" } }).c)).rejects.toMatchObject({ code: "validation_failed", fieldErrors: { note: "required_or_invalid" } });
    await expect(adminReview(mod({ body: { decision: "duplicate" } }).c)).rejects.toMatchObject({ code: "validation_failed", fieldErrors: { duplicate_of: "required_or_invalid" } });
    await expect(adminReview(mod({ body: { decision: "publish" } }).c)).rejects.toMatchObject({ code: "validation_failed" });
    const ok = mod({ body: { decision: "duplicate", duplicate_of: "NT-2026-3" }, rpc: { notice_review_collected: { status: "rejected" } } });
    await adminReview(ok.c);
    expect(ok.calls.find(([f]) => f === "notice_review_collected")![1]).toMatchObject({ p_decision: "duplicate", p_duplicate_of: "NT-2026-3" });
  });
  test("publish, withdraw and hide ask for the second step; hide and withdraw need a public reason", async () => {
    for (const f of [adminPublish, adminWithdraw, adminHide]) {
      const { c, wrote } = mod({ rpc: { gov_mfa_ok: false }, body: { reason: "a legal order was received" } });
      await expect(f(c), f.name).rejects.toMatchObject({ fieldErrors: { _: "mfa_required" } });
      expect(wrote()).toEqual([]);
    }
    await expect(adminHide(mod({ body: { reason: "short" } }).c)).rejects.toMatchObject({ code: "validation_failed" });
    const ok = mod({ body: { reason: "a legal order was received" }, rpc: { gov_mfa_ok: true, notice_hide: { status: "hidden" } } });
    await adminHide(ok.c);
    expect(ok.calls.find(([f]) => f === "notice_hide")![1]).toEqual({ p_ref: REF, p_reason: "a legal order was received" });
  });
  test("an administrator unhides; the typist cannot publish their own typed notice (the database's JK003)", async () => {
    const un = ctx({ role: "admin", params: { ref: REF }, tables: { notices: [row({ status: "hidden" })] }, body: { reason: "the order was lifted today" }, rpc: { gov_mfa_ok: true, notice_unhide: { status: "published" } } });
    await adminUnhide(un.c);
    const pub = ctx({ role: "admin", params: { ref: REF }, tables: { notices: [row({ origin: "admin" })] }, rpc: { gov_mfa_ok: true }, err: { notice_publish: { code: "JK003", details: "self_approval" } } });
    await expect(adminPublish(pub.c)).rejects.toMatchObject({ code: "rule_not_met", fieldErrors: { _: "self_approval" } });
  });
  test("from-link needs an https link and a verified issuer; a page that is already a notice is rule_not_met", async () => {
    await expect(adminFromLink(ctx({ role: "admin", body: { issuer: "m-x", source_url: "http://a.example.test/x" } }).c)).rejects.toMatchObject({ code: "validation_failed" });
    await expect(adminFromLink(ctx({ role: "admin", body: { issuer: "m-x", source_url: "https://a.example.test/x", fields: { source_url: "https://b.example.test/y" } } }).c)).rejects.toMatchObject({ code: "validation_failed" });
    const dup = ctx({ role: "admin", body: { issuer: "m-x", source_url: "https://a.example.test/x" }, err: { notice_from_link: { code: "JK003", details: "duplicate_source" } } });
    await expect(adminFromLink(dup.c)).rejects.toMatchObject({ code: "rule_not_met", fieldErrors: { _: "duplicate_source" } });
    const ok = ctx({ role: "admin", body: { issuer: "m-x", source_url: "https://a.example.test/x", fields: { title_bn: "শিরোনাম" } }, rpc: { notice_from_link: { ref: REF } } });
    const r = await adminFromLink(ok.c);
    expect(r.status).toBe(201);
    expect(ok.calls[0]).toEqual(["notice_from_link", { p_issuer: "m-x", p_source_url: "https://a.example.test/x", p_fields: { title_bn: "শিরোনাম" }, p_areas: null }]);
  });
  test("the detail carries likely duplicates for the reviewer", async () => {
    const { c } = mod({ rpc: { notice_possible_duplicates: [{ ref: "NT-2026-3", status: "published", reason: "same_page" }] } });
    expect(((await adminGetNotice(c)).data as { possible_duplicates: unknown[] }).possible_duplicates).toHaveLength(1);
  });
  test("domains: suffixes are checked, an exception needs a reason, the default cannot be switched off", async () => {
    for (const body of [{ suffix: "Bad Suffix", reason: "a recorded reason here" }, { suffix: "x.test", reason: "short" }, { suffix: "x.test", reason: "a recorded reason here", extra: 1 }]) {
      await expect(adminSetDomain(ctx({ role: "admin", body }).c)).rejects.toMatchObject({ code: "validation_failed" });
    }
    const ok = ctx({ role: "admin", body: { suffix: "Recruit.Example.org", reason: "the recruitment platform is official" }, rpc: { notice_domain_set: { suffix: "recruit.example.org", active: true } } });
    await adminSetDomain(ok.c);
    expect(ok.calls[0]).toEqual(["notice_domain_set", { p_suffix: "recruit.example.org", p_reason: "the recruitment platform is official", p_active: true }]);
    const off = ctx({ role: "admin", body: { suffix: ".gov.example", reason: "switch the default off now", active: false }, err: { notice_domain_set: { code: "JK003", details: "default_domain" } } });
    await expect(adminSetDomain(off.c)).rejects.toMatchObject({ code: "rule_not_met", fieldErrors: { _: "default_domain" } });
  });
});

// ---- files --------------------------------------------------------------------------------------------------------------------------------------------------

const bytes = (s: string) => new TextEncoder().encode(s);
const PDF = bytes("%PDF-1.7\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n");
const png = () => sharp({ create: { width: 40, height: 30, channels: 3, background: "#336699" } }).png().toBuffer();
/**
 * A multipart request without the byte round trip: jsdom's File and the server's Request do not mix (parsing hangs), so the request hands the form over itself.
 * The real parsing is Next's; what the service does with the file is what is tested here.
 */
const upload = (data: Uint8Array | Buffer, name = "notice.pdf", type = "application/pdf", title?: string) => {
  const f = new FormData();
  const copy = new Uint8Array(data);
  const file = new File([copy], name, { type });
  Object.defineProperty(file, "arrayBuffer", { value: async () => copy.buffer });
  f.set("file", file);
  if (title) f.set("title", title);
  return { headers: new Headers({ "content-type": "multipart/form-data; boundary=x" }), formData: async () => f } as unknown as Request;
};
const filesCtx = (req: Request, extra: Parameters<typeof ctx>[0] = {}) => ctx({ gov: as("editor"), params: { ref: REF }, tables: { notices: [row()] }, rpc: { gov_can_explain: "ok", notice_file_add: { id: FILE_ID, kind: "upload" } }, req, ...extra });

describe("checkUpload: what a file must pass", () => {
  test("a PDF keeps its bytes; the scan answer is carried", async () => {
    const r = await checkUpload(PDF);
    expect(r).toMatchObject({ mime: "application/pdf", ext: "pdf", scan: "not_scanned" });
    expect(Buffer.from(r.bytes).equals(Buffer.from(PDF))).toBe(true);
  });
  test("a web page renamed .pdf is refused, and so is text, an empty file and a file over 10 MB", async () => {
    for (const bad of [bytes("<!doctype html><html><body>%PDF-1.7</body></html>"), bytes("just some words"), bytes("  %PDF-1.7"), new Uint8Array(0)]) {
      await expect(checkUpload(bad)).rejects.toMatchObject({ code: "validation_failed" });
    }
    const big = new Uint8Array(10_000_001); big.set(bytes("%PDF-1.4"));
    await expect(checkUpload(big)).rejects.toMatchObject({ code: "validation_failed", fieldErrors: { file: "size" } });
  });
  test("an HTML file with an image type, an SVG and a script are refused as the wrong type", async () => {
    for (const bad of [bytes("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"), bytes("GIF89a....."), bytes("#!/bin/sh\nrm -rf /")]) {
      await expect(checkUpload(bad)).rejects.toMatchObject({ code: "validation_failed", fieldErrors: { file: "type" } });
    }
  });
  test("an image is decoded and re-encoded as JPEG", async () => {
    const r = await checkUpload(await png());
    expect(r).toMatchObject({ mime: "image/jpeg", ext: "jpg" });
    expect(r.bytes[0]).toBe(0xff);
    expect(r.bytes[1]).toBe(0xd8);
  });
  test("the scan fails closed: a scanner that says no rejects, an unreachable scanner is a 503, a clean answer is carried", async () => {
    process.env.MALWARE_SCAN_URL = "https://scanner.test/scan";
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ clean: false }), { status: 200 }));
    await expect(checkUpload(PDF)).rejects.toMatchObject({ code: "validation_failed", fieldErrors: { file: "rejected" } });
    vi.stubGlobal("fetch", async () => { throw new Error("down"); });
    await expect(checkUpload(PDF)).rejects.toMatchObject({ code: "unavailable" });
    vi.stubGlobal("fetch", async () => new Response("not json", { status: 200 }));
    await expect(checkUpload(PDF)).rejects.toMatchObject({ code: "validation_failed" });
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ clean: true }), { status: 200 }));
    expect((await checkUpload(PDF)).scan).toBe("clean");
  });
});

describe("attach a file", () => {
  test("a PDF is stored in the private bucket under the notice's folder, then the row is added with its hash and scan state", async () => {
    const { c, calls } = filesCtx(upload(PDF, "n.pdf", "application/pdf", "মূল নোটিশ"));
    const r = await officeAddFile(c);
    expect(r.status).toBe(201);
    expect(storage.uploads).toHaveLength(1);
    expect(storage.uploads[0].path).toMatch(/^notice-files\/n1n1n1n1-8a3a-4a43-9d7c-2a4b9f0c4444\/[0-9a-f-]{36}\.pdf$/);
    expect(storage.uploads[0].type).toBe("application/pdf");
    const add = calls.find(([f]) => f === "notice_file_add")![1] as Record<string, unknown>;
    expect(add).toMatchObject({ p_ref: REF, p_kind: "upload", p_mime: "application/pdf", p_bytes: PDF.length, p_title: "মূল নোটিশ", p_scan: "not_scanned" });
    expect(add.p_sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(add.p_storage_path).toBe(storage.uploads[0].path.replace("notice-files/", ""));
  });
  test("an HTML file renamed .pdf never reaches storage or the database", async () => {
    const { c, wrote } = filesCtx(upload(bytes("<html><script>alert(1)</script></html>"), "evil.pdf", "application/pdf"));
    await expect(officeAddFile(c)).rejects.toMatchObject({ code: "validation_failed" });
    expect(storage.uploads).toEqual([]);
    expect(wrote()).toEqual([]);
  });
  test("when the database refuses the row, the stored object is removed again", async () => {
    const { c } = filesCtx(upload(PDF), { err: { notice_file_add: { code: "JK003", details: "file_limit" } } });
    await expect(officeAddFile(c)).rejects.toMatchObject({ code: "rule_not_met", fieldErrors: { _: "file_limit" } });
    expect(storage.removed).toEqual([storage.uploads[0].path]);
  });
  test("a storage failure is a 500 and no row is added", async () => {
    storage.fail = true;
    const { c, wrote } = filesCtx(upload(PDF));
    await expect(officeAddFile(c)).rejects.toMatchObject({ code: "internal_error" });
    expect(wrote()).toEqual([]);
  });
  test("an official link is sent as JSON; the database checks the allowlist", async () => {
    const req = new Request("http://x.test/api/v1/x/files", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: "https://a.example.test/n.pdf", title: "মূল পাতা" }) });
    const { c, calls } = filesCtx(req, { rpc: { gov_can_explain: "ok", notice_file_add: { id: FILE_ID, kind: "link" } } });
    await officeAddFile(c);
    expect(calls.find(([f]) => f === "notice_file_add")![1]).toEqual({ p_ref: REF, p_kind: "link", p_url: "https://a.example.test/n.pdf", p_title: "মূল পাতা" });
    expect(storage.uploads).toEqual([]);
    const bad = new Request("http://x.test/api/v1/x/files", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: "javascript:alert(1)" }) });
    await expect(officeAddFile(filesCtx(bad).c)).rejects.toMatchObject({ code: "validation_failed" });
    const off = new Request("http://x.test/api/v1/x/files", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: "https://evil.test/x" }) });
    await expect(officeAddFile(filesCtx(off, { err: { notice_file_add: { code: "JK002", details: "source_domain" } } }).c)).rejects.toMatchObject({ fieldErrors: { source_domain: "required_or_invalid" } });
  });
  test("a viewer cannot attach; the reviewer route works for a collected item", async () => {
    const v = filesCtx(upload(PDF), { gov: as("viewer") });
    await expect(officeAddFile(v.c)).rejects.toMatchObject({ code: "forbidden" });
    expect(storage.uploads).toEqual([]);
    const a = ctx({ role: "moderator", params: { ref: REF }, tables: { notices: [row({ origin: "collector", status: "collected", issuer_body_id: null })] }, req: upload(PDF), rpc: { notice_file_add: { id: FILE_ID, kind: "upload" } } });
    expect((await adminAddFile(a.c)).status).toBe(201);
  });
  test("removing a file deletes the object only when no other row uses it", async () => {
    const one = filesCtx(new Request("http://x.test"), { params: { ref: REF, id: FILE_ID }, rpc: { gov_can_explain: "ok", notice_file_remove: { id: FILE_ID, delete_path: "n1/abc.pdf" } } });
    await officeRemoveFile(one.c);
    expect(storage.removed).toEqual(["notice-files/n1/abc.pdf"]);
    storage.removed = [];
    const shared = filesCtx(new Request("http://x.test"), { params: { ref: REF, id: FILE_ID }, rpc: { gov_can_explain: "ok", notice_file_remove: { id: FILE_ID, delete_path: null } } });
    await officeRemoveFile(shared.c);
    expect(storage.removed).toEqual([]);
    await expect(officeRemoveFile(filesCtx(new Request("http://x.test"), { params: { ref: REF, id: "nope" } }).c)).rejects.toMatchObject({ code: "not_found" });
  });
});
