import { afterEach, describe, expect, it, vi } from "vitest";
import { findPlaces, parseResults, queryVariants } from "@/lib/geocode";

describe("queryVariants", () => {
  it("asks the whole text first, then its parts, the last part first, at most three tries", () => {
    expect(queryVariants("আশুলিয়া,খাগান")).toEqual(["আশুলিয়া,খাগান", "খাগান", "আশুলিয়া"]);
    expect(queryVariants("  Khagan   Ashulia ")).toEqual(["Khagan Ashulia", "Ashulia", "Khagan"]);
    expect(queryVariants("a, b, c, d")).toHaveLength(3);
  });
  it("gives nothing for empty text and one try for one word", () => {
    expect(queryVariants("   ")).toEqual([]);
    expect(queryVariants("মিরপুর")).toEqual(["মিরপুর"]);
  });
});

describe("parseResults", () => {
  const row = (id: number, name: string, lat: string, lon: string) => ({ place_id: id, display_name: name, lat, lon });
  it("keeps short labels, drops points outside the country and repeats", () => {
    const out = parseResults([
      row(1, "খাগান, সাভার উপজেলা, ঢাকা জেলা, ঢাকা বিভাগ, বাংলাদেশ", "23.875", "90.310"),
      row(2, "খাগান, সাভার উপজেলা, ঢাকা জেলা, ঢাকা বিভাগ, বাংলাদেশ", "23.8751", "90.3101"),
      row(3, "Khagan, London", "51.5", "-0.1"),
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].label).toBe("খাগান, সাভার উপজেলা, ঢাকা জেলা");
  });
  it("copes with an answer that is not a list", () => {
    expect(parseResults(null)).toEqual([]);
    expect(parseResults({ error: "x" })).toEqual([]);
  });
});

describe("findPlaces", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
  it("falls back to the last word when the whole text finds nothing", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => [] })
      .mockResolvedValueOnce({ ok: true, json: async () => [{ place_id: 9, display_name: "খাগান, সাভার উপজেলা, ঢাকা জেলা", lat: "23.875", lon: "90.310" }] });
    vi.stubGlobal("fetch", fetchMock);
    const p = findPlaces("আশুলিয়া,খাগান", "bn");
    await vi.advanceTimersByTimeAsync(1200);
    const out = await p;
    expect(out.map((x) => x.label)).toEqual(["খাগান, সাভার উপজেলা, ঢাকা জেলা"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1][0])).toContain("countrycodes=bd");
  });
  it("throws when the service cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await expect(findPlaces("মিরপুর", "bn")).rejects.toThrow();
  });
});
