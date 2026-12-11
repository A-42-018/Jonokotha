import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Trends from "@/components/transparency/Trends";
import { dict } from "@/lib/i18n";
import { hideSmall, loadTrend, months } from "@/lib/trends";

vi.mock("@/components/transparency/TrendChartLazy", () => ({ default: () => <div data-testid="chart" /> }));

describe("months", () => {
  it("gives the last six months, oldest first, cut at midnight in Bangladesh", () => {
    const m = months(new Date("2027-01-31T19:00:00Z")); // already 1 February in Dhaka
    expect(m.map((x) => x.month)).toEqual(["2026-09", "2026-10", "2026-11", "2026-12", "2027-01", "2027-02"]);
    expect(m[5]).toEqual({ month: "2027-02", from: "2027-01-31T18:00:00.000Z", to: "2027-02-28T18:00:00.000Z" });
    expect(m[4].to).toBe(m[5].from);
  });
});

describe("hiding small counts", () => {
  it("hides under five, and anything that would reveal it by subtraction", () => {
    expect(hideSmall(4, 4)).toEqual({ reported: null, solved: null });
    expect(hideSmall(20, 3)).toEqual({ reported: 20, solved: null });
    expect(hideSmall(20, 18)).toEqual({ reported: 20, solved: null }); // 2 unsolved would show
    expect(hideSmall(20, 12)).toEqual({ reported: 20, solved: 12 });
    expect(hideSmall(8, 8)).toEqual({ reported: 8, solved: 8 });
  });
});

describe("loading", () => {
  function db(count: number, error: unknown = null) {
    const eq = vi.fn();
    const q: Record<string, unknown> = {};
    for (const k of ["select", "gte", "lt", "in"]) q[k] = () => q;
    q.eq = (...a: unknown[]) => { eq(...a); return q; };
    q.then = (done: (v: unknown) => void) => done({ count, error });
    return { sb: { from: () => q } as never, eq };
  }
  it("leaves sample reports out of a real area and counts them in the sample area", async () => {
    const real = db(10);
    expect(await loadTrend(real.sb, "bd-001", false)).toMatchObject({ ok: true, data: { sample: false } });
    expect(real.eq).toHaveBeenCalledWith("is_demo", false);
    const sample = db(10);
    await loadTrend(sample.sb, "demo-1", true);
    expect(sample.eq).not.toHaveBeenCalledWith("is_demo", false);
  });
  it("reports a failed count as a failure, never as zero", async () => {
    expect(await loadTrend(db(0, { message: "x" }).sb, "bd-001", false)).toEqual({ ok: false });
  });
});

describe("the section", () => {
  const t = dict.en;
  it("shows the numbers in a table, and never calls a hidden solved count small", () => {
    render(<Trends lang="en" trend={{ ok: true, data: { sample: true, rows: [{ month: "2026-11", reported: 12, solved: null }, { month: "2026-12", reported: null, solved: null }] } }} />);
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(rows[1].textContent).toContain("12");
    expect(rows[1].textContent).toContain(t.trnNotShown);
    expect(rows[1].textContent).not.toContain(t.trnFew);
    expect(rows[2].textContent).toContain(t.trnFew);
    expect(screen.getByTestId("chart")).toBeTruthy();
  });
  it("draws nothing when every month is too small", () => {
    render(<Trends lang="en" trend={{ ok: true, data: { sample: false, rows: [{ month: "2026-12", reported: null, solved: null }] } }} />);
    expect(screen.getByText(t.trnEmpty)).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });
  it("says so when loading failed", () => {
    render(<Trends lang="en" trend={{ ok: false }} />);
    expect(screen.getByRole("alert").textContent).toBe(t.trnFail);
  });
});
