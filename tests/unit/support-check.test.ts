import { describe, expect, it } from "vitest";
import { checkSupport } from "@/lib/ai/support-check";

const FACTS = ["বাজারের সামনে রাস্তায় বড় গর্ত, ৩ দিন ধরে। ওয়ার্ড ৩", "Ward 3", "Big pothole near Station Road market for 3 days"];
const REF = ["JK-2026-1001"];

describe("support check", () => {
  it("passes a draft that only repeats what the case says, in Bangla or English digits", () => {
    expect(checkSupport("আপনার সমস্যাটি (নম্বর JK-2026-1001) পেয়েছি। ৩ দিন ধরে গর্ত আছে, ওয়ার্ড 3।", FACTS, REF).ok).toBe(true);
    expect(checkSupport("We received report JK-2026-1001 about the pothole near Station Road.", FACTS, REF).ok).toBe(true);
  });
  it("flags an invented number, date, phone number and reference, per sentence", () => {
    const r = checkSupport("আমরা পেয়েছি। কাজ ৭ দিনের মধ্যে শেষ হবে। ১৫ মার্চ ২০২৭ তারিখে দেখা হবে। ফোন করুন 01712345678। দেখুন JK-2026-9999।", FACTS, REF);
    expect(r.ok).toBe(false);
    expect(r.sentences[0].flags).toEqual([]);
    expect(r.sentences[1].flags).toEqual([{ kind: "number", value: "7" }]);
    expect(r.sentences[2].flags.map((f) => f.kind)).toContain("date");
    expect(r.sentences[3].flags).toEqual([{ kind: "phone", value: "01712345678" }]);
    expect(r.sentences[4].flags).toEqual([{ kind: "ref", value: "jk-2026-9999" }]);
  });
  it("flags a ward or named place the case never mentioned", () => {
    expect(checkSupport("Crews will visit ward 9 tomorrow.", FACTS, REF).unsupported.map((f) => f.kind)).toEqual(["place"]);
    expect(checkSupport("We will fix Hill Road first.", FACTS, REF).unsupported).toEqual([{ kind: "place", value: "hill road" }]);
    expect(checkSupport("এই রাস্তা দেখা হবে।", FACTS, REF).ok).toBe(true);
  });
  it("does not let a count of photos or status support a promise", () => {
    // Callers pass only the title, description, area and event facts; the check itself just compares numbers.
    expect(checkSupport("Fixed within 5 days.", ["Pothole on the road"], []).unsupported).toEqual([{ kind: "number", value: "5" }]);
  });
  it("is silent on a draft with no figures", () => {
    expect(checkSupport("অফিস বিষয়টি দেখছে। এটি কোনো প্রতিশ্রুতি নয়।", FACTS, REF).ok).toBe(true);
  });
});
