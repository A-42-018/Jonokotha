import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchSimilar } from "@/lib/ideas-api";

afterEach(() => vi.unstubAllGlobals());

describe("idea similarity check (B14)", () => {
  it("sends the idea text in a POST body, never in the URL", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ data: [] }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", f);
    await fetchSimilar("demo-1", "Repair the market road surface, please");
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/v1/ideas/new/similar");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ constituency: "demo-1", text: "Repair the market road surface, please" });
  });
});
