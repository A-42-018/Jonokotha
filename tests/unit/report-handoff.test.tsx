import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ReportForm from "@/components/ReportForm";
import I18nProvider from "@/components/ui/I18nProvider";
import { ToastProvider } from "@/components/ui/Toast";
import { dict } from "@/lib/i18n";

vi.mock("next/navigation", () => ({ usePathname: () => "/report", useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
afterEach(() => localStorage.clear());

const t = dict.en;
const setup = (areaChosen: boolean) => render(
  <I18nProvider lang="en" dicts={{ en: t }}><ToastProvider><ReportForm lang="en" constituencyId="demo-1" areaChosen={areaChosen} areaName="Sample Constituency" /></ToastProvider></I18nProvider>,
);
const next = (step: string) => screen.getByRole("button", { name: new RegExp(t.rpContinue.replace("{step}", step)) });
const words = "The drain in our lane has been blocked for a week.";

async function toPlace(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByRole("textbox", { name: t.rpQuickTitle }), words);
  await user.click(screen.getByRole("radio", { name: new RegExp(t.cats.drainage) }));
  await user.click(next(t.wizSteps.describe));
  expect(await screen.findByRole("textbox", { name: new RegExp(t.fDescription) })).toHaveValue(words);
  await user.type(screen.getByRole("textbox", { name: new RegExp(t.fTitle) }), "Blocked drain");
  await user.click(next(t.wizSteps.location));
}

describe("report form, from the first box to the place step", () => {
  it("carries the typed words over and asks for an area when none is chosen", async () => {
    const user = userEvent.setup();
    setup(false);
    await toPlace(user);
    expect(await screen.findByText(t.rpAreaAsk)).toBeInTheDocument();
    const heard = vi.fn();
    window.addEventListener("jk:choose-area", heard);
    await user.click(screen.getByRole("button", { name: t.rpAreaPick }));
    expect(heard).toHaveBeenCalledOnce();
    window.removeEventListener("jk:choose-area", heard);
  });
  it("says which office it goes to once an area is chosen", async () => {
    const user = userEvent.setup();
    setup(true);
    await toPlace(user);
    expect(await screen.findByText(new RegExp(t.rpOfficeOf.replace("{area}", "Sample Constituency")))).toBeInTheDocument();
  });
});
