import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import BeforeAfter from "@/components/citizen/BeforeAfter";
import { dict } from "@/lib/i18n";

const labelsOf = (l: "bn" | "en") => { const t = dict[l]; return { before: t.baBefore, after: t.baAfter, group: t.baGroup, slider: t.baSlider, value: t.baValue }; };
const setup = (l: "bn" | "en" = "bn") => { render(<BeforeAfter lang={l} labels={labelsOf(l)} />); return screen.getByRole("slider"); };

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("BeforeAfter compare slider", () => {
  it("shows both labels and a labelled slider at 50 in Bangla", () => {
    const s = setup("bn");
    expect(screen.getByText("আগে")).toBeInTheDocument();
    expect(screen.getByText("পরে")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: dict.bn.baGroup })).toBeInTheDocument();
    expect(s).toHaveAccessibleName(dict.bn.baSlider);
    expect(s).toHaveAttribute("aria-valuemin", "0");
    expect(s).toHaveAttribute("aria-valuemax", "100");
    expect(s).toHaveAttribute("aria-valuenow", "50");
    expect(s).toHaveAttribute("aria-valuetext", "৫০% আগে, ৫০% পরে");
  });
  it("works in English", () => {
    const s = setup("en");
    expect(screen.getByText("Before")).toBeInTheDocument();
    expect(screen.getByText("After")).toBeInTheDocument();
    expect(s).toHaveAttribute("aria-valuetext", "50% before, 50% after");
  });
  it("keeps the pictures decorative", () => {
    const { container } = render(<BeforeAfter lang="en" labels={labelsOf("en")} />);
    for (const img of container.querySelectorAll("img")) expect(img).toHaveAttribute("alt", "");
  });
  it("arrow, page, Home and End keys move the value and clamp at 0 and 100", () => {
    const s = setup("en");
    fireEvent.keyDown(s, { key: "ArrowRight" });
    expect(s).toHaveAttribute("aria-valuenow", "55");
    fireEvent.keyDown(s, { key: "ArrowLeft" });
    fireEvent.keyDown(s, { key: "ArrowLeft" });
    expect(s).toHaveAttribute("aria-valuenow", "45");
    fireEvent.keyDown(s, { key: "PageUp" });
    expect(s).toHaveAttribute("aria-valuenow", "55");
    fireEvent.keyDown(s, { key: "PageDown" });
    expect(s).toHaveAttribute("aria-valuenow", "45");
    fireEvent.keyDown(s, { key: "End" });
    expect(s).toHaveAttribute("aria-valuenow", "100");
    fireEvent.keyDown(s, { key: "ArrowRight" });
    expect(s).toHaveAttribute("aria-valuenow", "100");
    fireEvent.keyDown(s, { key: "Home" });
    expect(s).toHaveAttribute("aria-valuenow", "0");
    fireEvent.keyDown(s, { key: "PageDown" });
    expect(s).toHaveAttribute("aria-valuenow", "0");
  });
  it("pointer down and move on the frame update the value", () => {
    const s = setup("en");
    const frame = screen.getByRole("group");
    frame.getBoundingClientRect = () => ({ left: 100, width: 200, top: 0, right: 300, bottom: 0, height: 0, x: 100, y: 0, toJSON: () => ({}) });
    fireEvent.pointerDown(frame, { clientX: 130, pointerId: 1, pointerType: "touch" });
    expect(s).toHaveAttribute("aria-valuenow", "15");
    fireEvent.pointerMove(frame, { clientX: 250, pointerId: 1 });
    expect(s).toHaveAttribute("aria-valuenow", "75");
    fireEvent.pointerMove(frame, { clientX: 999, pointerId: 1 });
    expect(s).toHaveAttribute("aria-valuenow", "100");
    fireEvent.pointerUp(frame, { pointerId: 1 });
    fireEvent.pointerMove(frame, { clientX: 100, pointerId: 1 });
    expect(s).toHaveAttribute("aria-valuenow", "100");
  });

  const runNudge = (reduced: boolean) => {
    let cb: IntersectionObserverCallback = () => {};
    vi.stubGlobal("IntersectionObserver", class { constructor(c: IntersectionObserverCallback) { cb = c; } observe() {} disconnect() {} });
    vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
    let frameCb: FrameRequestCallback | null = null;
    vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => { frameCb = f; return 1; });
    vi.stubGlobal("cancelAnimationFrame", () => {});
    vi.spyOn(performance, "now").mockReturnValue(0);
    const s = setup("en");
    act(() => cb([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
    act(() => { frameCb?.(450); }); // a quarter of the way: 50 - 10 * sin(pi/2) = 40
    return s;
  };
  it("nudges once when first seen", () => {
    expect(runNudge(false)).toHaveAttribute("aria-valuenow", "40");
  });
  it("skips the nudge with reduced motion", () => {
    expect(runNudge(true)).toHaveAttribute("aria-valuenow", "50");
  });
});
