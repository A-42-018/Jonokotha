import { describe, expect, it } from "vitest";
import { banglaDate, formatBanglaDate, toBnDigits } from "@/lib/bangla-date";
import { applyPrefs, cleanContrast, cleanTextSize, larger, smaller } from "@/lib/a11y-prefs";

const at = (iso: string) => new Date(`${iso}T06:00:00+06:00`);

describe("Bangabda date", () => {
  it("14 April is 1 Boishakh and starts the year", () => {
    expect(banglaDate(at("2026-04-14"))).toMatchObject({ year: 1433, month: 0, day: 1 });
    expect(banglaDate(at("2026-04-13"))).toMatchObject({ year: 1432, month: 11, day: 30 });
  });
  it("month starts follow the revised calendar", () => {
    expect(banglaDate(at("2026-05-15"))).toMatchObject({ month: 1, day: 1 });
    expect(banglaDate(at("2026-09-16"))).toMatchObject({ month: 5, day: 1 });
    expect(banglaDate(at("2026-11-15"))).toMatchObject({ month: 7, day: 1 });
    expect(banglaDate(at("2027-02-13"))).toMatchObject({ month: 10, day: 1 });
  });
  it("Falgun has 31 days when the Gregorian year after April is a leap year", () => {
    // Falgun always runs 13 Feb to 14 Mar; the extra day is 29 Feb, so Choitro starts on 15 March either way.
    expect(banglaDate(at("2028-03-14"))).toMatchObject({ month: 10, day: 31 });
    expect(banglaDate(at("2027-03-14"))).toMatchObject({ month: 10, day: 30 });
    expect(banglaDate(at("2028-03-15"))).toMatchObject({ month: 11, day: 1 });
    expect(banglaDate(at("2027-03-15"))).toMatchObject({ month: 11, day: 1 });
  });
  it("formats with Bangla digits and names", () => {
    expect(formatBanglaDate(at("2026-12-06"))).toBe("রবিবার, ২২ অগ্রহায়ণ ১৪৩৩");
    expect(toBnDigits(1433)).toBe("১৪৩৩");
  });
  it("uses Dhaka time, not the machine's", () => {
    // 20:00 UTC on 13 April is already 14 April in Dhaka.
    expect(banglaDate(Date.UTC(2026, 3, 13, 20, 0))).toMatchObject({ month: 0, day: 1 });
  });
});

describe("text size and contrast choices", () => {
  it("cleans unknown values to normal", () => {
    expect(cleanTextSize("huge")).toBe("normal");
    expect(cleanTextSize(null)).toBe("normal");
    expect(cleanContrast("high")).toBe("high");
    expect(cleanContrast(3)).toBe("normal");
  });
  it("steps within the range", () => {
    expect(larger("normal")).toBe("large");
    expect(larger("xlarge")).toBe("xlarge");
    expect(smaller("large")).toBe("normal");
    expect(smaller("normal")).toBe("normal");
  });
  it("writes and removes the attributes", () => {
    const el = { dataset: {} as Record<string, string> } as unknown as HTMLElement;
    applyPrefs(el, "large", "high");
    expect(el.dataset.textSize).toBe("large");
    expect(el.dataset.contrast).toBe("high");
    applyPrefs(el, "normal", "normal");
    expect(el.dataset.textSize).toBeUndefined();
    expect(el.dataset.contrast).toBeUndefined();
  });
});
