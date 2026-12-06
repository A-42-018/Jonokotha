import { describe, expect, it } from "vitest";
import { FRESH_DAYS, freshness } from "@/lib/freshness";

const NOW = Date.parse("2026-12-06T00:00:00Z");
describe("freshness", () => {
  it("recent, old and unknown", () => {
    expect(freshness("2026-11-01", NOW)).toMatchObject({ state: "fresh", days: 35, date: "2026-11-01" });
    expect(freshness("2026-05-01", NOW).state).toBe("old");
    expect(freshness(null, NOW)).toEqual({ state: "unknown", days: null, date: null });
    expect(freshness("not a date", NOW).state).toBe("unknown");
  });
  it("the limit is inclusive and a date in the future counts as today", () => {
    expect(freshness(new Date(NOW - FRESH_DAYS * 86_400_000).toISOString(), NOW).state).toBe("fresh");
    expect(freshness(new Date(NOW - (FRESH_DAYS + 1) * 86_400_000).toISOString(), NOW).state).toBe("old");
    expect(freshness("2027-01-01", NOW)).toMatchObject({ state: "fresh", days: 0 });
  });
});
