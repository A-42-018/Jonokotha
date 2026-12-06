import { afterEach, describe, expect, it, vi } from "vitest";
import { submitToApi } from "@/lib/office-actions";

afterEach(() => vi.unstubAllGlobals());

describe("submitToApi refer", () => {
  it("posts to the v1 forward action with the note, never to the retired approve route", async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal("fetch", f);
    expect(await submitToApi("JK-1")("refer", "  checked routing ")).toBe("ok");
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("/api/v1/office/issues/JK-1/forward");
    expect(JSON.parse(init.body)).toEqual({ use_suggested_agency: true, internal_note: "checked routing" });
  });
  it("maps 403 to forbidden and other failures to fail", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 403 }));
    expect(await submitToApi("JK-1")("refer", "x")).toBe("forbidden");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 422 }));
    expect(await submitToApi("JK-1")("refer", "x")).toBe("fail");
  });
});
