import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { azureConfigured, resetSpeechForTests, speakable, speechProvider, ssml, synthesize } from "@/lib/helper/azure-speech";

const audio = () => new Response(new Uint8Array(500), { status: 200 });
const EL = ["ELEVENLABS_API_KEY", "ELEVENLABS_VOICE_ID", "ELEVENLABS_MODEL", "DADU_SPEECH_DAILY_CHARS"];
beforeEach(() => { for (const k of EL) delete process.env[k]; resetSpeechForTests(); process.env.AZURE_SPEECH_KEY = "test-key"; process.env.AZURE_SPEECH_REGION = "southeastasia"; delete process.env.AZURE_SPEECH_DAILY_CHARS; });
afterEach(() => { for (const k of EL) delete process.env[k]; delete process.env.AZURE_SPEECH_KEY; delete process.env.AZURE_SPEECH_REGION; });

describe("Mina's server voice", () => {
  it("is off without keys, and does not call out", async () => {
    delete process.env.AZURE_SPEECH_KEY;
    const f = vi.fn();
    expect(azureConfigured()).toBe(false);
    expect(await synthesize("হ্যালো", "bn", f as never)).toEqual({ ok: false, reason: "not_configured" });
    expect(f).not.toHaveBeenCalled();
  });
  it("sends SSML with the female Bangla voice, numbers in words and no personal details", async () => {
    const f = vi.fn().mockResolvedValue(audio());
    const r = await synthesize("৯৯৯-এ ফোন করুন। আমার নম্বর ০১৭১২৩৪৫৬৭৮ & <b>২০২৬</b>", "bn", f as never);
    expect(r.ok).toBe(true);
    const [url, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://southeastasia.tts.speech.microsoft.com/cognitiveservices/v1");
    expect((init.headers as Record<string, string>)["Ocp-Apim-Subscription-Key"]).toBe("test-key");
    const body = String(init.body);
    expect(body).toContain('name="bn-BD-NabanitaNeural"');
    expect(body).toContain("নয় নয় নয়-এ");
    expect(body).toContain("দুই হাজার ছাব্বিশ");
    expect(body).not.toContain("০১৭১২৩৪৫৬৭৮");
    expect(body).toContain("&amp;");
    expect(body).not.toContain("<b>");
  });
  it("uses a female English voice for English", () => {
    expect(ssml("Hello", "en")).toContain("en-IN-NeerjaNeural");
    expect(speakable("see https://x.example now", "en")).toBe("see now");
  });
  it("caches repeated lines and caps the day's characters", async () => {
    const f = vi.fn().mockImplementation(async () => audio());
    await synthesize("স্বাগতম", "bn", f as never);
    const again = await synthesize("স্বাগতম", "bn", f as never);
    expect(again.ok && again.cached).toBe(true);
    expect(f).toHaveBeenCalledTimes(1);
    process.env.AZURE_SPEECH_DAILY_CHARS = "10";
    expect(await synthesize("অনেক লম্বা একটি নতুন বাক্য", "bn", f as never)).toEqual({ ok: false, reason: "daily_cap" });
  });
  it("reports provider failures without throwing", async () => {
    expect(await synthesize("ক", "bn", (async () => new Response("no", { status: 500 })) as never)).toEqual({ ok: false, reason: "provider_error" });
    expect(await synthesize("খ", "bn", (async () => { throw new DOMException("t", "TimeoutError"); }) as never)).toEqual({ ok: false, reason: "timeout" });
  });
});

describe("Mina's server voice through ElevenLabs", () => {
  const on = () => { process.env.ELEVENLABS_API_KEY = "el-test-key"; process.env.ELEVENLABS_VOICE_ID = "voice_test_123"; process.env.ELEVENLABS_MODEL = "eleven_v3"; };
  it("is the first choice when its key and a valid voice id are set, and Azure stays the fallback", () => {
    expect(speechProvider()).toBe("azure");
    on();
    expect(speechProvider()).toBe("elevenlabs");
    process.env.ELEVENLABS_VOICE_ID = "bad id!";                    // the voice id check of read-aloud applies here too
    expect(speechProvider()).toBe("azure");
    delete process.env.AZURE_SPEECH_KEY;
    expect(speechProvider()).toBeNull();
  });
  it("sends the cleaned text to ElevenLabs only: numbers in words, no personal details, key in the header, model from the setting", async () => {
    on();
    const f = vi.fn().mockResolvedValue(new Response(new Uint8Array(500), { status: 200, headers: { "content-type": "audio/mpeg" } }));
    const r = await synthesize("৯৯৯-এ ফোন করুন। আমার নম্বর ০১৭১২৩৪৫৬৭৮ & <b>২০২৬</b>", "bn", f as never);
    expect(r.ok).toBe(true);
    const [url, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.elevenlabs.io/v1/text-to-speech/voice_test_123");
    expect((init.headers as Record<string, string>)["xi-api-key"]).toBe("el-test-key");
    expect((init.headers as Record<string, string>).accept).toBe("audio/mpeg");
    const body = JSON.parse(String(init.body)) as { text: string; model_id: string };
    expect(body.model_id).toBe("eleven_v3");
    expect(body.text).toContain("নয় নয় নয়-এ");
    expect(body.text).toContain("দুই হাজার ছাব্বিশ");
    expect(body.text).not.toContain("০১৭১২৩৪৫৬৭৮");
    expect(body.text).not.toContain("<b>");
    expect(String(url)).not.toContain("el-test-key");
    expect(f).toHaveBeenCalledTimes(1);                              // Azure is not also called
  });
  it("caches repeated lines, keeps the 600-character limit and the daily cap", async () => {
    on();
    const f = vi.fn().mockImplementation(async () => new Response(new Uint8Array(500), { status: 200 }));
    await synthesize("স্বাগতম", "bn", f as never);
    const again = await synthesize("স্বাগতম", "bn", f as never);
    expect(again.ok && again.cached).toBe(true);
    expect(f).toHaveBeenCalledTimes(1);
    await synthesize("ক".repeat(700), "bn", f as never);
    expect((JSON.parse(String((f.mock.calls[1] as [string, RequestInit])[1].body)) as { text: string }).text.length).toBeLessThanOrEqual(600);
    process.env.DADU_SPEECH_DAILY_CHARS = "10";
    expect(await synthesize("অনেক লম্বা একটি নতুন বাক্য", "bn", f as never)).toEqual({ ok: false, reason: "daily_cap" });
  });
  it("defaults to 1000 characters a day for ElevenLabs (Azure keeps 15000), and DADU_SPEECH_DAILY_CHARS overrides", async () => {
    on();
    const f = vi.fn().mockImplementation(async () => new Response(new Uint8Array(500), { status: 200 }));
    await synthesize("ক".repeat(600), "bn", f as never);
    expect((await synthesize("খ".repeat(500), "bn", f as never))).toEqual({ ok: false, reason: "daily_cap" });   // 600 + 500 > 1000
    process.env.DADU_SPEECH_DAILY_CHARS = "5000";
    expect((await synthesize("খ".repeat(500), "bn", f as never)).ok).toBe(true);
    delete process.env.DADU_SPEECH_DAILY_CHARS;
    for (const k of EL) delete process.env[k];                                                                    // Azure again
    resetSpeechForTests();
    await synthesize("ক".repeat(600), "bn", f as never);
    expect((await synthesize("খ".repeat(500), "bn", f as never)).ok).toBe(true);                                  // 1100 < 15000
  });
  it("reports failures without throwing and never returns the provider's message", async () => {
    on();
    expect(await synthesize("ক", "bn", (async () => new Response("secret-detail", { status: 401 })) as never)).toEqual({ ok: false, reason: "provider_error" });
    expect(await synthesize("খ", "bn", (async () => { throw new DOMException("t", "TimeoutError"); }) as never)).toEqual({ ok: false, reason: "timeout" });
    expect(await synthesize("গ", "bn", (async () => new Response(new Uint8Array(5), { status: 200 })) as never)).toEqual({ ok: false, reason: "provider_error" });
  });
  it("does not serve a clip made by one provider to the other", async () => {
    process.env.AZURE_SPEECH_KEY = "k"; process.env.AZURE_SPEECH_REGION = "southeastasia";
    const f = vi.fn().mockImplementation(async () => new Response(new Uint8Array(500), { status: 200 }));
    await synthesize("স্বাগতম", "bn", f as never);                    // Azure
    on();
    const r = await synthesize("স্বাগতম", "bn", f as never);          // ElevenLabs: a new call, not the Azure clip
    expect(r.ok && r.cached).toBe(false);
    expect(f).toHaveBeenCalledTimes(2);
  });
});
