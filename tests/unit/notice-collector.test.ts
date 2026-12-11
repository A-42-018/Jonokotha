// NT-C1: the collector's parsers, the candidate rules and the run. The pages below copy the SHAPE of real pages (a notice table, a feed, a list of PDF
// links); every title, number, date and address in them is invented.
import { beforeEach, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { politeFetchBinary, resetFetcherState, type FetchLike } from "../../src/lib/ingest/fetcher";
import { candidate, cleanTitle, extractClosingDate, extractMemoNo, guessKind, officialLink, parseOfficialDate } from "../../src/lib/ingest/notice-candidates";
import { parseNotices } from "../../src/lib/ingest/parsers";
import { runDueSources, runSource, type DueSource } from "../../src/lib/ingest/run";

const BASE = "https://sample.example.test/notices";

describe("dates, numbers and kinds", () => {
  it("reads Bangla and English dates, day first, and refuses dates that do not exist", () => {
    expect(parseOfficialDate("১২/০৩/২০২৬")).toBe("2026-03-12");
    expect(parseOfficialDate("12-03-2026")).toBe("2026-03-12");
    expect(parseOfficialDate("2026-03-12")).toBe("2026-03-12");
    expect(parseOfficialDate("১২ই মার্চ, ২০২৬")).toBe("2026-03-12");
    expect(parseOfficialDate("৫ জানুয়ারি ২০২৬".normalize("NFD"))).toBe("2026-01-05");
    expect(parseOfficialDate("March 7, 2026")).toBe("2026-03-07");
    expect(parseOfficialDate("7th September 2026")).toBe("2026-09-07");
    expect(parseOfficialDate("31/02/2026")).toBeNull();
    expect(parseOfficialDate("no date here 2026")).toBeNull();
  });
  it("takes a closing date only after words that say it is one", () => {
    expect(extractClosingDate("Applications. Last date: 20/04/2026")).toBe("2026-04-20");
    expect(extractClosingDate("আবেদনের শেষ তারিখ ২০ এপ্রিল ২০২৬")).toBe("2026-04-20");
    expect(extractClosingDate("Meeting on 20/04/2026")).toBeNull();
  });
  it("finds the long memo number and never mistakes a date for one", () => {
    expect(extractMemoNo("স্মারক নং- ১১.২২.০০০০.৩৩৩.৪৪.০০১.২৬-৭৮ তারিখ ১২.০৩.২০২৬")).toBe("11.22.0000.333.44.001.26-78");
    expect(extractMemoNo("Memo No: ABC/12/2026")).toBe("ABC/12/2026");
    expect(extractMemoNo("Published 12.03.2026")).toBeNull();
  });
  it("keeps the memo number in a title but removes a phone number and an e-mail address", () => {
    expect(cleanTitle("<b>Order</b> 11.22.0000.333.44.001.26 &amp; annex")).toBe("Order 11.22.0000.333.44.001.26 & annex");
    const t = cleanTitle("Call 01712345678 or write to a.person@example.test about the sample camp")!;
    expect(t).not.toMatch(/01712345678|@example/);
    expect(cleanTitle("<i></i>ab")).toBeNull();
    expect(cleanTitle("&lt;script&gt;x&lt;/script&gt; sample title")).not.toContain("<");
  });
  it("guesses a starting kind, or none", () => {
    expect(guessKind("নমুনা দরপত্র")).toBe("tender");
    expect(guessKind("Sample recruitment exam result")).toBe("result");
    expect(guessKind("নিয়োগ বিজ্ঞপ্তি")).toBe("job_circular");
    expect(guessKind("In order to meet")).toBeNull();
  });
  it("links: relative and same-host http become https; other schemes and user information are refused", () => {
    expect(officialLink("/a/b?x=1#top", BASE)).toBe("https://sample.example.test/a/b?x=1");
    expect(officialLink("http://sample.example.test/c.pdf", BASE)).toBe("https://sample.example.test/c.pdf");
    expect(officialLink("http://other.example.test/c.pdf", BASE)).toBeNull();
    expect(officialLink("javascript:alert(1)", BASE)).toBeNull();
    expect(officialLink("https://sample.example.test:x@evil.test/", BASE)).toBeNull();
    expect(officialLink("https://user@evil.test/", BASE)).toBeNull();
  });
  it("drops a closing date that is before the issue date", () => {
    expect(candidate({ url: BASE, title: "Sample tender, last date 01/01/2026", issued: "2026-02-01" })!.closes_at).toBeNull();
  });
});

const TABLE = `<html><body><table>
<thead><tr><th>ক্রমিক</th><th>শিরোনাম</th><th>প্রকাশের তারিখ</th><th>ডাউনলোড</th></tr></thead>
<tbody>
<tr><td>১</td><td><a href="/site/notices/aaa">নমুনা দরপত্র আহ্বান ১১.২২.০০০০.৩৩৩.৪৪.০০১.২৬</a></td><td>১২-০৩-২০২৬</td><td><a href="/files/aaa.pdf"><img src="p.png"></a></td></tr>
<tr><td>২</td><td>নমুনা সচেতনতা বার্তা, শুধু ফাইল আছে</td><td>10/03/2026</td><td><a href="/files/bbb.pdf">ডাউনলোড</a></td></tr>
<tr><td>৩</td><td><a href="/site/notices/aaa">নমুনা দরপত্র আহ্বান আবার</a></td><td>১২-০৩-২০২৬</td><td></td></tr>
</tbody></table></body></html>`;

const FEED = `<?xml version="1.0"?><rss version="2.0"><channel><title>Sample feed</title>
<item><title><![CDATA[Sample job circular & details]]></title><link>https://sample.example.test/n/1</link><pubDate>Thu, 12 Mar 2026 20:30:00 GMT</pubDate>
<description>Last date: 30 April 2026</description><enclosure url="https://sample.example.test/f/1.pdf" type="application/pdf"/></item>
<item><title>No link here</title></item></channel></rss>`;

const ATOM = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Sample gazette entry</title>
<link rel="alternate" href="/g/7"/><link rel="enclosure" href="/g/7.pdf"/><published>2026-02-03T04:00:00Z</published></entry></feed>`;

const PDFS = `<html><nav><a href="/menu.pdf">Menu PDF file</a></nav><ul>
<li><a href="/docs/one.pdf">Sample circular about the invented office hours</a> (০৩/০২/২০২৬)</li>
<li>Sample press release on an invented fair, 04/02/2026 <a href="/docs/two.pdf">Download</a></li>
<li><a href="/page">Not a file</a></li></ul></html>`;

describe("parsers", () => {
  it("the notice table: columns by content, header skipped, one entry per page, attachments kept", () => {
    const out = parseNotices("npf_notice_table", TABLE, { baseUrl: BASE });
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({
      url: "https://sample.example.test/site/notices/aaa", issued_on: "2026-03-12", kind: "tender", memo_no: "11.22.0000.333.44.001.26",
      attachments: [{ url: "https://sample.example.test/files/aaa.pdf", mime: "application/pdf" }],
    });
    expect(out[1]).toMatchObject({ url: "https://sample.example.test/files/bbb.pdf", issued_on: "2026-03-10", kind: "awareness" });
    expect(() => parseNotices("npf_notice_table", "<p>changed page</p>", { baseUrl: BASE })).toThrow();
  });
  it("RSS: the day in the country's time zone, enclosure, closing date; an item without a link is skipped", () => {
    const out = parseNotices("rss", FEED, { baseUrl: BASE, timeZone: "Asia/Dhaka" });
    expect(out).toEqual([expect.objectContaining({ title: "Sample job circular & details", issued_on: "2026-03-13", closes_at: "2026-04-30", kind: "job_circular" })]);
    expect(out[0].attachments[0].url).toBe("https://sample.example.test/f/1.pdf");
    expect(() => parseNotices("rss", "<html></html>", { baseUrl: BASE })).toThrow();
  });
  it("Atom: the alternate link and the enclosure", () => {
    const [e] = parseNotices("atom", ATOM, { baseUrl: BASE });
    expect(e).toMatchObject({ url: "https://sample.example.test/g/7", issued_on: "2026-02-03", kind: "gazette", attachments: [{ url: "https://sample.example.test/g/7.pdf" }] });
  });
  it("PDF link list: menus ignored, a generic link text takes the line around it", () => {
    const out = parseNotices("link_list_pdf", PDFS, { baseUrl: BASE });
    expect(out.map((c) => c.url)).toEqual(["https://sample.example.test/docs/one.pdf", "https://sample.example.test/docs/two.pdf"]);
    expect(out[0]).toMatchObject({ issued_on: "2026-02-03", kind: "circular" });
    expect(out[1].title).toContain("Sample press release");
    expect(out[1]).toMatchObject({ issued_on: "2026-02-04", kind: "press_release" });
  });
  it("JSON list and CKAN", () => {
    expect(parseNotices("json_list", JSON.stringify([{ id: 1, title: "Sample auction", url: "/a/1", date: "2026-01-02" }]), { baseUrl: BASE })[0])
      .toMatchObject({ url: "https://sample.example.test/a/1", kind: "auction", issued_on: "2026-01-02" });
    const ckan = { success: true, result: { results: [{ name: "sample-set", title: "Sample data set", metadata_created: "2026-01-05T00:00:00", resources: [{ url: "/r.pdf" }, { url: "/r.csv" }] }] } };
    expect(parseNotices("ckan", JSON.stringify(ckan), { baseUrl: BASE })[0]).toMatchObject({ url: "https://sample.example.test/dataset/sample-set", attachments: [{ url: "https://sample.example.test/r.pdf" }] });
    expect(() => parseNotices("ckan", "{}", { baseUrl: BASE })).toThrow();
    expect(() => parseNotices("nope", "", { baseUrl: BASE })).toThrow();
  });
});

// ---- fetching and running ------------------------------------------------------------------------------------------------------------------------------------

const res = (status: number, body = "", headers: Record<string, string> = {}) => ({
  status, headers: { get: (n: string) => headers[n.toLowerCase()] ?? null }, text: async () => body, arrayBuffer: async () => new TextEncoder().encode(body).buffer as ArrayBuffer,
});
function web(routes: Record<string, ReturnType<typeof res>>) {
  const calls: string[] = []; let t = 1_000_000;
  const fetch: FetchLike = async (url) => { const u = new URL(url); calls.push(u.pathname); const r = routes[u.pathname]; if (!r) throw new Error("unexpected " + url); return r; };
  return { calls, deps: { fetch, now: () => t, sleep: async (ms: number) => { t += ms; } }, advance: (ms: number) => { t += ms; } };
}

describe("politeFetchBinary", () => {
  beforeEach(() => resetFetcherState());
  const opts = { minIntervalMs: 1000, maxBytes: 100 };
  it("returns the bytes and checksum of a PDF; refuses a web page called .pdf, a large file and a disallowed path", async () => {
    const h = web({ "/robots.txt": res(200, "User-agent: *\nDisallow: /no"), "/a.pdf": res(200, "%PDF-1.7 sample"), "/b.pdf": res(200, "<html>"), "/c.pdf": res(200, "%PDF-" + "x".repeat(200)) });
    const a = await politeFetchBinary("https://f.example.test/a.pdf", opts, h.deps);
    expect(a.outcome).toBe("ok");
    expect(a.checksum).toMatch(/^[0-9a-f]{64}$/);
    expect((await politeFetchBinary("https://f.example.test/b.pdf", opts, h.deps)).outcome).toBe("not_pdf");
    expect((await politeFetchBinary("https://f.example.test/c.pdf", opts, h.deps)).outcome).toBe("too_large");
    expect((await politeFetchBinary("https://f.example.test/no/d.pdf", opts, h.deps)).outcome).toBe("blocked_robots");
    expect((await politeFetchBinary("http://f.example.test/a.pdf", opts, h.deps)).outcome).toBe("error");
  });
});

type Call = { fn: string; args: Record<string, unknown> };
function db(o: { known?: string[]; stage?: unknown; stageError?: { details?: string }; due?: DueSource[] } = {}) {
  const calls: Call[] = [];
  const sb = {
    rpc: async (fn: string, args: Record<string, unknown> = {}) => {
      calls.push({ fn, args });
      if (fn === "ingest_begin_run") return { data: "run-1", error: null };
      if (fn === "ingest_finish_run") return { data: { status: args.p_status }, error: null };
      if (fn === "notice_known_urls") return { data: o.known ?? [], error: null };
      if (fn === "notice_stage_collected") return o.stageError ? { data: null, error: o.stageError } : { data: o.stage ?? { created: 2, merged: 0, deferred: 0 }, error: null };
      if (fn === "ingest_due_sources") return { data: o.due ?? [], error: null };
      return { data: null, error: null };
    },
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { enabled: true, license_ok: true }, error: null }) }) }) }),
  };
  return { sb: sb as unknown as SupabaseClient, calls, of: (fn: string) => calls.filter((c) => c.fn === fn) };
}
const source = (extra: Partial<DueSource> = {}): DueSource => ({
  id: "s1", key: "sample", url: BASE, kind: "gov_notices", license: "invented", min_interval_ms: 1000, max_bytes: 100_000, is_demo: true, parser: "npf_notice_table", max_new_per_run: 20, ...extra,
});
const page = () => web({ "/robots.txt": res(404), "/notices": res(200, TABLE) });

describe("runSource for a collector source", () => {
  beforeEach(() => resetFetcherState());
  it("stages only links the database does not know, before the run is closed, with the closing day as an instant", async () => {
    const d = db({ known: ["https://sample.example.test/files/bbb.pdf"], stage: { created: 1, merged: 0, deferred: 0 } });
    const out = await runSource(d.sb, source(), page().deps);
    expect(out).toMatchObject({ status: "ok", staged: 1 });
    const items = d.of("notice_stage_collected")[0].args.p_items as { url: string }[];
    expect(items.map((i) => i.url)).toEqual(["https://sample.example.test/site/notices/aaa"]);
    expect(d.calls.map((c) => c.fn).indexOf("notice_stage_collected")).toBeLessThan(d.calls.map((c) => c.fn).indexOf("ingest_finish_run"));
    expect(d.of("ingest_stage_records")).toHaveLength(0);
  });
  it("a refused staging closes the run as an error and says when the collector is off", async () => {
    const d = db({ stageError: { details: "collector_off" } });
    expect(await runSource(d.sb, source(), page().deps)).toMatchObject({ status: "error", error: "collector_off" });
    expect(d.of("ingest_finish_run")[0].args.p_status).toBe("error");
  });
  it("a changed page is a parse error, and nothing is staged", async () => {
    const d = db();
    const h = web({ "/robots.txt": res(404), "/notices": res(200, "<p>new design</p>") });
    expect(await runSource(d.sb, source(), h.deps)).toMatchObject({ status: "error", error: "parse failed" });
    expect(d.of("notice_stage_collected")).toHaveLength(0);
  });
  it("robots.txt is obeyed: nothing is read or staged", async () => {
    const d = db();
    const h = web({ "/robots.txt": res(200, "User-agent: *\nDisallow: /") });
    expect((await runSource(d.sb, source(), h.deps)).status).toBe("blocked_robots");
    expect(h.calls).toEqual(["/robots.txt"]);
    expect(d.of("notice_stage_collected")).toHaveLength(0);
  });
  it("with fetch_detail, reads the new notice's own page and the checksum of its PDF, up to the cap", async () => {
    const d = db({ known: [] });
    const h = web({
      "/robots.txt": res(404), "/notices": res(200, TABLE), "/site/notices/aaa": res(200, '<a href="/files/extra.pdf">x</a>'),
      "/files/aaa.pdf": res(200, "%PDF-1.7 sample"), "/files/bbb.pdf": res(200, "%PDF-1.7 other"),
    });
    await runSource(d.sb, source({ fetch_detail: true, max_new_per_run: 1 }), h.deps);
    const items = d.of("notice_stage_collected")[0].args.p_items as { attachments: { url: string; sha256?: string }[] }[];
    expect(items).toHaveLength(2);
    expect(items[0].attachments.map((a) => new URL(a.url).pathname)).toEqual(["/files/aaa.pdf", "/files/extra.pdf"]);
    expect(items[0].attachments[0].sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(h.calls).not.toContain("/files/bbb.pdf");
  });
  it("gov_projects records are staged for review like other public data, not as notices", async () => {
    const d = db();
    await runSource(d.sb, source({ kind: "gov_projects" }), page().deps);
    expect(d.of("notice_stage_collected")).toHaveLength(0);
    expect((d.of("ingest_stage_records")[0].args.p_records as unknown[]).length).toBe(2);
  });
});

describe("runDueSources time budget", () => {
  beforeEach(() => resetFetcherState());
  it("starts no new source once the time is up; the rest are reported and stay due", async () => {
    const due = [source({ key: "one" }), source({ key: "two" })];
    const d = db({ due });
    let t = 0;
    const fetch: FetchLike = async (url) => { t += 30_000; return new URL(url).pathname === "/robots.txt" ? res(404) : res(200, TABLE); };
    const out = await runDueSources(d.sb, { fetch, now: () => t, sleep: async () => {} }, 40_000);
    expect(out.map((r) => [r.key, r.status])).toEqual([["one", "ok"], ["two", "skipped_budget"]]);
    expect(d.of("ingest_begin_run")).toHaveLength(1);
  });
});
