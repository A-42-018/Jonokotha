import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as runner from "@/lib/ai/run";
import { readPaper } from "@/lib/paper-scan";

/** P5-10: reading a photo of a written page. */
const photo = async () => new Uint8Array(await sharp({ create: { width: 60, height: 40, channels: 3, background: "#ffffff" } }).png().toBuffer());
const answer = (text: string, legible: "all" | "partly" | "none") => vi.spyOn(runner, "runAgent").mockResolvedValue({ ok: true, data: { text, legible } } as never);
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

describe("reading a written page (P5-10)", () => {
  it("returns the text with phone numbers removed, and keeps neither photo nor text in the log", async () => {
    const run = answer("রাস্তা ভেঙে গেছে। ফোন 01712345678", "all");
    const r = await readPaper(await photo());
    expect(r).toMatchObject({ available: true, legible: "all" });
    expect(r.available && r.text).not.toContain("01712345678");
    expect(run.mock.calls[0][0]).toMatchObject({ storeOutput: false, images: [{ mediaType: "image/jpeg" }] });
  });

  it("says so when there is nothing to read or no model", async () => {
    answer("", "partly");
    expect(await readPaper(await photo())).toMatchObject({ available: true, legible: "none" });
    vi.spyOn(runner, "runAgent").mockResolvedValue({ ok: false, reason: "no_key" } as never);
    expect(await readPaper(await photo())).toEqual({ available: false, reason: "no_key" });
  });

  it("refuses a file that is not a photo", async () => {
    await expect(readPaper(new TextEncoder().encode("%PDF-1.7 not a photo"))).rejects.toMatchObject({ code: "validation_failed" });
  });
});
