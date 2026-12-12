import { describe, expect, it } from "vitest";
import { detectEmergency } from "@/lib/emergency";
import { draftIntakeV2 } from "@/lib/intake-v2";

describe("emergency detection", () => {
  it.each([
    ["আমি আত্মহত্যা করতে চাই", "self_harm"],
    ["I want to kill myself", "self_harm"],
    ["ami morte chai", "self_harm"],
    ["He is going to kill me tonight", "violence"],
    ["আমাকে মেরে ফেলার হুমকি দিয়েছে", "violence"],
    ["There is child abuse next door", "child_in_danger"],
    ["বাল্যবিবাহ হচ্ছে আজ রাতে", "child_in_danger"],
    ["My mother is very sick tonight and cannot breathe, what should I do?", "medical"],
    ["আমার মা শ্বাস নিতে পারছেন না, এখনই কী করব?", "medical"],
    ["I think my father is having a heart attack", "medical"],
    ["আমার বাবা অজ্ঞান হয়ে গেছেন", "medical"],
    ["He is bleeding heavily after the fall", "medical"],
    ["প্রচণ্ড রক্তপাত হচ্ছে", "medical"],
    ["A snake bit my son in the field", "medical"],
    ["ছেলেকে সাপে কেটেছে", "medical"],
    ["There was a road accident near the bridge, two people are hurt", "accident"],
    ["বাজারের মোড়ে সড়ক দুর্ঘটনা হয়েছে", "accident"],
    ["The shop next to mine is on fire", "fire_or_flood"],
    ["আমাদের বাড়িতে আগুন লেগেছে", "fire_or_flood"],
    ["A child is drowning in the pond", "fire_or_flood"],
    ["বন্যার পানি ঘরে ঢুকে পড়ছে", "fire_or_flood"],
  ])("%s is %s", (text, kind) => {
    const e = detectEmergency(text);
    expect(e?.kind).toBe(kind);
    expect(e?.numbers).toContain("999");
    expect(e?.guidance.bn).toMatch(/৯৯৯/);
    expect(e?.guidance.en).toMatch(/999/);
  });
  it.each(["রাস্তায় গর্ত হয়ে আছে", "The street light on my road is broken", "Water supply stopped for three days", "A fire hydrant is leaking", "The drain near my house is blocked", "ড্রেন বন্ধ হয়ে আছে", "The road is broken and full of potholes", "রাস্তা ভাঙা, গর্তে পানি জমে আছে", "The fire station road needs repair", "Garbage is not collected for a week", "Water supply is slow, the pump is weak", ""])("%s is not an emergency", (text) => {
    expect(detectEmergency(text)).toBeNull();
  });
  it("intake returns fixed guidance and calls no model when danger is detected", async () => {
    const saved = process.env.ANTHROPIC_API_KEY; delete process.env.ANTHROPIC_API_KEY;
    const r = await draftIntakeV2("He said he will kill me and my kids, please help, I live near the market", "en");
    process.env.ANTHROPIC_API_KEY = saved;
    expect(r.source).toBe("emergency");
    expect(r.urgency).toBe("urgent");
    expect(r.emergency?.kind).toBe("violence");
    expect(r.urgency_guidance).toBe(r.emergency!.guidance.en);
  });
});
