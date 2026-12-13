import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BodyCard, HolderCard, SourceLine } from "@/components/gov/parts";
import StatsPanel from "@/components/gov/StatsPanel";
import { demoDivisions, DEMO_HOLDERS, demoStats } from "@/lib/demo/gov";
import { queryStats } from "@/lib/gov";
import { parseBodyTab, type GovStats, type HolderRow } from "@/lib/gov-board";
import { dict } from "@/lib/i18n";

const bn = dict.bn, en = dict.en;

describe("ministry figures (NT-M1)", () => {
  it.each([["bn", bn], ["en", en]] as const)("writes a hidden cell in words, never as zero, and says how many are hidden (%s)", (lang, t) => {
    render(<StatsPanel stats={demoStats("sample-ministry") as GovStats} divisions={demoDivisions()} t={t} lang={lang} />);
    // Two hidden report cells and one hidden referral stage.
    expect(screen.getAllByRole("cell", { name: t.gvpFew })).toHaveLength(3);
    expect(screen.getByText(new RegExp(lang === "bn" ? "লুকানো ঘর: ৪" : "Hidden cells: 4"))).toBeInTheDocument();
    expect(screen.getByRole("table", { name: t.gvpReportsHead })).toBeInTheDocument();
    expect(screen.getByText(t.gvpMedianNone)).toBeInTheDocument();
  });
  it("says so when a local office has no report figures", () => {
    const stats = { ...(demoStats("x") as GovStats), reports: null, notices: [], projects: { by_status: [], delayed_milestones: 0 } };
    render(<StatsPanel stats={stats} divisions={null} t={en} lang="en" />);
    for (const text of [en.gvpNoReports, en.gvpNoticesNone, en.gvpProjectsNone]) expect(screen.getByText(text)).toBeInTheDocument();
  });
  it("asks the database for one body only", async () => {
    const rpc = vi.fn(async () => ({ data: null, error: null }));
    await queryStats({ rpc } as never, "sample-ministry", 6);
    expect(rpc.mock.calls).toEqual([
      ["public_gov_body_stats", { p_slug: "sample-ministry", p_months: 6 }],
      ["public_gov_body_division_stats", { p_slug: "sample-ministry", p_months: 6 }],
    ]);
  });
});

describe("offices and people", () => {
  it("shows a person's title, term and source, without a sample mark", () => {
    render(<ul><HolderCard h={DEMO_HOLDERS[0] as unknown as HolderRow} t={en} lang="en" /></ul>);
    expect(screen.getByRole("link", { name: "Kolponagar office holder" })).toHaveAttribute("href", `/gov/people/${DEMO_HOLDERS[0].id}`);
    expect(screen.getByText(en.gvaTitle_minister)).toBeInTheDocument();
    expect(screen.queryByText(en.gvpSample)).toBeNull();
    expect(screen.getByRole("link", { name: /example\.test/ })).toHaveAttribute("rel", "noopener noreferrer");
  });
  it("links a body and drops a source that is not a plain https link", () => {
    const { container, rerender } = render(<ul><BodyCard b={{ slug: "sample-ministry", kind: "ministry", name_bn: "নমুনা মন্ত্রণালয়", name_en: "Sample Ministry" }} t={bn} lang="bn" /></ul>);
    expect(screen.getByRole("link", { name: "নমুনা মন্ত্রণালয়" })).toHaveAttribute("href", "/gov/sample-ministry");
    rerender(<SourceLine url="javascript:alert(1)" checked={null} t={bn} lang="bn" />);
    expect(container.querySelector("a")).toBeNull();
  });
  it("reads an unknown tab as the notices tab", () => {
    expect(parseBodyTab("x")).toBe("feed");
    expect(parseBodyTab("people")).toBe("people");
    expect(parseBodyTab(undefined)).toBe("feed");
  });
});
