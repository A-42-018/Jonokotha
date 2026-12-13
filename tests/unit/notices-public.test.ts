// NT-N2: the feed writers, the public read services (fake database), the demo samples and the search link. All data is invented.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Ctx } from "../../src/lib/api";
import { clearFlagCache } from "../../src/lib/capabilities";
import { followedBodies } from "../../src/lib/followed-bodies";
import { noticeTools } from "../../src/lib/mcp-notices";
import { isNoticeDataset, noticeDatasetRows } from "../../src/lib/notice-datasets";
import { DEMO_GOV_NOTICES } from "../../src/lib/demo/notices";
import { atomFeed, rssFeed, xmlEscape, type FeedItem, type FeedMeta } from "../../src/lib/feed-xml";
import { noticeHref } from "../../src/lib/notifications-api";
import { areaBoard, bodyFeed, getPublicNotice, listPublicNotices, myNoticeFeed, noticeFeedXml, openNoticeFile } from "../../src/lib/notices-public";
import { decodeCursor } from "../../src/lib/pagination";
import { hitHref } from "../../src/lib/search-api";
import { serviceClient } from "../../src/lib/supabase/service";

vi.mock("../../src/lib/supabase/service", () => ({ serviceClient: vi.fn() }));
afterEach(() => vi.mocked(serviceClient).mockReset());

const parseXml = (s: string) => {
  const doc = new DOMParser().parseFromString(s, "application/xml");
  expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
  return doc;
};
const META: FeedMeta = { title: "Sample <feed> & more", description: "Invented", selfUrl: "https://x.test/f?a=1&b=2", siteUrl: "https://x.test/notices", lang: "en" };
const ITEMS: FeedItem[] = [{ id: "NT-2026-1", url: "https://x.test/notices/NT-2026-1", title: 'Title with <tag> & "quotes" \u0001', summary: "বাংলা ]]> text", published: "2026-03-01T04:00:00+00:00", author: "Sample Ministry", category: "notice" }];

describe("feed-xml", () => {
  it("writes well-formed Atom and RSS with everything escaped", () => {
    for (const xml of [atomFeed(META, ITEMS), rssFeed(META, ITEMS)]) {
      const doc = parseXml(xml);
      expect(doc.getElementsByTagName("title")[0].textContent).toBe("Sample <feed> & more");
      expect(xml).not.toContain("<tag>");
      expect(xml).not.toContain("\u0001");
      expect(xml).toContain("বাংলা ]]&gt; text");
    }
    expect(parseXml(atomFeed(META, ITEMS)).getElementsByTagName("entry")).toHaveLength(1);
    expect(parseXml(rssFeed(META, ITEMS)).getElementsByTagName("item")).toHaveLength(1);
  });
  it("an empty feed is still valid, and a broken date does not throw", () => {
    parseXml(atomFeed(META, []));
    parseXml(rssFeed(META, [{ ...ITEMS[0], published: "not a date" }]));
    expect(xmlEscape("a'b")).toBe("a&apos;b");
  });
});

type Call = [string, ...unknown[]];
/** A query builder that records what was asked and answers with the given rows. */
function fake(tables: Record<string, unknown[]>) {
  const calls: Call[] = [];
  const query = (name: string) => {
    const rows = tables[name] ?? [];
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "neq", "or", "order", "limit", "in"]) q[m] = (...a: unknown[]) => { calls.push([`${name}.${m}`, ...a]); return q; };
    q.maybeSingle = async () => ({ data: rows[0] ?? null, error: null });
    q.then = (ok: (v: unknown) => unknown) => ok({ data: rows, error: null });
    return q;
  };
  const sb = { from: (t: string) => query(t), rpc: (fn: string, args: unknown) => { calls.push([`rpc.${fn}`, args]); return query(fn); } };
  const ctx = (path: string, p: Record<string, string> = {}) => ({ sb, url: new URL(`http://localhost${path}`), params: p, actor: null, user: null, body: {} }) as unknown as Ctx;
  return { calls, ctx, of: (n: string) => calls.filter((c) => c[0] === n) };
}
const row = (n: number) => ({ ref: `NT-2026-${n}`, published_at: `2026-03-0${n}T00:00:00+00:00`, kind: "notice", title_bn: "শিরোনাম", title_en: null, summary_bn: "সার", summary_en: null, issuer_name_bn: "নমুনা", issuer_name_en: "Sample", state_label: "active" });

