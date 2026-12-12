import { z } from "zod";
import { ApiError, parse, type Ctx, type Result } from "./api";
import { stripHidden } from "./ai/sanitize";
import { redactPii } from "./pii";

/**
 * Read-aloud (B7.12; masterplan §19.6). Bangla text-to-speech through a provider that returns audio for a text, configured by environment
 * (TTS_API_URL, TTS_API_KEY, optional TTS_VOICE). With no provider configured the route says so and names the fallback the app should use:
 * the browser's own speech synthesis with lang "bn-BD". Text is redacted of phone numbers, emails and ID numbers before it leaves the server,
 * is limited to 1200 characters, and is never stored. Not exercised against a live provider (needs an account and a chosen Bangla voice).
 */
export interface TtsProvider { speak(text: string, lang: string): Promise<{ ok: true; audio: Uint8Array; contentType: string } | { ok: false; error: string }> }
let override: TtsProvider | null | undefined;
export const setTtsProviderForTests = (p: TtsProvider | null | undefined) => { override = p; };
export const MAX_TTS_CHARS = 1200;

/** Daily character cap for the outside speech provider (cost limit), counted per server instance. TTS_DAILY_CHARS, default 20000. At the cap the route answers "unavailable" and the app uses the phone's own voice. */
const dailyCap = () => Number(process.env.TTS_DAILY_CHARS) || 20000;
let capDay = "", capUsed = 0;
export const resetTtsCapForTests = () => { capDay = ""; capUsed = 0; };

export interface ElevenLabsConfig { key: string; voice: string; model: string }
/**
 * The one place that reads the ElevenLabs settings and checks the voice id. Read-aloud (this file) and Dadu's server voice (helper/azure-speech.ts) both use it.
 * The model is chosen by setting (ELEVENLABS_MODEL, default eleven_v3), because only a model that lists Bangla should be used; the real Bangla quality has to be
 * listened to on phones by a native speaker (WP 13) before the app claims it. The key and voice id never leave the server.
 */
export function elevenLabsConfig(): ElevenLabsConfig | null {
  const key = process.env.ELEVENLABS_API_KEY, voice = process.env.ELEVENLABS_VOICE_ID;
  if (!key || !voice || !/^[A-Za-z0-9_-]{6,64}$/.test(voice)) return null;
  return { key, voice, model: process.env.ELEVENLABS_MODEL || "eleven_v3" };
}
/** One text-to-speech call. `fetcher` and `timeoutMs` let callers (and tests) choose; the error is a short code, never the response body. */
export async function elevenLabsSpeak(text: string, cfg: ElevenLabsConfig, fetcher: typeof fetch = fetch, timeoutMs = 15_000): ReturnType<TtsProvider["speak"]> {
  try {
    const res = await fetcher(`https://api.elevenlabs.io/v1/text-to-speech/${cfg.voice}`, { method: "POST", headers: { "content-type": "application/json", accept: "audio/mpeg", "xi-api-key": cfg.key }, body: JSON.stringify({ text, model_id: cfg.model }), signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return { ok: false, error: `http_${res.status}` };
    return { ok: true, audio: new Uint8Array(await res.arrayBuffer()), contentType: res.headers.get("content-type") ?? "audio/mpeg" };
  } catch (e) { return { ok: false, error: (e as Error)?.name ?? "error" }; }
}

export function ttsProvider(): TtsProvider | null {
  if (override !== undefined) return override;
  // ElevenLabs (WP 17e): used when its key and a voice id are set (see elevenLabsConfig).
  const el = elevenLabsConfig();
  if (el) return { speak: (text) => elevenLabsSpeak(text, el) };
  const url = process.env.TTS_API_URL, key = process.env.TTS_API_KEY;
  if (!url || !key || !/^https:\/\//.test(url)) return null;
  return { async speak(text, lang) {
    try {
      const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${key}` }, body: JSON.stringify({ text, lang, voice: process.env.TTS_VOICE ?? undefined, format: "mp3" }), signal: AbortSignal.timeout(15_000) });
      if (!res.ok) return { ok: false, error: `http_${res.status}` };
      return { ok: true, audio: new Uint8Array(await res.arrayBuffer()), contentType: res.headers.get("content-type") ?? "audio/mpeg" };
    } catch (e) { return { ok: false, error: (e as Error)?.name ?? "error" }; }
  } };
}

export async function ttsConfig(): Promise<Result> {
  const p = ttsProvider();
  return { data: { available: !!p, external: !!p, lang: "bn-BD", max_chars: MAX_TTS_CHARS, fallback: "browser_speech_synthesis",
    note: p ? "Audio is generated on the server for the text you send." : "No speech provider is configured: use the browser's speech synthesis with lang bn-BD." } };
}

export async function speak(c: Ctx): Promise<Result> {
  const b = parse(z.strictObject({ text: z.string().trim().min(1).max(MAX_TTS_CHARS), lang: z.enum(["bn-BD", "en-US"]).default("bn-BD") }), c.body);
  const p = ttsProvider();
  if (!p) throw new ApiError("unavailable", "No speech provider is configured. Use the browser's speech synthesis (lang bn-BD).", { _: "tts_not_configured" });
  const text = redactPii(stripHidden(b.text)).text;
  const today = new Date().toISOString().slice(0, 10);
  if (today !== capDay) { capDay = today; capUsed = 0; }
  if (capUsed + text.length > dailyCap()) throw new ApiError("unavailable", "The daily limit of the speech provider is used up. Use the browser's speech synthesis.", { _: "tts_daily_cap" });
  const out = await p.speak(text, b.lang);
  if (out.ok) capUsed += text.length;
  if (!out.ok) throw new ApiError("unavailable", "The speech provider did not answer. Try again, or use the browser's speech synthesis.", { _: "tts_failed" });
  return { raw: { body: out.audio as unknown as BodyInit, contentType: out.contentType } };
}
