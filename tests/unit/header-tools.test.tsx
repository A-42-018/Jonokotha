import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import HeaderTools from "@/components/ui/HeaderTools";
import I18nProvider from "@/components/ui/I18nProvider";
import { OPEN_VOICE } from "@/components/ui/toolEvents";
import { dict } from "@/lib/i18n";

vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

const t = dict.bn;
const open = async (voice: boolean) => {
  render(<I18nProvider lang="bn" dicts={{ bn: t }}><HeaderTools voice={voice} demo={{ gallery: "Demo list", exit: "Exit demo" }} /></I18nProvider>);
  fireEvent.click(screen.getByRole("button", { name: t.qsTools }));
  await act(async () => { await import("@/components/ui/HeaderToolsPanel"); await vi.dynamicImportSettled(); });
};

describe("HeaderTools", () => {
  it("holds text size, settings and the demo controls, and asks for voice navigation", async () => {
    const heard = vi.fn();
    window.addEventListener(OPEN_VOICE, heard);
    await open(true);
    expect(screen.getByRole("dialog", { name: t.qsTools })).toBeVisible();
    expect(screen.getByRole("button", { name: t.tuLarger })).toBeVisible();
    expect(screen.getByRole("link", { name: "Demo list" })).toHaveAttribute("href", "/demo");
    expect(screen.getByRole("button", { name: "Exit demo" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`${t.vnLaunch}|${t.vnLaunchType}`) }));
    expect(heard).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).toBeNull();
    window.removeEventListener(OPEN_VOICE, heard);
  });

  it("shows no entry for a switched-off tool", async () => {
    await open(false);
    expect(screen.queryByRole("button", { name: new RegExp(`${t.vnLaunch}|${t.vnLaunchType}`) })).toBeNull();
    expect(screen.queryByRole("button", { name: t.ddLaunch })).toBeNull();
  });
});
