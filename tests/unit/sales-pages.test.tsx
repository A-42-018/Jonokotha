import { readFileSync } from "node:fs";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Pricing from "@/app/pricing/page";
import ForOffices from "@/app/for-offices/page";
import PilotRequestForm from "@/components/sales/PilotRequestForm";
import SavingsEstimator from "@/components/sales/SavingsEstimator";
import { dict } from "@/lib/i18n";
import { EMPTY_REQUEST, checkPilotRequest, isContact } from "@/lib/pilot-request";
import { submitPilotRequest } from "@/lib/pilot-request-service";
import { PLANS, toUsd } from "@/lib/plans";
import { money, priceText } from "@/lib/price-text";
import { estimateSavings } from "@/lib/savings";
import type { Ctx } from "@/lib/api";

let lang: "bn" | "en" = "bn";
vi.mock("@/lib/i18n", async (orig) => ({ ...(await orig<typeof import("@/lib/i18n")>()), getLang: async () => lang }));
const dbCall = vi.fn();
vi.mock("@/lib/supabase/service", () => ({ serviceClient: () => ({ rpc: (...a: unknown[]) => dbCall(...a) }) }));

beforeEach(() => { lang = "bn"; dbCall.mockReset().mockResolvedValue({ error: null }); vi.unstubAllGlobals(); });

describe("plan catalogue", () => {
  it("matches the prices written in docs/business/pricing.md", () => {
    const doc = readFileSync("docs/business/pricing.md", "utf8");
    for (const p of PLANS) for (const n of p.bdt ?? []) {
      expect(doc).toContain(money(n, "en"));
      expect(doc).toContain(money(toUsd(n), "en"));
    }
  });
  it("shows BDT with the USD equivalent, and says so when a price is not decided", () => {
    const union = PLANS.find((p) => p.key === "union")!, city = PLANS.find((p) => p.key === "city")!, utility = PLANS.find((p) => p.key === "utility")!;
    expect(priceText(union, dict.en, "en")).toEqual({ bdt: "BDT 3,000", usd: "about USD 24" });
    expect(priceText(city, dict.en, "en").bdt).toBe("BDT 150,000 to 300,000");
    expect(priceText(city, dict.bn, "bn").bdt).toContain("১,৫০,০০০");
    expect(priceText(utility, dict.en, "en")).toEqual({ bdt: dict.en.sxPrTbd, usd: null });
  });
});

describe("/pricing", () => {
  it.each(["bn", "en"] as const)("in %s says the prices are untested, that citizens pay nothing, and lists every plan", async (l) => {
    lang = l;
    const t = dict[l];
    render(await Pricing());
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(t.sxPrTitle);
    expect(screen.getByRole("note")).toHaveTextContent(t.sxPrTest);
    expect(screen.getByText(t.sxPrFreeBody)).toBeInTheDocument();
    for (const p of PLANS) expect(screen.getByRole("heading", { level: 3, name: t[`sxPlan_${p.key}`] })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: t.footFunding })).toHaveAttribute("href", "/funding");
  });
});

describe("/for-offices", () => {
  it.each(["bn", "en"] as const)("in %s claims no customer, links the demo and carries the estimator and the form", async (l) => {
    lang = l;
    const t = dict[l];
    render(await ForOffices());
    expect(screen.getByRole("note")).toHaveTextContent(dict[l].sxFoNoPilot);
    expect(screen.getByRole("link", { name: t.sxFoDemo })).toHaveAttribute("href", "/demo");
    expect(document.getElementById("pilot")).not.toBeNull();
    expect(document.getElementById("estimate")).not.toBeNull();
  });
});