describe("public notice services", () => {
  it("lists with filters, a next cursor and a shared cache header, from the public view only", async () => {
    const f = fake({ public_notices: [row(3), row(2), row(1)] });
    const out = await listPublicNotices(f.ctx("/api/v1/notices?limit=2&kind=tender&body=sample-ministry&open=1&scope=national"));
    expect((out.data as unknown[]).length).toBe(2);
    expect(decodeCursor(out.page!.next_cursor!)).toEqual({ createdAt: row(2).published_at, ref: "NT-2026-2" });
    expect(out.headers!["Cache-Control"]).toContain("s-maxage=300");
    expect(f.of("public_notices.eq").map((c) => c.slice(1))).toEqual([["kind", "tender"], ["issuer_slug", "sample-ministry"], ["scope_level", "national"], ["state_label", "active"]]);
  });
  it("a constituency filter goes through the area function; a query is cleaned before it reaches the filter", async () => {
    const f = fake({ public_area_notices: [], public_notices: [] });
    await listPublicNotices(f.ctx("/api/v1/notices?constituency=demo-1&national=0"));
    expect(f.of("rpc.public_area_notices")[0][1]).toEqual({ p_constituency: "demo-1", p_include_national: false });
    await listPublicNotices(f.ctx(`/api/v1/notices?q=${encodeURIComponent('দরপত্র"),status.eq.draft')}`));
    const filter = String(f.of("public_notices.or")[0][1]);
    // quotes, commas and brackets are gone, so the rest stays inside the quoted pattern and cannot add a condition
    expect(filter.startsWith('title_bn.ilike."%দরপত্র status.eq.draft%",')).toBe(true);
  });
  it("refuses an unknown kind, a bad seat key and a bad cursor", async () => {
    const f = fake({});
    for (const p of ["kind=gossip", "constituency=../x", "cursor=nope", "limit=500"]) {
      await expect(listPublicNotices(f.ctx(`/api/v1/notices?${p}`)), p).rejects.toMatchObject({ code: "validation_failed" });
    }
  });
  it("detail: 404 for a bad reference or a notice the view does not show", async () => {
    const f = fake({});
    await expect(getPublicNotice(f.ctx("/x", { ref: "NT-2026-1" }))).rejects.toMatchObject({ code: "not_found" });
    await expect(getPublicNotice(f.ctx("/x", { ref: "'; drop" }))).rejects.toMatchObject({ code: "not_found" });
  });
  it("a file link redirects to the official address; a stored file to a 10-minute signed link; neither is cached", async () => {
    const id = "6f1c2d3e-4a5b-4c6d-8e7f-001122334455";
    const link = await openNoticeFile(fake({ public_notice_files: [{ id, kind: "link", url: "https://x.example.test/a.pdf" }] }).ctx("/x", { ref: "NT-2026-1", id }));
    expect(link).toMatchObject({ status: 302, headers: { location: "https://x.example.test/a.pdf", "cache-control": "private, no-store" } });
    const sign = vi.fn(async () => ({ data: { signedUrl: "https://storage.test/signed" }, error: null }));
    vi.mocked(serviceClient).mockReturnValue({
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { storage_path: "n/file.pdf" }, error: null }) }) }) }),
      storage: { from: () => ({ createSignedUrl: sign }) },
    } as never);
    const up = await openNoticeFile(fake({ public_notice_files: [{ id, kind: "upload", url: null }] }).ctx("/x", { ref: "NT-2026-1", id }));
    expect(up.headers!.location).toBe("https://storage.test/signed");
    expect(sign).toHaveBeenCalledWith("n/file.pdf", 600);
  });
  it("a file the public view does not show is 404 and the server key is never used", async () => {
    await expect(openNoticeFile(fake({}).ctx("/x", { ref: "NT-2026-1", id: "6f1c2d3e-4a5b-4c6d-8e7f-001122334455" }))).rejects.toMatchObject({ code: "not_found" });
    expect(serviceClient).not.toHaveBeenCalled();
  });
  it("the XML feed leaves withdrawn notices out, links to the notice page and caches for 900 seconds", async () => {
    const f = fake({ public_notices: [row(2), { ...row(1), state_label: "withdrawn" }] });
    const out = await noticeFeedXml(f.ctx("/api/v1/notices/feed?format=rss"));
    expect(out.raw!.contentType).toContain("application/rss+xml");
    expect(out.headers!["Cache-Control"]).toContain("max-age=900");
    const doc = parseXml(String(out.raw!.body));
    expect(doc.getElementsByTagName("item")).toHaveLength(1);
    expect(doc.getElementsByTagName("guid")[0].textContent).toContain("/notices/NT-2026-2");
  });
  it("body feed and board: 404 for an unknown body or area; kinds are checked", async () => {
    await expect(bodyFeed(fake({}).ctx("/x", { slug: "no-body" }))).rejects.toMatchObject({ code: "not_found" });
    await expect(areaBoard(fake({}).ctx("/x", { constituency: "demo-1" }))).rejects.toMatchObject({ code: "not_found" });
    await expect(areaBoard(fake({}).ctx("/x?kinds=gossip", { constituency: "demo-1" }))).rejects.toMatchObject({ code: "validation_failed" });
    const f = fake({ constituencies: [{ key: "demo-1" }], public_area_board: [row(1)] });
    await areaBoard(f.ctx("/x?kinds=tender,event&national=0&limit=5", { constituency: "demo-1" }));
    expect(f.of("rpc.public_area_board")[0][1]).toMatchObject({ p_kinds: ["tender", "event"], p_include_national: false, p_limit: 6, p_before: null });
  });
  it("the signed-in list is never cached for others", async () => {
    const out = await myNoticeFeed(fake({ me_notice_feed: [row(1)] }).ctx("/x"));
    expect(out.headers!["Cache-Control"]).toBe("private, no-store");
  });
});

