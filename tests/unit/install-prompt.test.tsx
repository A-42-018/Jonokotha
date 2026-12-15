import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dict } from "@/lib/i18n";

const t = dict.bn;
const offer = () => {
  const e = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt: vi.fn(async () => {}), userChoice: Promise.resolve({ outcome: "dismissed" as const }) });
  act(() => { window.dispatchEvent(e); });
};

describe("install banner", () => {
  beforeEach(() => {
    vi.resetModules();   // the "closed this visit" flag lives in the module: a fresh copy per test
    localStorage.clear();
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as unknown as typeof window.matchMedia;
  });

  it("shows after the person uses the page, and Not now keeps it away when the browser offers again", async () => {
    const { default: InstallPrompt } = await import("@/components/InstallPrompt");
    const { default: I18nProvider } = await import("@/components/ui/I18nProvider");
    render(<I18nProvider lang="bn" dicts={{ bn: t }}><InstallPrompt /></I18nProvider>);
    offer();
    act(() => { fireEvent.pointerDown(window); });
    expect(screen.getByText(t.installTitle)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: t.installDismiss }));
    expect(screen.queryByText(t.installTitle)).toBeNull();
    expect(localStorage.getItem("jk-install-dismissed")).toBe("1");

    offer();   // the browser fires beforeinstallprompt again later in the same visit
    act(() => { fireEvent.pointerDown(window); });
    expect(screen.queryByText(t.installTitle)).toBeNull();
  });

  it("stays away for the visit even when storage is blocked", async () => {
    const { default: InstallPrompt } = await import("@/components/InstallPrompt");
    const { default: I18nProvider } = await import("@/components/ui/I18nProvider");
    const set = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    const view = render(<I18nProvider lang="bn" dicts={{ bn: t }}><InstallPrompt /></I18nProvider>);
    offer();
    act(() => { fireEvent.pointerDown(window); });
    fireEvent.click(screen.getByRole("button", { name: t.installDismiss }));
    view.unmount();
    render(<I18nProvider lang="bn" dicts={{ bn: t }}><InstallPrompt /></I18nProvider>);   // mounted again, as after a page change
    offer();
    act(() => { fireEvent.pointerDown(window); });
    expect(screen.queryByText(t.installTitle)).toBeNull();
    set.mockRestore();
  });

  it("is not shown again on a later visit after Not now", async () => {
    localStorage.setItem("jk-install-dismissed", "1");
    const { default: InstallPrompt } = await import("@/components/InstallPrompt");
    const { default: I18nProvider } = await import("@/components/ui/I18nProvider");
    render(<I18nProvider lang="bn" dicts={{ bn: t }}><InstallPrompt /></I18nProvider>);
    offer();
    act(() => { fireEvent.pointerDown(window); });
    expect(screen.queryByText(t.installTitle)).toBeNull();
  });
});
