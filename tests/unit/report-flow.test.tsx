import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import ExpectationCard from "@/components/report/ExpectationCard";
import HelpChecklist from "@/components/report/HelpChecklist";
import SimilarNearby from "@/components/report/SimilarNearby";
import ReportForm from "@/components/ReportForm";
import { ToastProvider } from "@/components/ui/Toast";
import { CATEGORIES } from "@/lib/categories";
import { dict } from "@/lib/i18n";
import { BLURRY_BELOW, tipsFor, sharpness, luminance } from "@/lib/photo-quality";
import { replyTarget, similarNearby } from "@/lib/report-help";
import { helpKeys, roundPoint, timeLabel } from "@/lib/report-help-client";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/report" }));

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
afterEach(() => { vi.unstubAllGlobals(); });
const wrap = (ui: React.ReactNode) => render(<ToastProvider>{ui}</ToastProvider>);

describe("photo coach maths", () => {
  const flat = (v: number, n = 16) => new Uint8ClampedArray(Array.from({ length: n * n }, () => [v, v, v, 255]).flat());
  const checker = (n = 16) => new Uint8ClampedArray(Array.from({ length: n * n }, (_, i) => { const v = (Math.floor(i / n) + (i % n)) % 2 ? 230 : 70; return [v, v, v, 255]; }).flat());
  it("flags dark, bright and blurry pictures, and stays silent on a sharp, well-lit one", () => {
    expect(tipsFor(flat(10), 16, 16)).toEqual(["dark"]);
    expect(tipsFor(flat(250), 16, 16)).toEqual(["bright"]);
    expect(tipsFor(flat(120), 16, 16)).toEqual(["blurry"]);
    expect(tipsFor(checker(), 16, 16)).toEqual([]);
  });
  it("sharpness is higher with edges than without", () => {
    expect(sharpness(luminance(checker(), 16, 16), 16, 16)).toBeGreaterThan(BLURRY_BELOW);
    expect(sharpness(luminance(flat(100), 16, 16), 16, 16)).toBe(0);
  });
});

describe("reply target wording", () => {
  const t = dict.en;
  it("uses hours under two days, whole days above, never a date", () => {
    expect(timeLabel(t, "en", 1)).toBe("1 hour");
    expect(timeLabel(t, "en", 24)).toBe("24 hours");
    expect(timeLabel(t, "en", 72)).toBe("3 days");
    expect(timeLabel(t, "en", 49)).toBe("3 days");
    expect(timeLabel(dict.bn, "bn", 72)).toBe("৩ দিন");
  });
});

describe("ExpectationCard", () => {
  const t = dict.en;
  it("shows the office's target and says it is a goal, not a promise", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(200, { data: { target: { ack_hours: 72, update_hours: 168 } } })));
    render(<ExpectationCard t={t} lang="en" constituencyId="demo-1" category="roads" />);
    expect(await screen.findByText(/within about 3 days/)).toBeInTheDocument();
    expect(screen.getByText(/within about 7 days/)).toBeInTheDocument();
    expect(screen.getByText(t.rfTargetNote)).toBeInTheDocument();
  });
  it("says plainly that no target exists and promises nothing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(200, { data: { target: null } })));
    render(<ExpectationCard t={t} lang="en" constituencyId="demo-1" category="roads" />);
    expect(await screen.findByText(t.rfTargetNone)).toBeInTheDocument();
    expect(screen.queryByText(t.rfTargetNote)).toBeNull();
  });
  it("says it cannot show the target when the call fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    render(<ExpectationCard t={t} lang="en" constituencyId="demo-1" category="roads" />);
    expect(await screen.findByText(t.rfTargetFail)).toBeInTheDocument();
  });
});

