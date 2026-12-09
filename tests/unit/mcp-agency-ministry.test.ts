import { describe, expect, it, vi } from "vitest";
import { handlePublicRpc } from "@/lib/mcp-public";

type Res = { data: unknown; error: unknown };
/** Table answers are queued per table, so the same table can answer differently on its second query. */
function fakeSb(tables: Record<string, Res[]>) {
  const asked: string[] = [];
  const from = (table: string) => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "order", "contains", "in"]) q[m] = (...a: unknown[]) => { if (m === "select") asked.push(`${table}:${String(a[0])}`); return q; };
    q.then = (ok: (v: unknown) => unknown) => Promise.resolve((tables[table] ?? []).shift() ?? { data: [], error: null }).then(ok);
    return q;
  };
  return { sb: { from, rpc: vi.fn() } as never, asked };
}
const run = async (sb: never) => {
  const r = (await handlePublicRpc({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "agency_directory", arguments: {} } }, sb)) as { result: { isError: boolean; content: { text: string }[] } };
  return { isError: r.result.isError, data: JSON.parse(r.result.content[0].text) as Record<string, unknown>[] };
};
const ag = (key: string, gov_body_id: string | null) => ({ key, name_bn: "এ", name_en: key, categories: ["roads"], contact_channel: null, url: null, source: "s", checked_at: "2026-12-01", gov_body_id });
const body = (id: string, slug: string, kind: string, parent_slug: string | null) => ({ id, slug, kind, name_bn: slug, name_en: slug, parent_slug });

describe("agency_directory with the government structure (NT-G1)", () => {
  it("names the linked body and the ministry above it, and never exposes the raw link id", async () => {
    const { sb } = fakeSb({
      agencies: [{ data: [ag("lged", "b-dept"), ag("plain", null)], error: null }],
      public_gov_bodies: [
        { data: [body("b-dept", "dept-x", "department", "min-y")], error: null },   // the linked body
        { data: [body("b-min", "min-y", "ministry", null)], error: null },           // its parent, looked up next
      ],
    });
    const { isError, data } = await run(sb);
    expect(isError).toBe(false);
    const lged = data.find((a) => a.key === "lged")!;
    expect(lged.gov_body).toMatchObject({ slug: "dept-x", kind: "department" });
    expect(lged.ministry).toMatchObject({ slug: "min-y", kind: "ministry" });
    expect(lged).not.toHaveProperty("gov_body_id");
    expect(data.find((a) => a.key === "plain")).toMatchObject({ gov_body: null, ministry: null });
  });
  it("a body that is itself a ministry is its own ministry", async () => {
    const { sb } = fakeSb({ agencies: [{ data: [ag("a", "b-min")], error: null }], public_gov_bodies: [{ data: [body("b-min", "min-y", "ministry", null)], error: null }] });
    expect((await run(sb)).data[0]).toMatchObject({ gov_body: { slug: "min-y" }, ministry: { slug: "min-y" } });
  });
  it("a body with no ministry above it has ministry null (nothing is guessed)", async () => {
    const { sb } = fakeSb({ agencies: [{ data: [ag("a", "b1")], error: null }], public_gov_bodies: [{ data: [body("b1", "commission-z", "commission", null)], error: null }] });
    expect((await run(sb)).data[0]).toMatchObject({ gov_body: { slug: "commission-z" }, ministry: null });
  });
  it("before migration 0302 (no link column) the tool still answers, without a ministry", async () => {
    const { sb, asked } = fakeSb({ agencies: [{ data: null, error: { code: "42703" } }, { data: [{ ...ag("old", null), gov_body_id: undefined }], error: null }] });
    const { isError, data } = await run(sb);
    expect(isError).toBe(false);
    expect(data[0]).toMatchObject({ key: "old", gov_body: null, ministry: null });
    expect(asked[0]).toContain("gov_body_id");
    expect(asked[1]).not.toContain("gov_body_id");
  });
});
