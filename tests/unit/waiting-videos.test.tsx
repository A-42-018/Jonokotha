import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WaitingVideos from "@/components/offline/WaitingVideos";
import QueuedReports from "@/components/offline/QueuedReports";
import { ToastProvider } from "@/components/ui/Toast";
import { dict } from "@/lib/i18n";
import { QUEUE_KEY } from "@/lib/offline-queue";
import type { QueuedVideo } from "@/lib/media-queue";

const vid = (over: Partial<QueuedVideo> = {}): QueuedVideo => ({ id: "v1", ref: "JK-5", blob: new Blob([new Uint8Array(10)]), mime: "video/mp4", seconds: 20, caption: "", createdAt: "2026-01-01T00:00:00Z", attempts: 0, state: "waiting", ...over });
const listWaitingVideos = vi.fn(); const flushVideos = vi.fn(); const discardVideo = vi.fn(); const retryVideo = vi.fn();
vi.mock("@/lib/video-send", () => ({ listWaitingVideos: (...a: unknown[]) => listWaitingVideos(...a), flushVideos: (...a: unknown[]) => flushVideos(...a), discardVideo: (...a: unknown[]) => discardVideo(...a), retryVideo: (...a: unknown[]) => retryVideo(...a), browserEnv: () => ({ store: null }) }));

const t = dict.bn;
const ui = (node: React.ReactNode) => <ToastProvider>{node}</ToastProvider>;
const waiting = () => localStorage.setItem("jonokotha:media-waiting", "1");
beforeEach(() => { localStorage.clear(); for (const f of [listWaitingVideos, flushVideos, discardVideo, retryVideo]) f.mockReset(); Object.defineProperty(navigator, "onLine", { value: true, configurable: true }); });
afterEach(() => localStorage.clear());

describe("videos waiting on the phone (NT-V2)", () => {
  it("draws nothing, and loads no video code, unless the phone says one may be waiting", async () => {
    render(ui(<WaitingVideos />));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText(t.vpWaitingTitle)).toBeNull();
    expect(listWaitingVideos).not.toHaveBeenCalled();
  });
  it("lists a video with its issue reference and length, and one saved before its report went", async () => {
    waiting(); listWaitingVideos.mockResolvedValue([vid(), vid({ id: "v2", ref: null, seconds: 8 })]);
    render(ui(<WaitingVideos />));
    expect(await screen.findByText(t.vpWaitingItem.replace("{sec}", "২০").replace("{ref}", "JK-5"))).toBeInTheDocument();
    expect(screen.getByText(t.vpWaitingReport.replace("{sec}", "৮"))).toBeInTheDocument();
    // a video with no report yet cannot be sent by hand
    expect(screen.getAllByRole("button", { name: t.vpSendNow })).toHaveLength(1);
  });
  it("'send now' sends only that video by hand and says so; the list is read again afterwards", async () => {
    waiting(); listWaitingVideos.mockResolvedValueOnce([vid()]).mockResolvedValue([]);
    flushVideos.mockResolvedValue({ sent: ["v1"], refused: [], stoppedAt: null });
    render(ui(<WaitingVideos />));
    await userEvent.setup().click(await screen.findByRole("button", { name: t.vpSendNow }));
    await waitFor(() => expect(flushVideos).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ only: "v1", manual: true })));
    expect(await screen.findByText(t.vpSent)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(t.vpWaitingTitle)).toBeNull());
  });
  it("offline, 'send now' only says it is still offline", async () => {
    waiting(); listWaitingVideos.mockResolvedValue([vid()]); Object.defineProperty(navigator, "onLine", { value: false, configurable: true });
    render(ui(<WaitingVideos />));
    await userEvent.setup().click(await screen.findByRole("button", { name: t.vpSendNow }));
    expect(await screen.findByText(t.qStillOffline)).toBeInTheDocument();
    expect(flushVideos).not.toHaveBeenCalled();
  });
  it("a refused video says why and can be tried again or discarded; the daily limit has its own words", async () => {
    waiting(); listWaitingVideos.mockResolvedValue([vid({ state: "rejected", reason: "daily_limit" }), vid({ id: "v3", state: "rejected", reason: "type" })]);
    render(ui(<WaitingVideos />));
    expect(await screen.findByText(t.vpDailyLimit)).toBeInTheDocument();
    expect(screen.getByText(t.vpWaitingRefused)).toBeInTheDocument();
    flushVideos.mockResolvedValue({ sent: [], refused: [{ id: "v1", reason: "daily_limit" }], stoppedAt: null });
    await userEvent.setup().click(screen.getAllByRole("button", { name: t.vpRetry })[0]);
    await waitFor(() => expect(retryVideo).toHaveBeenCalledWith("v1", expect.anything()));
  });
  it("discarding removes the video", async () => {
    waiting(); listWaitingVideos.mockResolvedValue([vid()]);
    render(ui(<WaitingVideos />));
    await userEvent.setup().click(await screen.findByRole("button", { name: t.vpDiscard }));
    await waitFor(() => expect(discardVideo).toHaveBeenCalledWith("v1", expect.anything()));
  });
  it("a queued report says a video goes with it, and discarding the report drops the video too", async () => {
    waiting(); listWaitingVideos.mockResolvedValue([]);
    localStorage.setItem(QUEUE_KEY, JSON.stringify([{ id: "q1", title: "রাস্তায় গর্ত", body: {}, queuedAt: "2026-01-01T00:00:00Z", state: "queued", video: { seconds: 12, bytes: 4000 } }]));
    render(ui(<QueuedReports />));
    expect(await screen.findByText(t.vpWithVideo.replace("{sec}", "১২"))).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: t.qDiscard }));
    await user.click(await screen.findByRole("button", { name: t.qDiscardYes }));
    await waitFor(() => expect(discardVideo).toHaveBeenCalledWith("q1", expect.anything()));
    expect(JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]")).toEqual([]);
  });
});