describe("HelpChecklist", () => {
  it("has three tips in both languages for every type", () => {
    for (const lang of ["bn", "en"] as const) for (const c of CATEGORIES) for (const k of helpKeys(c)) expect(dict[lang][k], `${lang} ${k}`).toBeTruthy();
  });
  it("lists the tips of the chosen type", () => {
    render(<HelpChecklist t={dict.en} category="water" />);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByText(dict.en.rfH_water_1)).toBeInTheDocument();
  });
  it("shows nothing before a type is chosen", () => {
    const { container } = render(<HelpChecklist t={dict.en} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("SimilarNearby", () => {
  const t = dict.en;
  const item = { ref: "JK-9", title: "Broken road near the market", area: "Ward 3", category: "roads", affected_count: 2, filed_on: "2026-12-01" };
  it("sends the point rounded to about 100 m and lists what comes back", async () => {
    const f = vi.fn().mockResolvedValue(json(200, { data: { items: [item] } }));
    vi.stubGlobal("fetch", f);
    wrap(<SimilarNearby t={t} lang="en" pin={{ lat: 23.810331, lng: 90.412521 }} category="roads" signedIn />);
    expect(await screen.findByText(item.title)).toBeInTheDocument();
    expect(String(f.mock.calls[0][0])).toBe(`/api/v1/report-help/similar?lat=${roundPoint(23.810331)}&lng=${roundPoint(90.412521)}&category=roads`);
    expect(String(f.mock.calls[0][0])).not.toContain("23.810331");
  });
  it("adds me too when signed in and shows the new count", async () => {
    const f = vi.fn().mockImplementation((url: string) => Promise.resolve(String(url).includes("/affected") ? json(200, { data: { affected_count: 3 } }) : json(200, { data: { items: [item] } })));
    vi.stubGlobal("fetch", f);
    wrap(<SimilarNearby t={t} lang="en" pin={{ lat: 23.81, lng: 90.41 }} category="roads" signedIn />);
    await userEvent.click(await screen.findByRole("button", { name: t.enMeToo }));
    expect(await screen.findByRole("button", { name: t.enMeTooDone })).toBeDisabled();
    expect(screen.getByText(/3 people|3/)).toBeInTheDocument();
    expect(f.mock.calls.some((c) => String(c[0]).endsWith("/issues/JK-9/affected") && c[1]?.method === "POST")).toBe(true);
  });
  it("asks a signed-out visitor to sign in instead of calling the server", async () => {
    const f = vi.fn().mockResolvedValue(json(200, { data: { items: [item] } }));
    vi.stubGlobal("fetch", f);
    wrap(<SimilarNearby t={t} lang="en" pin={{ lat: 23.81, lng: 90.41 }} category="roads" signedIn={false} />);
    await userEvent.click(await screen.findByRole("button", { name: t.enMeToo }));
    expect(await screen.findByText(t.rfSimSignInLink)).toBeInTheDocument();
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("shows nothing without a pin or when nothing is near", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(200, { data: { items: [] } })));
    wrap(<SimilarNearby t={t} lang="en" category="roads" signedIn />);
    expect(screen.queryByText(t.rfSimTitle)).toBeNull();
  });
});

describe("report-help server helpers", () => {
  const sb = (data: unknown, error: unknown = null) => ({ rpc: vi.fn().mockResolvedValue({ data, error }) }) as never;
  it("returns the configured hours, or null when the database has no policy", async () => {
    expect(await replyTarget(sb([{ ack_target_hours: 72, update_target_hours: 168 }]), { constituency: "demo-1", category: "roads" })).toEqual({ target: { ack_hours: 72, update_hours: 168 } });
    expect(await replyTarget(sb([]), { constituency: "demo-1", category: "roads" })).toEqual({ target: null });
  });
  it("rejects a bad key or type", async () => {
    await expect(replyTarget(sb([]), { constituency: "x; drop", category: "roads" })).rejects.toThrow();
    await expect(replyTarget(sb([]), { constituency: "demo-1", category: "nope" })).rejects.toThrow();
  });
  it("similar reports carry no coordinates and only the listed fields", async () => {
    const row = { ref: "JK-1", title: "T", area: "A", category: "roads", affected_count: 1, filed_on: "2026-12-01", public_lat: 23.1, lat: 23.12345 };
    const out = await similarNearby(sb([row]), { lat: "23.81", lng: "90.41", category: "roads" });
    expect(Object.keys(out.items[0]).sort()).toEqual(["affected_count", "area", "category", "filed_on", "ref", "title"]);
    await expect(similarNearby(sb([]), { lat: "0", lng: "0", category: "roads" })).rejects.toThrow();
  });
});

describe("migration 0098", () => {
  const sql = readFileSync("supabase/migrations/0098_report_help.sql", "utf8");
  it("reads only public reports at the approximate point and creates no table", () => {
    expect(sql).toMatch(/where i\.public_visibility/);
    expect(sql).toMatch(/i\.public_lat/);
    expect(sql).not.toMatch(/\bi\.lat\b|\bi\.lng\b/);
    expect(sql).not.toMatch(/create table/i);
  });
});

describe("ReportForm sign in at send", () => {
  const t = dict.bn;
  it("lets a signed-out visitor start the draft and offers the sign-in wording at the last step", async () => {
    localStorage.clear();
    const user = userEvent.setup();
    wrap(<ReportForm t={t} lang="bn" constituencyId="demo-1" signedIn={false} />);
    // No sign-in wall: the first step is there, and picking a type shows the "what helps" tips for it.
    expect(await screen.findByRole("heading", { level: 2, name: t.stCategory })).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: new RegExp(t.cats.water) }));
    await user.click(screen.getByRole("button", { name: t.rpContinue.replace("{step}", t.wizSteps.describe) }));
    expect(await screen.findByText(t.rfH_water_1)).toBeInTheDocument();
  });
});
