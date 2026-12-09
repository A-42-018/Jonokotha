import { describe, expect, test } from "vitest";
import type { Ctx } from "@/lib/api";
import { adminHolderAction, adminLinkAgency, adminListBodies, adminSaveBody, adminSaveHolder, adminSetCategory, adminVerifyBody, getBody, listBodies, listOfficeHolders } from "@/lib/gov";

type Call = [string, ...unknown[]];
/** A fake client: tables answer with fixed rows, rpc answers from a table of results. Every chained call is recorded. */
function ctx(o: { rows?: Record<string, unknown[]>; rpc?: Record<string, unknown>; query?: string; params?: Record<string, string>; role?: string; body?: unknown }) {
  const calls: Call[] = [];
  const from = (table: string) => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "gt", "or", "order", "limit"]) q[m] = (...a: unknown[]) => { calls.push([`${table}.${m}`, ...a]); return q; };
    q.maybeSingle = async () => ({ data: (o.rows?.[table] ?? [])[0] ?? null, error: null });
    q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: o.rows?.[table] ?? [], error: null }).then(ok);
    return q;
  };
  const sb = { from, rpc: async (fn: string, args: unknown) => { calls.push([`rpc.${fn}`, args]); return { data: o.rpc?.[fn] ?? {}, error: null }; } };
  const c = { sb, url: new URL(`http://x.test/api/v1/gov${o.query ?? ""}`), params: o.params ?? {}, actor: { id: "me", role: o.role ?? "citizen" }, body: o.body } as unknown as Ctx;
  return { c, calls };
}
const row = (slug: string) => ({ id: `id-${slug}`, slug, kind: "ministry", level: "national", name_bn: "ক", name_en: slug });

describe("public reads (verified views only)", () => {
  test("the body list reads the public view, pages by slug and caches for minutes", async () => {
    const { c, calls } = ctx({ query: "?kind=ministry&limit=2&after=a", rows: { public_gov_bodies: [row("b"), row("c"), row("d")] } });
    const r = await listBodies(c);
    expect(calls.every((x) => !x[0].startsWith("gov_bodies"))).toBe(true);
    expect(calls).toContainEqual(["public_gov_bodies.eq", "kind", "ministry"]);
    expect(calls).toContainEqual(["public_gov_bodies.gt", "slug", "a"]);
    expect((r.data as unknown[]).length).toBe(2);
    expect(r.page).toEqual({ next_cursor: "c", limit: 2 });
    expect(r.headers?.["Cache-Control"]).toContain("s-maxage=300");
  });
  test("the search text is cleaned before it reaches the filter", async () => {
    const { c, calls } = ctx({ query: "?q=a,b%25c(d)", rows: { public_gov_bodies: [] } });
    await listBodies(c);
    const or = calls.find((x) => x[0] === "public_gov_bodies.or")![1] as string;
    expect(or).toBe("name_en.ilike.%a b c d%,name_bn.ilike.%a b c d%,short_name.ilike.%a b c d%");
  });
  test("a bad filter value is a 422, not a query", async () => {
    await expect(listBodies(ctx({ query: "?kind=kingdom" }).c)).rejects.toMatchObject({ code: "validation_failed" });
    await expect(listBodies(ctx({ query: "?limit=9999" }).c)).rejects.toMatchObject({ code: "validation_failed" });
  });
  test("one body comes with children, current and past holders, and agencies", async () => {
    const { c } = ctx({ params: { slug: "m1" }, rows: {
      public_gov_bodies: [row("m1")],
      public_gov_office_holders: [{ id: "h1", status: "published", title: "minister" }, { id: "h2", status: "ended", title: "minister" }],
      agencies: [{ key: "a1", name_bn: "খ", name_en: "A1", url: "https://a.gov.bd" }],
    } });
    const d = (await getBody(c)).data as { body: { slug: string }; office_holders: { current: { id: string }[]; past: { id: string }[] }; agencies: unknown[] };
    expect(d.body.slug).toBe("m1");
    expect(d.office_holders.current.map((h) => h.id)).toEqual(["h1"]);
    expect(d.office_holders.past.map((h) => h.id)).toEqual(["h2"]);
    expect(d.agencies).toHaveLength(1);
  });
  test("an unknown or malformed slug is a 404", async () => {
    await expect(getBody(ctx({ params: { slug: "none" }, rows: { public_gov_bodies: [] } }).c)).rejects.toMatchObject({ code: "not_found" });
    await expect(getBody(ctx({ params: { slug: "Bad Slug" } }).c)).rejects.toMatchObject({ code: "not_found" });
  });
  test("current=1 keeps only published holders", async () => {
    const { c, calls } = ctx({ query: "?body=m1&current=1", rows: { public_gov_office_holders: [] } });
    await listOfficeHolders(c);
    expect(calls).toContainEqual(["public_gov_office_holders.eq", "status", "published"]);
    expect(calls).toContainEqual(["public_gov_office_holders.eq", "body_slug", "m1"]);
  });
});

