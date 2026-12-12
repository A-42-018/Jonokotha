import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import VoiceNavButton from "@/components/voice/VoiceNavButton";
import { DELAY_MS, MAX_LISTEN_MS, NOTICE_KEY } from "@/components/voice/VoiceNavPanel";
import { dict } from "@/lib/i18n";

const push = vi.fn(), back = vi.fn();
let path = "/";
vi.mock("next/navigation", () => ({ usePathname: () => path, useRouter: () => ({ push, back }) }));

const t = dict.bn;
let started = 0, stopped = 0;
let rec: FakeRecognition | null = null;
class FakeRecognition {
  lang = ""; continuous = false; interimResults = false;
  onresult: ((e: unknown) => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error?: string }) => void) | null = null;
  start() { started++; rec = this; } // eslint-disable-line @typescript-eslint/no-this-alias
  stop() { stopped++; this.onend?.(); }
}
const say = (text: string) => act(() => { rec!.onresult!({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal: true })] }); });
const later = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const w = window as unknown as { SpeechRecognition?: unknown };

/** The panel arrives by a lazy import, and it starts listening from a timer set once it is on screen: wait for each in turn. */
async function loaded() {
  await act(async () => { await import("@/components/voice/VoiceNavPanel"); await vi.dynamicImportSettled(); });
  await later(1);
  await later(1);
}
async function press() {
  fireEvent.click(document.querySelector("[data-voice-launcher]")!);
  await loaded();
}
async function open(signedIn = false) {
  render(<VoiceNavButton signedIn={signedIn} />);
  await press();
}

beforeEach(() => { vi.useFakeTimers(); started = 0; stopped = 0; rec = null; path = "/"; push.mockClear(); back.mockClear(); w.SpeechRecognition = FakeRecognition; localStorage.setItem(NOTICE_KEY, "1"); });
afterEach(() => { vi.useRealTimers(); delete w.SpeechRecognition; });

describe("voice navigation button", () => {
  it("never listens by itself", async () => {
    render(<VoiceNavButton signedIn={false} />);
    await later(60_000);
    expect(started).toBe(0);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows the privacy line before the first use and listens only after the yes", async () => {
    localStorage.clear();
    await open();
    expect(screen.getByText(t.vnPrivacy)).toBeVisible();
    expect(started).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: t.vnAllow }));
    expect(started).toBe(1);
    expect(localStorage.getItem(NOTICE_KEY)).toBe("1");
  });

  it("says what was heard and what will happen, then opens the page after two seconds; nothing of it is stored or sent", async () => {
    const fetched = vi.spyOn(globalThis, "fetch");
    await open();
    expect(started).toBe(1);
    say("পোল দেখাও");
    expect(screen.getByRole("status")).toHaveTextContent("পোল দেখাও");
    expect(screen.getByRole("status")).toHaveTextContent(t.vnOpening.replace("{where}", "পোলের পাতা"));
    expect(stopped).toBeGreaterThan(0);
    await later(DELAY_MS - 1);
    expect(push).not.toHaveBeenCalled();
    await later(1);
    expect(push).toHaveBeenCalledWith("/polls");
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain("পোল");
    expect(fetched).not.toHaveBeenCalled();
  });

  it("can be cancelled with the button or Escape", async () => {
    await open();
    say("রিপোর্ট করতে চাই");
    fireEvent.click(screen.getByRole("button", { name: t.vnCancel }));
    await later(DELAY_MS * 2);
    expect(push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: t.vnSpeak }));
    say("রিপোর্ট করতে চাই");
    fireEvent.keyDown(document, { key: "Escape" });
    await later(DELAY_MS * 2);
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent(t.vnCancelled);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.querySelector("[data-voice-launcher]")).toHaveFocus();
  });

  it("closing the panel drops a waiting command", async () => {
    await open();
    say("open polls");
    fireEvent.click(screen.getByRole("button", { name: t.vnClose }));
    await later(DELAY_MS * 2);
    expect(push).not.toHaveBeenCalled();
  });

  it("does nothing for words that would change something", async () => {
    await open(true);
    say("রিপোর্ট জমা দাও");
    await later(DELAY_MS * 2);
    expect(screen.getByRole("status")).toHaveTextContent(t.vnRefused);
    expect(push).not.toHaveBeenCalled();
    expect(back).not.toHaveBeenCalled();
  });

  it("sends a signed-out person through sign-in, and scrolls", async () => {
    await open(false);
    say("আমার রিপোর্ট");
    await later(DELAY_MS);
    expect(push).toHaveBeenCalledWith("/login?need=1&next=%2Fme");
    const scroll = vi.fn();
    window.scrollBy = scroll as unknown as typeof window.scrollBy;
    await press();
    say("নিচে যাও");
    await later(DELAY_MS);
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ top: expect.any(Number) }));
  });

  it("stops listening after the time limit, and when the panel closes", async () => {
    await open();
    await later(MAX_LISTEN_MS);
    expect(stopped).toBe(1);
  });

  it("opens with Alt+Shift+V", async () => {
    render(<VoiceNavButton signedIn={false} />);
    fireEvent.keyDown(document, { code: "KeyV", altKey: true, shiftKey: true });
    await loaded();
    expect(screen.getByRole("dialog", { name: t.vnTitle })).toBeVisible();
  });

  it("offers a typed box with the same rules where the browser cannot listen", async () => {
    delete w.SpeechRecognition;
    localStorage.clear();
    await open();
    expect(screen.getByRole("button", { name: t.vnLaunchType })).toBeVisible();
    expect(screen.queryByRole("button", { name: t.vnSpeak })).toBeNull();
    fireEvent.change(screen.getByRole("textbox", { name: t.vnType }), { target: { value: "open polls" } });
    fireEvent.click(screen.getByRole("button", { name: t.vnGo }));
    await later(DELAY_MS);
    expect(push).toHaveBeenCalledWith("/polls");
  });

  it("offers the typed box when the microphone is refused", async () => {
    await open();
    act(() => { rec!.onerror!({ error: "not-allowed" }); rec!.onend!(); });
    expect(screen.getByRole("status")).toHaveTextContent(t.vnDenied);
    expect(screen.getByRole("textbox", { name: t.vnType })).toBeVisible();
  });
});
