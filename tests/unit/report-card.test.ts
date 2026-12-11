import type { SupabaseClient } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { GET } from "@/app/start/[key]/route";
import { hideRow, loadReportCard, loadSheetArea, siteOrigin } from "@/lib/report-card";

describe("the hiding rule", () => {
  it("hides everything when fewer than five were reported", () => {
    expect(hideRow(4, 4, 0)).toEqual({ reported: null, working: null, solved: null });
  });
  it("shows parts of five or more when nothing small can be worked out", () => {
    expect(hideRow(30, 10, 12)).toEqual({ reported: 30, working: 10, solved: 12 });
    expect(hideRow(12, 0, 12)).toEqual({ reported: 12, working: null, solved: 12 });
  });
  it("hides a second number when subtraction would give a small one away", () => {
    expect(hideRow(20, 3, 17)).toEqual({ reported: 20, working: null, solved: null });
    expect(hideRow(20, 8, 10)).toEqual({ reported: 20, working: null, solved: 10 }); // 2 others
  });
  it("never shows a number under five, and never leaves one to four to be subtracted", () => {
    for (let r = 0; r <= 40; r++) for (let w = 0; w <= r; w++) for (let s = 0; w + s <= r; s++) {
      const row = hideRow(r, w, s);
      for (const n of Object.values(row)) if (n !== null) expect(n).toBeGreaterThanOrEqual(5);
      if (row.reported === null) continue;
      const left = row.reported - (row.working ?? 0) - (row.solved ?? 0);
      expect(left === 0 || left >= 5).toBe(true);
    }
  });
});

function fake(result: { count?: number | null; data?: unknown; error: unknown }) {
  const calls: [string, unknown[]][] = [];
  const q: Record<string, unknown> = {};
  for (const m of ["select", "eq", "gte", "in"]) q[m] = (...a: unknown[]) => { calls.push([m, a]); return q; };
  q.maybeSingle = async () => result;
  q.then = (done: (v: unknown) => void) => done(result);
  return { sb: { from: () => q } as unknown as SupabaseClient, calls };
}

describe("reading the counts", () => {
  it("leaves sample reports out and asks for the last 90 days and all time", async () => {
    const { sb, calls } = fake({ count: 20, error: null });
    expect((await loadReportCard(sb, "bd-001", new Date("2026-12-11T00:00:00Z"))).ok).toBe(true);
    expect(calls.filter(([m, a]) => m === "eq" && a[0] === "is_demo" && a[1] === false)).toHaveLength(6);
    expect(calls.filter(([m]) => m === "gte")).toEqual(Array(3).fill(["gte", ["created_at", "2026-09-12T00:00:00.000Z"]]));
  });
  it("reports a failed read as a failure, never as zero", async () => {
    expect(await loadReportCard(fake({ count: null, error: { message: "x" } }).sb, "bd-001")).toEqual({ ok: false });
  });
  it("tells an unknown area apart from a failed read, and marks the sample area", async () => {
    expect(await loadSheetArea(fake({ data: null, error: null }).sb, "bd-299")).toEqual({ ok: true, data: null });
    expect(await loadSheetArea(fake({ data: null, error: { message: "x" } }).sb, "bd-299")).toEqual({ ok: false });
    expect(await loadSheetArea(fake({ error: null }).sb, "demo-1")).toMatchObject({ ok: true, data: { sample: true } });
  });
});

describe("the printed links", () => {
  const open = (path: string, key: string) => GET(new NextRequest(`http://localhost${path}`), { params: Promise.resolve({ key }) });
  it("choose the area and open the report form, or the area's figures", async () => {
    const report = await open("/start/bd-017", "bd-017");
    expect(report.headers.get("location")).toBe("/report");
    expect(report.cookies.get("constituency")?.value).toBe("bd-017");
    expect((await open("/start/bd-017?to=figures", "bd-017")).headers.get("location")).toBe("/transparency");
  });
  it("ignore a made-up area and never go anywhere else", async () => {
    const res = await open("/start/x?to=https://example.org", "x");
    expect(res.headers.get("location")).toBe("/report");
    expect(res.cookies.get("constituency")).toBeUndefined();
  });
  it("use the address the request came to when none is configured", () => {
    const before = process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.NEXT_PUBLIC_SITE_URL;
    expect(siteOrigin(new Headers({ host: "app.test", "x-forwarded-proto": "http" }))).toBe("http://app.test");
    if (before !== undefined) process.env.NEXT_PUBLIC_SITE_URL = before;
  });
});
