import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { ResetDisplayButton, TextSizeChoice, ContrastSwitch } from "@/components/me/DeviceChoices";
import SettingsPanel from "@/components/me/SettingsPanel";
import { ToastProvider } from "@/components/ui/Toast";
import { CONTRAST_KEY, TEXT_SIZE_KEY } from "@/lib/a11y-prefs";
import { dict } from "@/lib/i18n";
import { THEME_KEY } from "@/lib/theme";

const t = dict.bn;
const read = (k: string) => JSON.parse(localStorage.getItem(k) ?? "null");
beforeEach(() => { localStorage.clear(); window.dispatchEvent(new Event("jk-local-change")); });

describe("settings page", () => {
  it("saves text size and contrast on this device, and one button puts text and theme back", async () => {
    const u = userEvent.setup();
    render(<ToastProvider><TextSizeChoice /><ContrastSwitch /><ResetDisplayButton /></ToastProvider>);
    expect(screen.getByRole("radio", { name: t.seSizeNormal })).toBeChecked();
    await u.click(screen.getByRole("radio", { name: t.seSizeXl }));
    await u.click(screen.getByRole("checkbox", { name: t.tuContrast }));
    expect(read(TEXT_SIZE_KEY)).toBe("xlarge");
    expect(read(CONTRAST_KEY)).toBe("high");
    await u.click(screen.getByRole("button", { name: t.seResetDisplay }));
    expect(read(TEXT_SIZE_KEY)).toBe("normal");
    expect(read(CONTRAST_KEY)).toBe("normal");
    expect(read(THEME_KEY)).toBe("system");
    await waitFor(() => expect(screen.getByRole("radio", { name: t.seSizeNormal })).toBeChecked());
  });

  it("a visitor sees the four groups, the notification switches and a way to sign in", () => {
    render(<ToastProvider><SettingsPanel email={null} role={null} /></ToastProvider>);
    for (const name of [t.seLangArea, t.seTextTheme, t.seNotifEasy, t.sePrivacy]) expect(screen.getByRole("heading", { name })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: t.stNotifStatus })).toBeChecked();
    expect(screen.getByRole("button", { name: t.stClear })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t.seExport })).toBeNull();
    expect(screen.getAllByRole("link", { name: t.signIn }).length).toBeGreaterThan(0);
  });
});
