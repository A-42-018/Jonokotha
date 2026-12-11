import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import EvidenceStep from "@/components/report/EvidenceStep";
import { ToastProvider } from "@/components/ui/Toast";
import { dict } from "@/lib/i18n";
import { MAX_VIDEO_BYTES as SERVER_BYTES, MAX_VIDEO_SECONDS as SERVER_SECONDS, sniffVideoType } from "@/lib/video";
import { checkVideo, MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS, sniffVideo, uploadVideo } from "@/lib/video-client";

const t = dict.bn;
const head = (...b: number[]) => { const a = new Uint8Array(2000); a.set(b); return a; };
const MP4 = head(0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d);
const MOV = head(0, 0, 0, 20, 0x66, 0x74, 0x79, 0x70, 0x71, 0x74, 0x20, 0x20);
const WEBM = head(0x1a, 0x45, 0xdf, 0xa3);
const file = (bytes: Uint8Array, name = "v.mp4") => new File([bytes as unknown as BlobPart], name, { type: "video/mp4" });
afterEach(() => vi.unstubAllGlobals());

describe("video limits and checks (WP 17a)", () => {
  it("the phone's limits equal the server's, and the type check agrees with the server's", () => {
    expect(MAX_VIDEO_BYTES).toBe(SERVER_BYTES);
    expect(MAX_VIDEO_SECONDS).toBe(SERVER_SECONDS);
    for (const h of [MP4, MOV, WEBM, head(1, 2, 3, 4)]) expect(sniffVideo(h.subarray(0, 12))).toBe(sniffVideoType(h.subarray(0, 12)));
  });
  it("accepts a real video, and says which limit was broken otherwise", async () => {
    const ok = await checkVideo(file(MP4), async () => 12.4);
    expect(ok).toMatchObject({ video: { mime: "video/mp4", seconds: 12 } });
    expect(await checkVideo(file(MOV), async () => 5)).toMatchObject({ video: { mime: "video/quicktime" } });
    expect(await checkVideo(file(WEBM), async () => 5)).toMatchObject({ video: { mime: "video/webm" } });
    expect(await checkVideo(file(MP4), async () => MAX_VIDEO_SECONDS + 1)).toEqual({ problem: "long" });
    expect(await checkVideo(file(MP4), async () => MAX_VIDEO_SECONDS)).toHaveProperty("video");
    expect(await checkVideo(file(head(9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9)), async () => 5)).toEqual({ problem: "type" });
    const big = { size: MAX_VIDEO_BYTES + 1, slice: () => new Blob([]) } as unknown as File;
    expect(await checkVideo(big, async () => 5)).toEqual({ problem: "size" });
    expect(await checkVideo(file(MP4), async () => { throw new Error("x"); })).toEqual({ problem: "unreadable" });
  });
  it("sends the video in three steps: slot, straight to storage, then the server's check", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      calls.push(`${init?.method ?? "GET"} ${url}`);
      if (url === "/api/v1/issues/JK-1/video") return new Response(JSON.stringify({ data: { id: "m1", upload: { signed_url: "https://storage.test/up?token=t" } } }), { status: 201 });
      if (url.startsWith("https://storage.test")) return new Response("{}", { status: 200 });
      return new Response(JSON.stringify({ data: { id: "m1", status: "ready" } }), { status: 200 });
    }));
    const r = await checkVideo(file(MP4), async () => 20);
    if (!("video" in r)) throw new Error("expected a video");
    await uploadVideo("JK-1", r.video, "road", fetch, async () => null);
    expect(calls).toEqual(["POST /api/v1/issues/JK-1/video", "PUT https://storage.test/up?token=t", "POST /api/v1/issues/JK-1/video/m1/complete"]);
  });
  it("a failed storage upload throws, so the form can say the video did not go", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (url.startsWith("/api/v1") ? new Response(JSON.stringify({ data: { id: "m1", upload: { signed_url: "https://storage.test/up" } } }), { status: 201 }) : new Response("no", { status: 500 }))));
    const r = await checkVideo(file(MP4), async () => 20);
    if (!("video" in r)) throw new Error("expected a video");
    await expect(uploadVideo("JK-1", r.video, "", fetch, async () => null)).rejects.toBeTruthy();
  });
});

describe("EvidenceStep with the video picker", () => {
  it("offers a video button and, once a video is chosen, asks for consent and says who sees it and that retention is not decided", async () => {
    const video = { file: file(MP4), mime: "video/mp4", seconds: 20 };
    const onVideoConsent = vi.fn();
    const { rerender } = render(<ToastProvider><EvidenceStep t={t} lang="bn" photos={[]} onChange={() => {}} video={null} videoConsent={false} onVideo={() => {}} onVideoConsent={onVideoConsent} /></ToastProvider>);
    expect(screen.getByRole("button", { name: t.vdAdd })).toBeInTheDocument();
    expect(screen.queryByText(t.rxVideoBody)).toBeNull();
    expect(screen.queryByText(t.vdConsent)).toBeNull();
    rerender(<ToastProvider><EvidenceStep t={t} lang="bn" photos={[]} onChange={() => {}} video={video} videoConsent={false} onVideo={() => {}} onVideoConsent={onVideoConsent} /></ToastProvider>);
    expect(screen.getByText(t.vdVisibility)).toBeInTheDocument();
    expect(screen.getByText(t.vdRetention)).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("checkbox"));
    expect(onVideoConsent).toHaveBeenCalledWith(true);
  });
  it("a long or wrong file is refused on the phone with a plain message and nothing is chosen", async () => {
    const onVideo = vi.fn();
    const { container } = render(<ToastProvider><EvidenceStep t={t} lang="bn" photos={[]} onChange={() => {}} video={null} videoConsent={false} onVideo={onVideo} onVideoConsent={() => {}} /></ToastProvider>);
    const input = container.querySelector('input[accept*="video"]') as HTMLInputElement;
    await userEvent.setup().upload(input, new File([head(7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7)], "x.mp4", { type: "video/mp4" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(t.vdErrType));
    expect(onVideo).not.toHaveBeenCalled();
  });
});
