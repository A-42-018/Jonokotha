import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dict } from "@/lib/i18n";
import { FUNDING, safeHttps, type Funding } from "@/lib/funding";

let lang: "bn" | "en" = "en";
vi.mock("@/lib/i18n", async (orig) => ({ ...(await orig<typeof import("@/lib/i18n")>()), getLang: async () => lang }));

async function renderWith(data: Funding) {
  vi.resetModules();
  vi.doMock("@/lib/funding", async (orig) => ({ ...(await orig<typeof import("@/lib/funding")>()), FUNDING: data }));
  const { default: Funding } = await import("@/app/funding/page");
  render(await Funding());
}

const empty: Funding = { org: null, sources: [], accountsUrl: null, updated: null };

const filled: Funding = {
  org: { name: { bn: "জনকথা ফাউন্ডেশন", en: "Jonokotha Foundation" }, registration: { bn: "রেজিস্ট্রেশন ১", en: "Reg 1" }, address: { bn: "ঢাকা", en: "Dhaka" } },
  sources: [
    { name: { bn: "অনুদানদাতা", en: "Example Grant Fund" }, type: "grant", amount: "BDT 10,00,000", period: { bn: "২০২৭", en: "2027" }, conditions: { bn: "নেই", en: "None" }, url: "https://example.org/grant" },
    { name: { bn: "খারাপ লিংক", en: "Bad Link Source" }, type: "contract", amount: "BDT 1", period: { bn: "২০২৭", en: "2027" }, conditions: { bn: "নেই", en: "None" }, url: "javascript:alert(1)" },
  ],
  accountsUrl: "https://example.org/accounts.pdf",
  updated: "2027-01-15",
};

beforeEach(() => { lang = "en"; });

describe("Who funds us page", () => {
  it("ships only what the team has said: self-funded, with no amount, organisation or accounts made up", () => {
    expect(FUNDING.sources.map((s) => [s.type, s.amount])).toEqual([["own", null]]);
    expect(FUNDING.org).toBeNull();
    expect(FUNDING.accountsUrl).toBeNull();
  });

  it("says the amount is not published rather than leaving a blank", async () => {
    await renderWith(FUNDING);
    expect(screen.getByText("The Jonokotha team")).toBeInTheDocument();
    expect(screen.getByText(dict.en.whfAmountNone)).toBeInTheDocument();
    expect(screen.getByText(dict.en.whfTypeOwn)).toBeInTheDocument();
  });

  it.each(["bn", "en"] as const)("in %s shows the rules and 'not published yet' for every missing fact", async (l) => {
    lang = l;
    const t = dict[l];
    await renderWith(empty);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(t.whfTitle);
    for (const r of [t.whfRule1, t.whfRule2, t.whfRule3, t.whfRule4, t.whfRule5]) expect(screen.getByText(r)).toBeInTheDocument();
    for (const p of [t.whfNone, t.whfOrgPending, t.whfReportPending]) expect(screen.getByText(p)).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("lists funders, the organisation and the accounts once filled in, and prints only https links", async () => {
    await renderWith(filled);
    const t = dict.en;
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Example Grant Fund" })).toHaveAttribute("href", "https://example.org/grant");
    expect(screen.getByText("Bad Link Source").closest("a")).toBeNull();
    expect(screen.getByText(t.whfTypeGrant)).toBeInTheDocument();
    expect(screen.getByText("Jonokotha Foundation")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: t.whfReportLink })).toHaveAttribute("href", "https://example.org/accounts.pdf");
    expect(screen.queryByText(t.whfNone)).toBeNull();
  });

  it("safeHttps rejects anything that is not an https URL", () => {
    expect(safeHttps("https://a.org/x")).toBe("https://a.org/x");
    for (const u of ["http://a.org", "javascript:alert(1)", "not a url", "", null, undefined]) expect(safeHttps(u)).toBeNull();
  });
});
