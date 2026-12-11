import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OfficePlan from "@/components/office/OfficePlan";
import { subscriptionOk } from "@/components/admin/console/AdminPlans";
import type { Ctx } from "@/lib/api";
import { dict } from "@/lib/i18n";
import { setSubscription } from "@/lib/plan-service";
import { featureName } from "@/lib/plan-labels";
import { ADDON_FEATURES, MODULE_FEATURES, PLANS, PLAN_KEYS } from "@/lib/plans";

const seed = readFileSync("supabase/migrations/0140_plans.sql", "utf8");
const list = (s: string) => [...s.matchAll(/'([a-z0-9_]+)'/g)].map((m) => m[1]);

describe("the database price list matches the one the pages show (0140 against lib/plans.ts)", () => {
  it("has the same plans and prices", () => {
    for (const p of PLANS) expect(seed).toContain(`('${p.key}', ${p.bdt?.[0] ?? "null"}, ${p.bdt?.[1] ?? "null"}, `);
    expect(PLANS.map((p) => p.key)).toEqual([...PLAN_KEYS]);
  });
  it("gives each plan the features of its modules", () => {
    const inserts = [...seed.matchAll(/unnest\(array\[([^\]]+)\]\) f\s+where p\.key in \(([^)]+)\)/g)].map((m) => ({ features: list(m[1]), plans: list(m[2]) }));
    for (const part of ["release11", "release2"] as const) {
      const row = inserts.find((i) => i.features[0] === MODULE_FEATURES[part][0])!;
      expect(row.features).toEqual([...MODULE_FEATURES[part]]);
      expect(row.plans.sort()).toEqual(PLANS.filter((p) => p.modules.includes(part)).map((p) => p.key).sort());
    }
  });
  it("allows exactly the add-ons the app offers, and names every paid feature", () => {
    expect(seed).toContain(`array[${ADDON_FEATURES.map((a) => `'${a}'`).join(",")}]`);
    for (const f of [...MODULE_FEATURES.release11, ...MODULE_FEATURES.release2, ...ADDON_FEATURES]) expect(featureName(dict.en, f), f).not.toBe(f);
  });
});

describe("assigning a plan", () => {
  const ok = { constituency: "dhaka-1", plan: "union", status: "trial", starts_on: "2027-01-01", price_bdt: 0 };
  const rpc = vi.fn();
  const ctx = (body: unknown, role = "admin") => ({ body, params: {}, actor: { role }, sb: { rpc } }) as unknown as Ctx;
  beforeEach(() => rpc.mockReset().mockResolvedValue({ data: {}, error: null }));

  it("is for administrators", async () => {
    await expect(setSubscription(ctx(ok, "staff"))).rejects.toMatchObject({ code: "forbidden" });
    expect(rpc).not.toHaveBeenCalled();
  });
  it("refuses an end before the start, an unknown plan and an unknown add-on", async () => {
    for (const bad of [{ ends_on: "2026-01-01" }, { plan: "gold" }, { addons: ["everything"] }]) {
      await expect(setSubscription(ctx({ ...ok, ...bad }))).rejects.toMatchObject({ code: "validation_failed" });
    }
  });
  it("passes a good one to the database, and says so when the database has no plans yet", async () => {
    await setSubscription(ctx(ok));
    expect(rpc).toHaveBeenCalledWith("set_office_subscription", expect.objectContaining({ p_constituency: "dhaka-1", p_plan: "union", p_ends: null, p_addons: [] }));
    rpc.mockResolvedValue({ data: null, error: { code: "PGRST202" } });
    await expect(setSubscription(ctx(ok))).rejects.toMatchObject({ code: "unavailable" });
  });
  it("the form checks the area key and the dates before sending", () => {
    const v = { constituency: "dhaka-1", plan: "union" as const, status: "trial" as const, starts_on: "2027-01-01", ends_on: "", price_bdt: "0", addons: [], note: "" };
    expect(subscriptionOk(v)).toBe(true);
    expect(subscriptionOk({ ...v, constituency: "Dhaka 1" })).toBe(false);
    expect(subscriptionOk({ ...v, ends_on: "2026-01-01" })).toBe(false);
  });
});

describe("office 'Your plan'", () => {
  const answer = (data: unknown, status = 200) => vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => new Response(JSON.stringify(status === 200 ? { data } : data), { status })));
  const plan = { assigned: true, plan: "municipal", status: "active", starts_on: "2027-01-01", ends_on: null, price_bdt: 15000, addons: [], features: ["surveys"] };

  it("says nothing is limited when no plan is set", async () => {
    answer({ assigned: false });
    render(<OfficePlan constituency="dhaka-1" />);
    expect(await screen.findByText(dict.bn.plnNone)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: dict.bn.sxCtaPrices })).toHaveAttribute("href", "/pricing");
  });
  it("shows the plan and what can be used", async () => {
    answer(plan);
    render(<OfficePlan constituency="dhaka-1" />);
    expect(await screen.findByText(dict.bn.sxPlan_municipal)).toBeInTheDocument();
    expect(screen.getByText(dict.bn.sxR11c)).toBeInTheDocument();
    expect(screen.queryByText(dict.bn.plnPausedNote)).toBeNull();
  });
  it("a paused office is told what stops, and no paid part is listed", async () => {
    answer({ ...plan, status: "paused" });
    render(<OfficePlan constituency="dhaka-1" />);
    expect(await screen.findByText(dict.bn.plnPausedNote)).toBeInTheDocument();
    expect(screen.queryByText(dict.bn.sxR11c)).toBeNull();
  });
  it("says so when the database has no plans yet", async () => {
    answer({ code: "unavailable" }, 503);
    render(<OfficePlan constituency="dhaka-1" />);
    expect(await screen.findByText(dict.bn.plnUnavailable, undefined, { timeout: 8000 })).toBeInTheDocument();
  }, 10000);
});
