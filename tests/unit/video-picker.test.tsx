import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import VideoPicker, { SHRINK_OFFER } from "@/components/report/VideoPicker";
import { ToastProvider } from "@/components/ui/Toast";
import { dict } from "@/lib/i18n";
import type { CheckedVideo } from "@/lib/video-client";
import { SHRINK_OFFER_BYTES } from "@/lib/video-shrink";
import { tinyMp4 } from "../helpers/tiny-video";

const shrinkVideo = vi.fn();
vi.mock("@/lib/video-shrink", async (orig) => ({ ...(await orig<typeof import("@/lib/video-shrink")>()), shrinkVideo: (...a: unknown[]) => shrinkVideo(...a) }));

const t = dict.bn;
function Host({ onVideo }: { onVideo?: (v: CheckedVideo | null) => void }) {
  const [video, setVideo] = useState<CheckedVideo | null>(null);
  const [consent, setConsent] = useState(false);
  return <ToastProvider><VideoPicker t={t} lang="bn" video={video} consent={consent} onVideo={(v) => { setVideo(v); onVideo?.(v); }} onConsent={setConsent} /></ToastProvider>;
}
const fileOfSize = (bytes: number, data: Uint8Array = tinyMp4()) => { const f = new File([data as unknown as BlobPart], "big.mp4", { type: "video/mp4" }); Object.defineProperty(f, "size", { value: bytes }); return f; };
const video = (c: HTMLElement) => c.querySelector('input[accept*="video/mp4"]') as HTMLInputElement;

/** What a phone browser that can record and make smaller looks like. */
function canRecord() {
  vi.stubGlobal("MediaRecorder", class { static isTypeSupported() { return true; } });
  Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: vi.fn() }, configurable: true });
  Object.defineProperty(HTMLCanvasElement.prototype, "captureStream", { value: () => ({}), configurable: true });
}
afterEach(() => { vi.unstubAllGlobals(); delete (HTMLCanvasElement.prototype as unknown as Record<string, unknown>).captureStream; Object.defineProperty(navigator, "mediaDevices", { value: undefined, configurable: true }); shrinkVideo.mockReset(); });

describe("VideoPicker (NT-V2)", () => {
  it("the size at which 'make smaller' is offered is the same here and in the shrink code", () => { expect(SHRINK_OFFER).toBe(SHRINK_OFFER_BYTES); });

  it("a browser that cannot record offers the phone's camera app instead, as a file input that opens the rear camera", () => {
    const { container } = render(<Host />);
    expect(screen.queryByRole("button", { name: new RegExp(t.vpRecord) })).toBeNull();
    expect(screen.getByRole("button", { name: new RegExp(t.vpCamera) })).toBeInTheDocument();
    const cam = container.querySelector('input[capture="environment"]') as HTMLInputElement;
    expect(cam).toBeTruthy();
    expect(cam.accept).toBe("video/*");
    // the two original buttons are still there, each once
    expect(screen.getAllByRole("button", { name: t.vdAdd })).toHaveLength(1);
  });

  it("a browser that can record offers 'record now' beside 'add a video', and opens the recorder with the data estimate", async () => {
    canRecord();
    render(<Host />);
    const rec = await screen.findByRole("button", { name: new RegExp(t.vpRecord) });
    expect(screen.queryByRole("button", { name: new RegExp(t.vpCamera) })).toBeNull();
    expect(screen.getByRole("button", { name: t.vdAdd })).toBeInTheDocument();
    await userEvent.setup().click(rec);
    expect(await screen.findByText(t.vpRecordLead)).toBeInTheDocument();
    // sound is off until the person turns it on, and the estimate and the limit are said before recording
    expect(screen.getByRole("checkbox", { name: t.vpWithSound })).not.toBeChecked();
    expect(screen.getByText(/৪\.৫/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.vpStart })).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: t.vpCancel }));
    await waitFor(() => expect(screen.queryByText(t.vpRecordLead)).toBeNull());
  });

  it("a file over the limit is refused with the size message when the phone cannot make it smaller", async () => {
    const { container } = render(<Host />);
    await userEvent.setup().upload(video(container), fileOfSize(60_000_000));
    expect(await screen.findByRole("alert")).toHaveTextContent(t.vdErrSize.replace("{mb}", "৫০"));
    expect(screen.queryByRole("button", { name: t.vpShrink })).toBeNull();
  });

  it("a file over the limit gets the 'make smaller' offer instead, and the smaller copy is what is chosen; the original is left alone", async () => {
    canRecord();
    const original = fileOfSize(60_000_000);
    shrinkVideo.mockImplementation(async (_f: Blob, o: { onProgress: (x: number) => void }) => { o.onProgress(0.4); return { blob: new Blob([tinyMp4() as unknown as BlobPart], { type: "video/mp4" }), mime: "video/mp4", seconds: 20, withAudio: true }; });
    const chosen = vi.fn();
    const { container } = render(<Host onVideo={chosen} />);
    await screen.findByRole("button", { name: new RegExp(t.vpRecord) });
    const user = userEvent.setup();
    await user.upload(video(container), original);
    expect(await screen.findByText(t.vpShrinkMust.replace("{max}", "৫০"))).toBeInTheDocument();
    expect(chosen).not.toHaveBeenCalled();
    expect(screen.getByText(t.vpShrinkNote)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: t.vpShrink }));
    await waitFor(() => expect(chosen).toHaveBeenCalledTimes(1));
    expect(chosen.mock.calls[0][0]).toMatchObject({ mime: "video/mp4", seconds: 20 });
    expect(chosen.mock.calls[0][0].file).not.toBe(original);
    expect(shrinkVideo).toHaveBeenCalledWith(original, expect.objectContaining({ withAudio: true }));
    expect(screen.queryByRole("button", { name: t.vpShrink })).toBeNull();
    expect(screen.getByText(/ছোট করা হয়েছে/)).toBeInTheDocument();
    // the consent area says a smaller copy is sent and the original stays on the phone
    expect(screen.getByText(t.vpSmallerCopy)).toBeInTheDocument();
  });

  it("shrinking can be stopped, and a failure says so without removing the original choice", async () => {
    canRecord();
    shrinkVideo.mockImplementation((_f: Blob, o: { signal: AbortSignal; onProgress: (x: number) => void }) => new Promise((_res, rej) => { o.onProgress(0.2); o.signal.addEventListener("abort", () => rej(Object.assign(new Error("c"), { failure: "cancelled" }))); }));
    const { container } = render(<Host />);
    await screen.findByRole("button", { name: new RegExp(t.vpRecord) });
    const user = userEvent.setup();
    await user.upload(video(container), fileOfSize(60_000_000));
    await user.click(await screen.findByRole("button", { name: t.vpShrink }));
    expect(await screen.findByRole("button", { name: t.vpShrinkStop })).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("value", "20");
    await user.click(screen.getByRole("button", { name: t.vpShrinkStop }));
    expect(await screen.findByRole("button", { name: t.vpShrink })).toBeInTheDocument();   // back to the offer: nothing was chosen, nothing lost
    shrinkVideo.mockRejectedValue(Object.assign(new Error("s"), { failure: "stalled" }));
    await user.click(screen.getByRole("button", { name: t.vpShrink }));
    expect(await screen.findByRole("alert")).toHaveTextContent(t.vpShrinkStalled);
    expect(screen.getByRole("button", { name: t.vpShrink })).toBeInTheDocument();           // can try again
  });
});
