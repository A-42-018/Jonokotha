import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ChallengeForm from "@/components/ChallengeForm";
import DecisionLog from "@/components/ideas/DecisionLog";
import QueryProvider from "@/components/QueryProvider";
import { OpenDataList } from "@/components/r2/OpenData";
import { ToastProvider } from "@/components/ui/Toast";
import { dict } from "@/lib/i18n";
import { json, stub } from "./helpers-r11";

afterEach(() => { vi.unstubAllGlobals(); });
const t = dict.bn;

describe("redesigned decision log", () => {
  it("says what the office did in words, with the record's number", async () => {
    stub({ "GET /decisions": () => json(200, { data: [{ kind: "idea", ref: "ID-9", title: "ফুটপাত", at: "2026-12-02T00:00:00Z", outcome: "declined", reason: "বাজেট নেই", href: null }] }) });
    render(<QueryProvider><DecisionLog constituency="dhaka-1" /></QueryProvider>);
    expect(await screen.findByText(t.dlIdea_declined)).toBeInTheDocument();
    expect(screen.getByText(/ID-9/)).toBeInTheDocument();
  });
});

describe("redesigned open data list", () => {
  it("offers a table file for each dataset without opening it first", async () => {
    stub({ "GET /open-data": () => json(200, { data: { datasets: [{ slug: "issues-monthly", title_en: "Issues by month", title_bn: "মাসওয়ারি রিপোর্ট", description_en: "Counts", columns: [], update_frequency: "monthly", privacy_note: "x" }], licence: null, attribution: "x", min_group_size: 5, formats: ["json", "csv"] } }) });
    render(<OpenDataList />);
    const link = await screen.findByRole("link", { name: `${t.r2OdDownloadCsv}: মাসওয়ারি রিপোর্ট` });
    expect(link.getAttribute("href")).toMatch(/\/open-data\/issues-monthly\?format=csv/);
  });
});

describe("redesigned challenge form", () => {
  it("puts the chosen kind of content into the prepared text", async () => {
    render(<ToastProvider><ChallengeForm supportEmail="" defaultRef="ID-2026-0002" /></ToastProvider>);
    await userEvent.click(screen.getByRole("radio", { name: t.chTypeIdea }));
    await userEvent.type(screen.getByLabelText(new RegExp(t.chWhy)), "x".repeat(30));
    await userEvent.click(screen.getByRole("button", { name: t.chPrepare }));
    expect(await screen.findByText(new RegExp(`${t.chBodyType}: ${t.chTypeIdea}`))).toBeInTheDocument();
  });
});
