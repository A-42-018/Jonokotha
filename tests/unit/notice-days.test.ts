import { describe, expect, it } from "vitest";
import { dayGroup } from "@/lib/notice-days";

// 12:00 on 11 December in Dhaka (UTC+6).
const now = Date.parse("2026-12-11T06:00:00Z");

describe("dayGroup", () => {
  it("groups by Dhaka calendar day, not by hours passed", () => {
    expect(dayGroup("2026-12-10T18:30:00Z", now)).toBe("today"); // 00:30 on the 11th in Dhaka
    expect(dayGroup("2026-12-10T17:30:00Z", now)).toBe("yesterday"); // 23:30 on the 10th
    expect(dayGroup("2026-12-05T06:00:00Z", now)).toBe("week");
    expect(dayGroup("2026-12-04T06:00:00Z", now)).toBe("earlier");
  });
});
