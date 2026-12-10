import { describe, expect, it } from "vitest";
import { byMonth, isLate, tabOf, worksOf, type MpWorks, type Step } from "@/lib/mp-works-view";
import { demoMpWorks } from "@/lib/demo/mp-works";
import { ApplyImport } from "@/lib/project-imports";

/** NT-W2: grouping of the works page and the rules of an import review. All data is invented. */
const step = (over: Partial<Step>): Step => ({ project_ref: "P", id: "s", title: "t", due_date: null, status: "pending", note: null, ...over });

describe("works page", () => {
  const d: MpWorks = demoMpWorks("sample").works;
  it("picks the tab's works and falls back to ongoing", () => {
    expect(tabOf("zzz")).toBe("ongoing");
    expect(worksOf(d, "done")).toBe(d.recently_completed);
    expect(worksOf(d, "map")).toHaveLength(2);
    expect([...d.ongoing, ...d.upcoming, ...d.recently_completed].every((w) => w.is_demo)).toBe(true);
  });
  it("calls a step late only when marked or past due", () => {
    expect(isLate(step({ status: "delayed" }), "2027-01-01")).toBe(true);
    expect(isLate(step({ due_date: "2026-12-31" }), "2027-01-01")).toBe(true);
    expect(isLate(step({ due_date: "2026-12-31", status: "done" }), "2027-01-01")).toBe(false);
  });
  it("groups coming events and open steps by month, soonest first", () => {
    const events = [{ ref: "E", title: "event", starts_at: "2027-03-02T05:00:00Z", venue_text: "hall", status: "cancelled", cancel_reason: "rain" }];
    const steps = [step({ title: "b", due_date: "2027-02-10" }), step({ title: "past", due_date: "2026-12-01" }), step({ title: "done", due_date: "2027-02-11", status: "done" })];
    expect(byMonth(events, steps, "2027-01-01")).toEqual([
      { month: "2027-02", items: [{ day: "2027-02-10", title: "b", note: null, cancelled: false }] },
      { month: "2027-03", items: [{ day: "2027-03-02", title: "event", note: "rain", cancelled: true }] },
    ]);
  });
});

describe("import review", () => {
  const source = { source_url: "https://example.test/p", checked_at: "2027-01-01" };
  it("needs a source, a checked date and either a project or an area with a title", () => {
    expect(ApplyImport.safeParse({ ...source, ref: "PJ-1" }).success).toBe(true);
    expect(ApplyImport.safeParse({ ...source, constituency: "bd-001", title: "নমুনা" }).success).toBe(true);
    expect(ApplyImport.safeParse(source).success).toBe(false);
    expect(ApplyImport.safeParse({ ref: "PJ-1" }).success).toBe(false);
    expect(ApplyImport.safeParse({ ...source, ref: "PJ-1", budget: "1" }).success).toBe(false);
  });
});
