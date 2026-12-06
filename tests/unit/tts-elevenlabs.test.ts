import { afterEach, describe, expect, it, vi } from "vitest";
import { ttsProvider } from "@/lib/tts";

const keep = { ...process.env };
afterEach(() => { process.env = { ...keep }; vi.restoreAllMocks(); });

describe("ElevenLabs read-aloud provider", () => {
  it("is off without a key and a voice id", () => {
    delete process.env.ELEVENLABS_API_KEY; delete process.env.ELEVENLABS_VOICE_ID; delete process.env.TTS_API_URL; delete process.env.TTS_API_KEY;
    expect(ttsProvider()).toBeNull();
    process.env.ELEVENLABS_API_KEY = "k";
    expect(ttsProvider()).toBeNull();
  });
  it("rejects a voice id that could change the request path", () => {
    process.env.ELEVENLABS_API_KEY = "k"; process.env.ELEVENLABS_VOICE_ID = "../x?y"; delete process.env.TTS_API_URL;
    expect(ttsProvider()).toBeNull();
  });
  it("sends the key in a header, the voice in the path and the model in the body", async () => {
    process.env.ELEVENLABS_API_KEY = "secret-key"; process.env.ELEVENLABS_VOICE_ID = "voice12345"; process.env.ELEVENLABS_MODEL = "m1";
    const f = vi.fn(async () => new Response(new Uint8Array([1, 2, 3]), { headers: { "content-type": "audio/mpeg" } }));
    vi.stubGlobal("fetch", f);
    const out = await ttsProvider()!.speak("হ্যালো", "bn-BD");
    expect(out).toMatchObject({ ok: true, contentType: "audio/mpeg" });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.elevenlabs.io/v1/text-to-speech/voice12345");
    expect((init.headers as Record<string, string>)["xi-api-key"]).toBe("secret-key");
    expect(JSON.parse(init.body as string)).toEqual({ text: "হ্যালো", model_id: "m1" });
    vi.unstubAllGlobals();
  });
  it("reports a provider error without leaking the key", async () => {
    process.env.ELEVENLABS_API_KEY = "secret-key"; process.env.ELEVENLABS_VOICE_ID = "voice12345";
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 401 })));
    const out = await ttsProvider()!.speak("x", "bn-BD");
    expect(out).toEqual({ ok: false, error: "http_401" });
    vi.unstubAllGlobals();
  });
});
