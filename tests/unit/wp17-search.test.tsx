import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import SearchAllResults from "@/components/explore/SearchAllResults";
import { fetchSearch, hitHref } from "@/lib/search-api";
import { matchesQuery, skeleton } from "@/lib/translit";
import { p2 } from "@/lib/strings/index";
const bnStrings = p2.bn, enStrings = p2.en;
import { json, stub } from "./helpers-r11";

afterEach(() => { vi.unstubAllGlobals(); });

const wrap = (ui: React.ReactElement) => <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>;

describe("Banglish matching used by the search (client side mirror of the server key)", () => {
  const cases: [string, string][] = [
    ["rasta bhanga", "রাস্তা ভাঙা"], ["Rasta bhango", "রাস্তা ভাঙা বাজারের মোড়ে"], ["drain bondho", "ড্রেন বন্ধ"],
    ["bazar", "বাজার"], ["pani nai", "পানি নেই"], ["hospital", "হাসপাতাল"],
  ];
  it.each(cases)("%s finds %s", (q, text) => { expect(matchesQuery(text, q)).toBe(true); });
  it("a Banglish query finds Bangla text and a different word is not matched", () => {
    expect(matchesQuery("rasta bhanga", "রাস্তা ভাঙা")).toBe(false);
    expect(matchesQuery("রাস্তা ভাঙা", "rasta bhanga")).toBe(true);
    expect(matchesQuery("রাস্তা ভাঙা", "বিদ্যুৎ নাই")).toBe(false);
    expect(skeleton("rasta bhanga")).toBe(skeleton("রাস্তা ভাঙা"));
  });
  it("known gaps of the consonant-skeleton method (measured here, not hidden): a spelling that uses c for the k sound, and y inside a joined letter", () => {
    expect(matchesQuery("স্কুল", "school")).toBe(false);
    expect(matchesQuery("বিদ্যুৎ নাই", "bidyut nai")).toBe(false);
  });
  it("one stray letter does not match everything", () => { expect(matchesQuery("রাস্তা ভাঙা", "a")).toBe(false); });
});

describe("migration 0116 (text check; the database suites need Docker)", () => {
  const sql = readFileSync("supabase/migrations/0116_search_index_all_public.sql", "utf8");
  it("re-indexes on update and covers every public record kind with its public condition", () => {
    expect(sql).toMatch(/before insert or update of title, description, area on issues/);
    for (const k of ["'issue'", "'idea'", "'question'", "'announcement'", "'project'"]) expect(sql).toContain(k);
    expect(sql).toContain("i.public_visibility");
    expect(sql).toContain("qu.visibility = 'public'");
    expect(sql).toContain("a.status = 'published'");
  });
  it("returns only reference, title, area key and date, and stays callable by the public only through the function", () => {
    expect(sql).toMatch(/returns table \(kind text, ref text, title text, constituency_key text, created_at timestamptz\)/);
    expect(sql).toMatch(/grant execute on function search_public\(text, text, integer\) to anon, authenticated/);
    expect(sql).not.toMatch(/grant select on (questions|announcements|projects)/);
  });
});

describe("search client and results", () => {
  it("builds the request with the area and opens each kind at its own page", async () => {
    const calls = stub({ "GET /search": () => json(200, { data: [{ kind: "issue", ref: "JK-1", title: "রাস্তা ভাঙা", constituency_key: "demo-1", created_at: "2026-11-01T00:00:00Z" }] }) });
    expect(await fetchSearch(" rasta bhanga ", "demo-1")).toHaveLength(1);
    expect(calls[0].url).toContain("q=rasta+bhanga");
    expect(calls[0].url).toContain("constituency=demo-1");
    expect(hitHref({ kind: "issue", ref: "JK-1" })).toBe("/issue/JK-1");
    expect(hitHref({ kind: "idea", ref: "ID-1" })).toBe("/ideas/ID-1");
    expect(hitHref({ kind: "project", ref: "PR-1" })).toBe("/projects/PR-1");
    expect(hitHref({ kind: "question", ref: "Q-1" })).toBe("/ask");
  });
  it("shows server hits the list does not have, with a kind label, and skips issues already listed", async () => {
    stub({ "GET /search": () => json(200, { data: [
      { kind: "issue", ref: "JK-1", title: "আগেই দেখানো", constituency_key: "demo-1", created_at: "2026-11-01T00:00:00Z" },
      { kind: "issue", ref: "JK-2", title: "রাস্তা ভাঙা বাজারে", constituency_key: "demo-1", created_at: "2026-11-02T00:00:00Z" },
      { kind: "project", ref: "PR-1", title: "রাস্তা মেরামত প্রকল্প", constituency_key: "demo-1", created_at: "2026-11-03T00:00:00Z" },
    ] }) });
    render(wrap(<SearchAllResults q="rasta bhanga" constituency="demo-1" skip={new Set(["JK-1"])} />));
    expect(await screen.findByRole("link", { name: "রাস্তা ভাঙা বাজারে" }, { timeout: 3000 })).toHaveAttribute("href", "/issue/JK-2");
    expect(screen.queryByText("আগেই দেখানো")).toBeNull();
    expect(screen.getByRole("link", { name: "রাস্তা মেরামত প্রকল্প" })).toHaveAttribute("href", "/projects/PR-1");
  });
  it("says so when the search fails, and renders nothing for a one-letter query", async () => {
    stub({ "GET /search": () => json(500, { code: "internal" }) });
    const a = render(wrap(<SearchAllResults q="rasta" constituency="demo-1" skip={new Set()} />));
    expect(await screen.findByRole("alert", undefined, { timeout: 3000 })).toBeInTheDocument();
    a.unmount();
    const b = render(wrap(<SearchAllResults q="r" constituency="demo-1" skip={new Set()} />));
    expect(b.container).toBeEmptyDOMElement();
  });
  it("has Bangla and English for every new string", () => {
    for (const k of ["ssTitle", "ssLead", "ssLoading", "ssError", "ssNone", "ssKindIssue", "ssKindIdea", "ssKindQuestion", "ssKindAnnouncement", "ssKindProject"]) {
      expect((bnStrings as Record<string, string>)[k], k).toBeTruthy();
      expect((enStrings as Record<string, string>)[k], k).toBeTruthy();
    }
  });
});
