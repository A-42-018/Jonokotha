import { afterEach, describe, expect, it } from "vitest";
import { MAX_TTS_CHARS, resetTtsCapForTests, setTtsProviderForTests, speak, ttsConfig } from "@/lib/tts";
import type { Ctx } from "@/lib/api";

const keep = { ...process.env };
afterEach(() => { process.env = { ...keep }; setTtsProviderForTests(undefined); resetTtsCapForTests(); });
const ctx = (text: string) => ({ body: { text } }) as unknown as Ctx;

describe("read-aloud daily cap and config", () => {
  it("reports an outside provider only when one is configured", async () => {
    setTtsProviderForTests(null);
    expect((await ttsConfig()).data).toMatchObject({ available: false, external: false });
    setTtsProviderForTests({ speak: async () => ({ ok: true, audio: new Uint8Array(1), contentType: "audio/mpeg" }) });
    expect((await ttsConfig()).data).toMatchObject({ available: true, external: true });
  });
  it("refuses once the daily character cap is used, and redacts before sending", async () => {
    process.env.TTS_DAILY_CHARS = "80";
    const seen: string[] = [];
    setTtsProviderForTests({ speak: async (t) => { seen.push(t); return { ok: true, audio: new Uint8Array(1), contentType: "audio/mpeg" }; } });
    await speak(ctx("Call 01712345678 now ok"));
    expect(seen[0]).not.toContain("01712345678");
    await expect(speak(ctx("x".repeat(70)))).rejects.toMatchObject({ fieldErrors: { _: "tts_daily_cap" } });
    expect(MAX_TTS_CHARS).toBe(1200);
  });
});
