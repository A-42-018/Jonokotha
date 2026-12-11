import { afterEach, describe, expect, it, vi } from "vitest";
import * as runner from "@/lib/ai/run";
import { draftIntakeV2 } from "@/lib/intake-v2";

/** P5-14: the report draft says how sure it is, and never calls a rules draft sure. */
afterEach(() => vi.restoreAllMocks());
const model = (category: string) => vi.spyOn(runner, "runAgent").mockResolvedValue({ ok: true, data: { title: "Broken road", category, description: "The road is broken.", area_hint: "", urgency: "routine" } } as never);
const text = "আমাদের রাস্তা ভেঙে গেছে, বড় গর্ত হয়েছে";

describe("how sure the report draft is (P5-14)", () => {
  it("says likely only when the model and the word rules agree on the category", async () => {
    model("roads");
    expect(await draftIntakeV2(text, "bn")).toMatchObject({ source: "ai", how_sure: "likely" });
    model("water");
    expect(await draftIntakeV2(text, "bn")).toMatchObject({ source: "ai", how_sure: "check" });
  });

  it("says check, and names the rules as the source, when no model answered", async () => {
    vi.spyOn(runner, "runAgent").mockResolvedValue({ ok: false, reason: "no_key" } as never);
    expect(await draftIntakeV2(text, "bn")).toMatchObject({ source: "fallback", how_sure: "check" });
  });
});
