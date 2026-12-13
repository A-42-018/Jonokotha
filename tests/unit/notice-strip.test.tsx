import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import NoticeStripView, { type StripItem } from "@/components/notices/NoticeStripView";
import { dict } from "@/lib/i18n";

const t = dict.en;
const labels = { region: t.fpNsRegion, prev: t.fpNsPrev, next: t.fpNsNext, pause: t.fpNsPause, play: t.fpNsPlay, count: t.fpNsCount, all: t.fpNsAll, urgent: t.ntcUrgent, sample: t.ntcSample };
const items: StripItem[] = [
  { ref: "NT-1", title: "First notice", lang: "en", kind: "Notice", urgent: true, sample: false },
  { ref: "NT-2", title: "Second notice", lang: "en", kind: "Circular", urgent: false, sample: true },
  { ref: "NT-3", title: "Third notice", lang: "en", kind: "Order", urgent: false, sample: false },
];

function motion(reduce: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: reduce && q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false }));
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("NoticeStripView", () => {
  it("shows one notice with a link, and urgent / sample labels in words", () => {
    motion(true);
    render(<NoticeStripView lang="en" items={items} labels={labels} />);
    expect(screen.getByRole("region", { name: t.fpNsRegion })).toHaveClass("max-md:hidden"); // no strip on phones
    expect(screen.getByRole("link", { name: "First notice" })).toHaveAttribute("href", "/notices/NT-1");
    expect(screen.getByText(t.ntcUrgent)).toBeInTheDocument();
    expect(screen.queryByText("Second notice")).toBeNull();
  });
  it("moves with previous and next, wrapping round", () => {
    motion(true);
    render(<NoticeStripView lang="en" items={items} labels={labels} />);
    fireEvent.click(screen.getByRole("button", { name: t.fpNsNext }));
    expect(screen.getByText("Second notice")).toBeInTheDocument();
    expect(screen.queryByText(t.ntcSample)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: t.fpNsPrev }));
    fireEvent.click(screen.getByRole("button", { name: t.fpNsPrev }));
    expect(screen.getByText("Third notice")).toBeInTheDocument();
  });
  it("does not move by itself for a person who asks for less motion", () => {
    motion(true);
    render(<NoticeStripView lang="en" items={items} labels={labels} />);
    act(() => { vi.advanceTimersByTime(30000); });
    expect(screen.getByText("First notice")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.fpNsPlay })).toHaveAttribute("aria-pressed", "true");
  });
  it("rotates on its own otherwise, and the pause button stops it", () => {
    motion(false);
    render(<NoticeStripView lang="en" items={items} labels={labels} />);
    act(() => { vi.advanceTimersByTime(7100); });
    expect(screen.getByText("Second notice")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: t.fpNsPause }));
    act(() => { vi.advanceTimersByTime(30000); });
    expect(screen.getByText("Second notice")).toBeInTheDocument();
  });
  it("with a single notice has no previous, next or pause", () => {
    motion(false);
    render(<NoticeStripView lang="en" items={items.slice(0, 1)} labels={labels} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("link", { name: t.fpNsAll })).toHaveAttribute("href", "/notices");
  });
  it("has Bangla labels for every control", () => {
    for (const k of ["fpNsRegion", "fpNsPrev", "fpNsNext", "fpNsPause", "fpNsPlay", "fpNsCount", "fpNsAll"] as const) expect(dict.bn[k]).toMatch(/[ঀ-৿]/);
  });
});
