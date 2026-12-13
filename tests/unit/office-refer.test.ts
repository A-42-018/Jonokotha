import { afterEach, describe, expect, it, vi } from "vitest";
import { submitToApi } from "@/lib/office-actions";

afterEach(() => vi.unstubAllGlobals());

describe("submitToApi refer", () => {
  it("sends nothing to the server in demo mode, so a real case is never changed", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    document.cookie = "jk_demo=1; path=/";
    for (const a of ["acknowledge", "refer", "request_info", "resolve"] as const) expect(await submitToApi("JK-1")(a, "a long enough note")).toBe("ok");
    expect(f).not.toHaveBeenCalled();
    document.cookie = "jk_demo=; path=/; max-age=0";
  });

  it("posts to the v1 forward action with the note, never to the retired approve route", async () => {
    const f = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: {} }), { status: 200 }));
    vi.stubGlobal("fetch", f);
    expect(await submitToApi("JK-1")("refer", "  checked routing ")).toBe("ok");
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("/api/v1/office/issues/JK-1/forward");
    expect(JSON.parse(init.body)).toEqual({ use_suggested_agency: true, internal_note: "checked routing" });
  });
  it("maps 403 to forbidden and other failures to fail", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 403 })));
    expect(await submitToApi("JK-1")("refer", "x")).toBe("forbidden");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 422 })));
    expect(await submitToApi("JK-1")("refer", "x")).toBe("fail");
  });
});