describe("links and demo samples", () => {
  it("a search hit and a notification open the notice", () => {
    expect(hitHref({ kind: "notice", ref: "NT-2026-1" })).toBe("/notices/NT-2026-1");
    expect(noticeHref({ type: "gov_notice", ref: "NT-2026-1" })).toBe("/notices/NT-2026-1");
  });
  it("every demo notice is flagged in the data, comes from an invented ministry and links to a reserved domain", () => {
    for (const n of DEMO_GOV_NOTICES) {
      expect(n.is_demo).toBe(true);
      expect(n.issuer_name_en).toBe("Kolponagar Services Ministry");
      expect(n.title_en).not.toMatch(/^sample/i);
      expect(new URL(n.source_url).hostname).toBe("example.test");
    }
  });
});

describe("open datasets, followed bodies and the MCP tools", () => {
  it("dataset rows come from public views and mark samples; only area events are narrowed to a seat", async () => {
    const f = fake({ public_notices: [{ ref: "NT-2026-1" }], public_area_events: [] });
    expect(await noticeDatasetRows(f.ctx("/x").sb, "gov-notices", "demo-1")).toHaveLength(1);
    expect(f.of("public_notices.eq")).toHaveLength(0);
    expect(String(f.of("public_notices.select")[0][1])).toContain("is_sample:is_demo");
    await noticeDatasetRows(f.ctx("/x").sb, "area-events", "demo-1");
    expect(f.of("public_area_events.eq")[0].slice(1)).toEqual(["constituency_key", "demo-1"]);
    expect(isNoticeDataset("projects")).toBe(false);
    expect(isNoticeDataset("toString")).toBe(false);
  });
  it("a followed body is named through the public view", async () => {
    const f = fake({ public_gov_bodies: [{ id: "b1", slug: "sample-ministry", name_bn: "নমুনা মন্ত্রণালয়", name_en: "Sample Ministry" }] });
    expect((await followedBodies(f.ctx("/x").sb, ["b1", null, "b1"])).get("b1")?.slug).toBe("sample-ministry");
    expect(f.of("public_gov_bodies.in")[0].slice(1)).toEqual(["id", ["b1"]]);
    expect((await followedBodies(f.ctx("/x").sb, [null])).size).toBe(0);
  });
  const tool = (name: string) => noticeTools.find((t) => t.name === name)!;
  const flags = (on: boolean) => ({ rpc: async () => ({ data: [{ key: "gov_notices", enabled: on, data_status: "live" }, { key: "gov_directory", enabled: on, data_status: "live" }], error: null }) });
  it("the tools say they are off while the flag is off, and take only safe input", async () => {
    clearFlagCache();
    for (const t of noticeTools) {
      expect(await t.run(flags(false) as never, { constituency: "demo-1", limit: 5 } as never, { id: "anonymous" } as never)).toMatchObject({ available: false });
    }
    expect(tool("area_notice_board").schema.safeParse({ constituency: "../x" }).success).toBe(false);
    expect(tool("government_notices").schema.safeParse({ status: "draft" }).success).toBe(false);
    expect(tool("government_directory").schema.safeParse({ body: "a b" }).success).toBe(false);
  });
});