describe("time estimate", () => {
  it("uses only the visitor's numbers and shows nothing until there are enough", () => {
    expect(estimateSavings({ reports: "", minutesNow: "20", minutesWith: "5", hourCost: "" })).toBeNull();
    expect(estimateSavings({ reports: "200", minutesNow: "20", minutesWith: "5", hourCost: "" })).toEqual({ hours: 50, bdt: null });
    expect(estimateSavings({ reports: "২০০", minutesNow: "২০", minutesWith: "৫", hourCost: "১০০" })).toEqual({ hours: 50, bdt: 5000 });
    expect(estimateSavings({ reports: "200", minutesNow: "5", minutesWith: "20", hourCost: "100" })?.hours).toBe(0);
    expect(estimateSavings({ reports: "-3", minutesNow: "5", minutesWith: "2", hourCost: "" })).toBeNull();
  });
  it("starts empty and answers once the boxes are filled", () => {
    const t = dict.bn;
    render(<SavingsEstimator />);
    expect(screen.getByRole("status")).toHaveTextContent(t.sxEsEmpty);
    fireEvent.change(screen.getByLabelText(t.sxEsReports), { target: { value: "200" } });
    fireEvent.change(screen.getByLabelText(t.sxEsNow), { target: { value: "20" } });
    fireEvent.change(screen.getByLabelText(t.sxEsWith), { target: { value: "5" } });
    expect(screen.getByRole("status")).toHaveTextContent(t.sxEsHours.replace("{h}", "৫০"));
  });
});

describe("pilot request", () => {
  const good = { ...EMPTY_REQUEST, organisation: "Test Union", buyer_type: "union" as const, contact_name: "Test Person", contact: "test@example.org", consent: true };

  it("accepts an email or a phone number, in either digits", () => {
    for (const ok of ["a@b.org", "01700-000000", "+880 1700 000000", "০১৭০০০০০০০০"]) expect(isContact(ok), ok).toBe(true);
    for (const bad of ["", "a@b", "12345", "call me"]) expect(isContact(bad), bad).toBe(false);
  });

  it("needs a name, a type, a contact and consent", () => {
    expect(checkPilotRequest(EMPTY_REQUEST)).toEqual({ organisation: "need", buyer_type: "need", contact_name: "need", contact: "need", consent: "consent" });
    expect(checkPilotRequest(good)).toEqual({});
  });

  it("the form sends nothing while something is missing", () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    render(<PilotRequestForm supportEmail="" />);
    fireEvent.click(screen.getByRole("button", { name: dict.bn.sxRqSend }));
    expect(screen.getByText(dict.bn.sxRqNeedConsent)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("the form says it could not save, and offers the email, when the server cannot", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ code: "unavailable" }), { status: 503 })));
    const t = dict.bn;
    render(<PilotRequestForm supportEmail="help@example.org" />);
    fireEvent.change(screen.getByLabelText(t.sxRqOrg), { target: { value: good.organisation } });
    fireEvent.change(screen.getByLabelText(t.sxRqType), { target: { value: "union" } });
    fireEvent.change(screen.getByLabelText(t.sxRqName), { target: { value: good.contact_name } });
    fireEvent.change(screen.getByLabelText(t.sxRqContact), { target: { value: good.contact } });
    fireEvent.click(screen.getByLabelText(t.sxRqConsent));
    fireEvent.click(screen.getByRole("button", { name: t.sxRqSend }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(t.sxRqFail));
    expect(screen.getByRole("link", { name: "help@example.org" })).toBeInTheDocument();
  });

  const ctx = (body: unknown) => ({ body, params: {}, actor: null }) as unknown as Ctx;
  const body = { organisation: "Test Union", buyer_type: "union", contact_name: "Test Person", contact: "test@example.org", consent: true };

  it("the server refuses a request without consent or with an unusable contact", async () => {
    await expect(submitPilotRequest(ctx({ ...body, consent: false }))).rejects.toMatchObject({ code: "validation_failed" });
    await expect(submitPilotRequest(ctx({ ...body, contact: "call me" }))).rejects.toMatchObject({ code: "validation_failed" });
    expect(dbCall).not.toHaveBeenCalled();
  });

  it("stores a good request through the database function, and drops one a script filled in", async () => {
    await expect(submitPilotRequest(ctx(body))).resolves.toMatchObject({ status: 201 });
    expect(dbCall).toHaveBeenCalledWith("submit_pilot_request", expect.objectContaining({ p_contact: "test@example.org", p_consent: true, p_lang: "bn" }));
    dbCall.mockClear();
    await expect(submitPilotRequest(ctx({ ...body, website: "http://spam.example" }))).resolves.toMatchObject({ status: 201 });
    expect(dbCall).not.toHaveBeenCalled();
  });

  it.each([["PGRST202", "unavailable"], ["JK003", "rate_limited"]])("turns database error %s into %s", async (code, expected) => {
    dbCall.mockResolvedValue({ error: { code } });
    await expect(submitPilotRequest(ctx(body))).rejects.toMatchObject({ code: expected });
  });
});
