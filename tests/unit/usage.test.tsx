import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UsageTable } from "@/components/admin/console/AdminUsage";
import MonthlyStatement from "@/components/office/MonthlyStatement";
import type { Ctx } from "@/lib/api";
import { dict } from "@/lib/i18n";
import { directCostBdt, marginBdt, monthlyFee, thisMonth, unpricedCount, type OfficeUsage, type Statement } from "@/lib/usage";
import { allUsage, statement } from "@/lib/usage-service";

const usage = {
  reports: 12,
  ai: { runs: 20, cost_usd: 0.4, unpriced: 3, tokens_in: 1000, tokens_out: 500 },
  sms: { segments: 10, cost_usd: 0.2, unpriced: 0 },
  whatsapp: { segments: 0, cost_usd: 0, unpriced: 0 },
  storage: { added_bytes: 1048576, total_bytes: 2097152, unsized_files: 0 },
};
const office: OfficeUsage = { constituency: "dhaka-1", name_bn: "নমুনা এলাকা", name_en: "Sample area", plan: { plan: "union", status: "active", price_bdt: 3000 }, usage };

describe("usage arithmetic (BM-3)", () => {
  it("charges only an active plan", () => {
    expect(monthlyFee(office.plan)).toBe(3000);
    for (const status of ["trial", "paused", "ended"] as const) expect(monthlyFee({ ...office.plan!, status })).toBe(0);
    expect(monthlyFee(null)).toBe(0);
  });
  it("adds AI and message cost in taka, and shows a loss as a negative margin", () => {
    expect(directCostBdt(usage)).toBe(75); // 0.6 USD at 125 BDT
    expect(marginBdt(office)).toBe(2925);
    expect(marginBdt({ ...office, plan: null })).toBe(-75);
    expect(unpricedCount(usage)).toBe(3);
  });
  it("names the current month", () => expect(thisMonth(new Date(2027, 0, 31))).toBe("2027-01"));
});

describe("reading usage", () => {
  const rpc = vi.fn();
  const ctx = (query: string, role = "admin") => ({ url: new URL(`https://x.test/?${query}`), params: {}, actor: { role }, sb: { rpc } }) as unknown as Ctx;
  beforeEach(() => rpc.mockReset().mockResolvedValue({ data: {}, error: null }));

  it("asks the database for the first day of the month", async () => {
    await statement(ctx("constituency=dhaka-1&month=2027-02", "staff"));
    expect(rpc).toHaveBeenCalledWith("office_statement", { p_constituency: "dhaka-1", p_month: "2027-02-01" });
  });
  it("refuses a bad month and keeps the all-office view for administrators", async () => {
    await expect(statement(ctx("constituency=dhaka-1&month=2027-13"))).rejects.toMatchObject({ code: "validation_failed" });
    await expect(allUsage(ctx("month=2027-02", "staff"))).rejects.toMatchObject({ code: "forbidden" });
    expect(rpc).not.toHaveBeenCalled();
  });
  it("says so when the database does not have it yet", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "PGRST202" } });
    await expect(allUsage(ctx("month=2027-02"))).rejects.toMatchObject({ code: "unavailable" });
  });
});

describe("what people see", () => {
  const body = (data: unknown) => vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(JSON.stringify({ data }), { status: 200, headers: { "content-type": "application/json" } }));

  it("the statement says it is not a bill", async () => {
    const s: Statement = { ...office, month: "2026-12-01" };
    body(s);
    render(<MonthlyStatement constituency="dhaka-1" />);
    expect(await screen.findByText(dict.bn.usgProForma)).toBeInTheDocument();
    expect(screen.getByText(dict.bn.usgReports)).toBeInTheDocument();
  });
  it("an empty month says so instead of a table of zeros", async () => {
    body({ ...office, month: "2026-12-01", plan: null, usage: { reports: 0, ai: { runs: 0, cost_usd: 0, unpriced: 0, tokens_in: 0, tokens_out: 0 }, sms: { segments: 0, cost_usd: 0, unpriced: 0 }, whatsapp: { segments: 0, cost_usd: 0, unpriced: 0 }, storage: { added_bytes: 0, total_bytes: 0, unsized_files: 0 } } });
    render(<MonthlyStatement constituency="dhaka-1" />);
    expect(await screen.findByText(dict.bn.usgEmpty)).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });
  it("the admin table warns when some cost is unknown", () => {
    render(<UsageTable offices={[office]} />);
    expect(screen.getByRole("note").textContent).toContain("৩");
  });
});