describe("admin writes go through the audited database functions", () => {
  const body = { slug: "m1", kind: "ministry", level: "national", name_bn: "মন্ত্রণালয়", name_en: "Ministry One" };
  test("only an administrator creates or edits a body", async () => {
    await expect(adminSaveBody(ctx({ role: "citizen", body }).c)).rejects.toMatchObject({ code: "forbidden" });
    await expect(adminSaveBody(ctx({ role: "moderator", body }).c)).rejects.toMatchObject({ code: "forbidden" });
    const { c, calls } = ctx({ role: "admin", body, rpc: { gov_body_upsert: { slug: "m1", action: "created", status: "draft" } } });
    const r = await adminSaveBody(c);
    expect(r.status).toBe(201);
    expect(calls[0][0]).toBe("rpc.gov_body_upsert");
  });
  test("an invalid domain or an unknown field is refused before the database", async () => {
    await expect(adminSaveBody(ctx({ role: "admin", body: { ...body, official_domains: ["not a domain"] } }).c)).rejects.toMatchObject({ code: "validation_failed" });
    await expect(adminSaveBody(ctx({ role: "admin", body: { ...body, status: "verified" } }).c)).rejects.toMatchObject({ code: "validation_failed" });
  });
  test("a moderator may verify (a different person is checked by the database), a citizen may not", async () => {
    await expect(adminVerifyBody(ctx({ role: "citizen", params: { slug: "m1" }, body: { decision: "verify" } }).c)).rejects.toMatchObject({ code: "forbidden" });
    const { c, calls } = ctx({ role: "moderator", params: { slug: "m1" }, body: { decision: "verify" }, rpc: { gov_body_verify: { status: "verified" } } });
    await adminVerifyBody(c);
    expect(calls[0]).toEqual(["rpc.gov_body_verify", { p_slug: "m1", p_decision: "verify", p_note: null }]);
    await expect(adminVerifyBody(ctx({ role: "admin", params: { slug: "m1" }, body: { decision: "approve" } }).c)).rejects.toMatchObject({ code: "validation_failed" });
  });
  test("the list tells the screen which drafts the signed-in person created", async () => {
    const mine = { ...row("a"), created_by: "me" }, theirs = { ...row("b"), created_by: "other" };
    const r = await adminListBodies(ctx({ role: "admin", rows: { gov_bodies: [mine, theirs] } }).c);
    expect((r.data as { slug: string; created_by_me: boolean }[]).map((b) => [b.slug, b.created_by_me])).toEqual([["a", true], ["b", false]]);
  });
  const holder = { body_slug: "m1", name_bn: "নাম", name_en: "Name", title: "minister", term_start: "2026-01-01", source_url: "https://x.gov.bd/p", source_checked_at: "2026-12-01" };
  test("a holder needs one https source link and a check date; admin only", async () => {
    await expect(adminSaveHolder(ctx({ role: "moderator", body: holder }).c)).rejects.toMatchObject({ code: "forbidden" });
    await expect(adminSaveHolder(ctx({ role: "admin", body: { ...holder, source_url: "http://x" } }).c)).rejects.toMatchObject({ code: "validation_failed" });
    await expect(adminSaveHolder(ctx({ role: "admin", body: { ...holder, photo_url: "https://x/p.jpg" } }).c)).rejects.toMatchObject({ code: "validation_failed" });
    const { c } = ctx({ role: "admin", body: holder, rpc: { office_holder_save: { id: "h1", status: "draft" } } });
    expect((await adminSaveHolder(c)).status).toBe(201);
  });
  test("publish, end and withdraw map to their functions; an unknown action is a 404", async () => {
    const id = "6f1b1c1e-8a3a-4a43-9d7c-2a4b9f0c1111";
    const a = ctx({ role: "admin", params: { id, action: "publish" } });
    await adminHolderAction(a.c);
    expect(a.calls[0]).toEqual(["rpc.office_holder_publish", { p_id: id }]);
    const e = ctx({ role: "admin", params: { id, action: "end" }, body: { term_end: "2026-12-01" } });
    await adminHolderAction(e.c);
    expect(e.calls[0]).toEqual(["rpc.office_holder_end_term", { p_id: id, p_term_end: "2026-12-01", p_note: null }]);
    await expect(adminHolderAction(ctx({ role: "admin", params: { id, action: "withdraw" }, body: { reason: "no" } }).c)).rejects.toMatchObject({ code: "validation_failed" });
    await expect(adminHolderAction(ctx({ role: "admin", params: { id, action: "delete" } }).c)).rejects.toMatchObject({ code: "not_found" });
    await expect(adminHolderAction(ctx({ role: "admin", params: { id: "nope", action: "publish" } }).c)).rejects.toMatchObject({ code: "not_found" });
    await expect(adminHolderAction(ctx({ role: "citizen", params: { id, action: "publish" } }).c)).rejects.toMatchObject({ code: "forbidden" });
  });
  test("the category map and the agency link are admin only", async () => {
    await expect(adminSetCategory(ctx({ role: "moderator", body: { category: "roads", body_slug: "m1" } }).c)).rejects.toMatchObject({ code: "forbidden" });
    const s = ctx({ role: "admin", body: { category: "roads", body_slug: "m1", basis: "primary" } });
    await adminSetCategory(s.c);
    expect(s.calls[0]).toEqual(["rpc.set_category_body", { p_category: "roads", p_body: "m1", p_basis: "primary", p_note: null, p_remove: false }]);
    const l = ctx({ role: "admin", body: { agency: "lged", body_slug: null } });
    await adminLinkAgency(l.c);
    expect(l.calls[0]).toEqual(["rpc.link_agency_body", { p_agency: "lged", p_body: null }]);
    await expect(adminLinkAgency(ctx({ role: "citizen", body: { agency: "lged", body_slug: "m1" } }).c)).rejects.toMatchObject({ code: "forbidden" });
  });
});
