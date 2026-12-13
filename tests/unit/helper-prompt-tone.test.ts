import { describe, expect, it } from "vitest";
import { HELPER_V1 } from "@/lib/ai/prompts";

describe("Mina's model prompt tone", () => {
  it("asks for a neutral address: no family titles, no assumed age or religion", () => {
    expect(HELPER_V1.system).toMatch(/neutral tone/);
    expect(HELPER_V1.system).toMatch(/never assume their age, gender or religion/);
    expect(HELPER_V1.version).toBe("v5");
  });
});
