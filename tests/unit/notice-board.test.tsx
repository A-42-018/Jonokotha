import { readdirSync, readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BoardFilters, BoardTabs } from "@/components/notices/BoardControls";
import FollowButtons from "@/components/notices/FollowButtons";
import NoticeList from "@/components/notices/NoticeList";
import { ClosingDate, CorrectionBanner, OfficialLink, WithdrawnBanner } from "@/components/notices/parts";
import I18nProvider from "@/components/ui/I18nProvider";
import { dict } from "@/lib/i18n";
import { LISTING_SORTS, NOTICE_KINDS, tenderId } from "@/lib/notice-rules";
import { boardFilter, boardHref, closingDays, LISTING_KINDS, parseBoardQuery, type NoticeRow } from "@/lib/notices-board";

/** NT-P1: the public notice board, with a fixed clock. Sample rows are invented and carry the sample mark. */
const bn = dict.bn, en = dict.en;
const NOW = new Date("2027-03-10T06:00:00Z"); // 10 March, noon in Dhaka
const row = (over: Partial<NoticeRow> = {}): NoticeRow => ({
  ref: "NT-2027-1", origin: "collector", kind: "job_circular", title_bn: "নমুনা চাকরির খবর", title_en: "Sample job notice", summary_bn: "এটি উদাহরণ।", summary_en: "An example.",
  summary_source: "human", memo_no: null, issued_on: "2027-03-01", closes_at: "2027-03-13T17:59:59Z", closing_note: null, expires_at: "2027-03-13T17:59:59Z",
  published_at: "2027-03-02T04:00:00Z", is_urgent: false, scope_level: "national", source_url: "https://example.test/n/1", issuer_slug: "sample-ministry",
  issuer_name_bn: "নমুনা মন্ত্রণালয়", issuer_name_en: "Sample Ministry", state_label: "active", corrected_by: null, withdraw_reason: null, has_files: false, is_demo: true, ...over,
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("closing dates (Dhaka calendar days)", () => {
  it("counts 0 on the closing day and goes negative the next day", () => {
    expect(closingDays("2027-03-13T17:59:59Z", NOW)).toBe(3);
    expect(closingDays("2027-03-10T17:59:59Z", NOW)).toBe(0);
    expect(closingDays("2027-03-09T17:59:59Z", NOW)).toBe(-1);
    // 20:00 UTC is already the next day in Dhaka.
    expect(closingDays("2027-03-10T17:59:59Z", new Date("2027-03-10T20:00:00Z"))).toBe(-1);
  });
  it("says it in words, in both languages", () => {
    const { rerender } = render(<ClosingDate closesAt="2027-03-13T17:59:59Z" note={null} now={NOW} t={bn} lang="bn" />);
    expect(screen.getByText(/আর ৩ দিন আছে/)).toBeInTheDocument();
    rerender(<ClosingDate closesAt="2027-03-10T17:59:59Z" note={null} now={NOW} t={en} lang="en" />);
    expect(screen.getByText(new RegExp(en.ntcLastDay))).toBeInTheDocument();
    rerender(<ClosingDate closesAt="2027-03-01T17:59:59Z" note={null} now={NOW} t={en} lang="en" />);
    expect(screen.getByText(new RegExp(en.ntcClosed))).toBeInTheDocument();
  });
});

describe("the address bar", () => {
  it("drops anything unknown and keeps a view in its links", () => {
    expect(parseBoardQuery({ tab: "x", kind: "bomb", body: "A B", cursor: "<>" })).toEqual({ tab: "all", open: false, kind: undefined, q: undefined, body: undefined, cursor: undefined });
    const q = parseBoardQuery({ tab: "listings", kind: "tender", q: "  road ", open: "1" });
    expect(boardHref(q)).toBe("/notices?tab=listings&kind=tender&q=road&open=1");
    expect(boardHref(q, { tab: "all", kind: undefined })).toBe("/notices?q=road&open=1");
  });
  it("turns each tab into the right filter", () => {
    const f = (tab: string, area: string | null = null) => boardFilter(parseBoardQuery({ tab }), area);
    expect(f("all")).toMatchObject({ period: "current", scope: undefined, constituency: undefined });
    expect(f("archive").period).toBe("archive");
    expect(f("national").scope).toBe("national");
    expect(f("listings").kinds).toEqual(LISTING_KINDS);
    expect(f("mine", "bd-017")).toMatchObject({ constituency: "bd-017", national: false });
  });
});

describe("cards and banners", () => {
  it.each([["bn", bn, "নমুনা চাকরির খবর"], ["en", en, "Sample job notice"]] as const)("shows title, issuer, origin and the sample mark (%s)", (lang, t, title) => {
    render(<NoticeList items={[row()]} now={NOW} t={t} lang={lang} label={t.ntcListAria} />);
    expect(screen.getByRole("link", { name: title })).toHaveAttribute("href", "/notices/NT-2027-1");
    expect(screen.getByText(t.ntcOriginCollector)).toBeInTheDocument();
    expect(screen.getByText(t.ntcSample)).toBeInTheDocument();
  });
  it("marks a withdrawn notice in words and gives its reason", () => {
    render(<><NoticeList items={[row({ state_label: "withdrawn", summary_bn: null, summary_en: null })]} now={NOW} t={en} lang="en" label="l" /><WithdrawnBanner reason="Wrong date" t={en} /></>);
    expect(screen.getAllByText(en.ntcWithdrawn).length).toBeGreaterThan(1);
    expect(screen.getByText("Wrong date")).toBeInTheDocument();
  });
  it("links a corrected notice to its replacement", () => {
    render(<CorrectionBanner n={{ corrected_by: "NT-2027-2", correction_of: null, correction_note: null }} t={bn} />);
    expect(screen.getByRole("link", { name: "NT-2027-2" })).toHaveAttribute("href", "/notices/NT-2027-2");
  });
  it("opens only a plain https official link, with its host", () => {
    const { container, rerender } = render(<OfficialLink url="https://example.test/n/1" t={en} />);
    expect(screen.getByRole("link")).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByText(/example\.test/)).toBeInTheDocument();
    for (const bad of ["javascript:alert(1)", "http://example.test/x", "https://good.test:x@other.test/", null]) {
      rerender(<OfficialLink url={bad} t={en} />);
      expect(container.querySelector("a")).toBeNull();
    }
  });
  it("tabs mark the current one; the filters are a plain GET form", () => {
    const q = parseBoardQuery({ tab: "listings" });
    render(<><BoardTabs q={q} t={bn} /><BoardFilters q={q} t={bn} lang="bn" /></>);
    expect(screen.getByRole("link", { name: bn.ntcTabListings })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("form", { name: bn.ntcFiltersAria })).toHaveAttribute("method", "get");
    expect(screen.getAllByRole("option")).toHaveLength(LISTING_KINDS.length + 1 + LISTING_SORTS.length);
  });
  it("asks a signed-out visitor to sign in before following", () => {
    render(<I18nProvider dicts={{ bn }}><FollowButtons signedIn={false} body="sample-ministry" kind="tender" next="/notices/NT-2027-1" /></I18nProvider>);
    expect(screen.getByRole("link", { name: bn.ntcFollowSignIn }).getAttribute("href")).toBe("/login?need=1&next=%2Fnotices%2FNT-2027-1");
  });
});

describe("public-service listings (F6)", () => {
  it("every listing card says it is free and not an advertisement; only a job card carries the fraud warning", () => {
    for (const kind of NOTICE_KINDS) {
      const { unmount } = render(<NoticeList items={[row({ kind })]} now={NOW} t={en} lang="en" label="list" />);
      expect(!!screen.queryByText(en.ntcFree)).toBe(LISTING_KINDS.includes(kind));
      expect(!!screen.queryByText(en.ntcJobWarn)).toBe(kind === "job_circular");
      unmount();
    }
  });
  it("is ordered by publication or closing date and by nothing else", () => {
    expect(LISTING_SORTS).toEqual(["newest", "closing"]);
    expect(parseBoardQuery({ tab: "listings", sort: "popular" }).sort).toBeUndefined();
    expect(parseBoardQuery({ tab: "all", sort: "closing", district: "d1" })).toMatchObject({ tab: "all" });
    expect(parseBoardQuery({ tab: "all", sort: "closing", district: "d1" }).sort).toBeUndefined();
    const q = parseBoardQuery({ tab: "listings", sort: "closing", district: "d1", kind: "gazette" });
    expect(boardHref(q)).toBe("/notices?tab=listings&kind=gazette&district=d1&sort=closing");
    // a kind that is not a listing is not used on the listings tab
    expect(boardFilter(q, null)).toMatchObject({ sort: "closing", district: "d1", kind: undefined, kinds: LISTING_KINDS });
    const sql = readdirSync("supabase/migrations").filter((f) => /^03/.test(f)).map((f) => readFileSync(`supabase/migrations/${f}`, "utf8")).join("\n");
    expect(sql).not.toMatch(/\b(sponsor\w*|paid_\w+|payment\w*|boost\w*|promoted\w*)\s+(text|integer|boolean|numeric|uuid|timestamptz)/i);
  });
  it("shows a tender ID only when the notice calls it one", () => {
    expect(tenderId("e-Tender ID: 1054321 for drains")).toBe("1054321");
    expect(tenderId(null, "টেন্ডার আইডি ১০৫৪৩২১")).toBe("1054321");
    expect(tenderId("Memo 1054321, tender for drains")).toBeNull();
  });
  it("offers the district filter only when there is a district to choose", () => {
    const q = parseBoardQuery({ tab: "listings" });
    const { rerender } = render(<BoardFilters q={q} t={en} lang="en" />);
    expect(screen.queryByRole("combobox", { name: en.ntcDistrict })).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: en.ntcSort })).toBeInTheDocument();
    rerender(<BoardFilters q={q} t={en} lang="en" districts={[{ code: "d1", name_bn: "নমুনা জেলা", name_en: "Sample District" }]} />);
    expect(screen.getByRole("option", { name: "Sample District" })).toBeInTheDocument();
  });
});
