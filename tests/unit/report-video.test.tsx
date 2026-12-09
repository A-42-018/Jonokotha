import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ReportForm from "@/components/ReportForm";
import { ToastProvider } from "@/components/ui/Toast";
import { dict } from "@/lib/i18n";
import { DRAFT_KEY } from "@/lib/report";
import { QUEUE_KEY, type QueuedReport } from "@/lib/offline-queue";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/report" }));
// The file checks need a real browser (they read the video's length); here a chosen file is accepted as a 12 second video.
vi.mock("@/lib/video-client", async (orig) => {
  const m = await orig<typeof import("@/lib/video-client")>();
  return { ...m, checkVideo: async (file: File) => ({ video: { file, mime: "video/mp4", seconds: 12 } }) };
});
const sendVideoNow = vi.fn();
const holdVideoForReport = vi.fn();
vi.mock("@/lib/video-send", () => ({ sendVideoNow: (...a: unknown[]) => sendVideoNow(...a), holdVideoForReport: (...a: unknown[]) => holdVideoForReport(...a), browserEnv: () => ({ store: null }) }));

const t = dict.bn;
const draft = (step: number) => localStorage.setItem(DRAFT_KEY, JSON.stringify({
  quick: "", values: { category: "roads", title: "রাস্তায় বড় গর্ত আছে", description: "বাজারের সামনে রাস্তায় বড় একটি গর্ত হয়েছে, গাড়ি যেতে পারছে না।", area: "ওয়ার্ড ৩" }, ai: [], edited: [], step,
}));
const setup = () => render(<ToastProvider><ReportForm t={t} lang="bn" constituencyId="sample" /></ToastProvider>);
const mp4 = () => new File([new Uint8Array(4000)], "v.mp4", { type: "video/mp4" });
const online = (v: boolean) => Object.defineProperty(navigator, "onLine", { value: v, configurable: true });

/** From the evidence step: choose a video, tick the consent line, go to review and send. */
async function chooseAndSend(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole("heading", { level: 2, name: t.stEvidence });
  const input = document.querySelector('input[accept*="video/mp4"]') as HTMLInputElement;
  await user.upload(input, mp4());
  await user.click(await screen.findByRole("checkbox", { name: t.vdConsent }));
  await user.click(screen.getByRole("button", { name: new RegExp(t.wizSteps.review) }));
  await user.click(await screen.findByRole("button", { name: t.submit }));
}

beforeEach(() => { localStorage.clear(); sendVideoNow.mockReset(); holdVideoForReport.mockReset(); });
afterEach(() => { vi.unstubAllGlobals(); online(true); localStorage.clear(); });

describe("the report form and a video (NT-V2)", () => {
  it("review offers to add a photo or video when nothing was added (the quick path skips the evidence step)", async () => {
    draft(4);
    const user = userEvent.setup();
    setup();
    await user.click(await screen.findByRole("button", { name: t.vpReviewAdd }, { timeout: 5000 }));
    expect(await screen.findByRole("heading", { level: 2, name: t.stEvidence }, { timeout: 5000 })).toBeInTheDocument();
  });

  it("the report is sent first; the success screen shows at once and the video goes on there with its progress", async () => {
    draft(3);
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (url === "/api/v1/issues" ? new Response(JSON.stringify({ data: { ref: "JK-9" } }), { status: 201 }) : new Response("{}", { status: 200 }))));
    let release!: () => void;
    sendVideoNow.mockImplementation(async (_ref: string, _v: unknown, _id: string, _env: unknown, o: { onProgress: (a: number, b: number) => void }) => {
      o.onProgress(30, 100);
      await new Promise<void>((r) => { release = r; });
      return { kind: "sent" };
    });
    const user = userEvent.setup();
    setup();
    await chooseAndSend(user);
    // the success screen is already up while the video is still going
    expect(await screen.findByText(t.vpUploadingPct.replace("{pct}", "৩০"))).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { hidden: true })).toBeInTheDocument();
    expect(sendVideoNow).toHaveBeenCalledWith("JK-9", expect.objectContaining({ seconds: 12 }), expect.any(String), expect.anything(), expect.objectContaining({ keepFirst: true }));
    release();
    expect(await screen.findByText(t.vpSent)).toBeInTheDocument();
  });

  it("a video that could not go is said to be kept on the phone; a refusal says why", async () => {
    draft(3);
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (url === "/api/v1/issues" ? new Response(JSON.stringify({ data: { ref: "JK-9" } }), { status: 201 }) : new Response("{}", { status: 200 }))));
    sendVideoNow.mockResolvedValue({ kind: "queued" });
    const user = userEvent.setup();
    const { unmount } = setup();
    await chooseAndSend(user);
    expect(await screen.findByText(t.vpQueuedLater)).toBeInTheDocument();
    unmount();
    localStorage.clear(); draft(3);
    sendVideoNow.mockResolvedValue({ kind: "refused", reason: "daily_limit" });
    setup();
    await chooseAndSend(userEvent.setup());
    expect(await screen.findByText(t.vpDailyLimit)).toBeInTheDocument();
  });

  it("offline: the report and the video are both kept, and the queue records that a video goes with it", async () => {
    draft(3); online(false);
    holdVideoForReport.mockResolvedValue("saved");
    const user = userEvent.setup();
    setup();
    await chooseAndSend(user);
    await waitFor(() => expect(JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]")).toHaveLength(1));
    const [q] = JSON.parse(localStorage.getItem(QUEUE_KEY)!) as QueuedReport[];
    expect(q.video).toEqual({ seconds: 12, bytes: 4000 });
    expect(holdVideoForReport).toHaveBeenCalledWith(q.id, expect.objectContaining({ seconds: 12 }), expect.anything());
    expect(sendVideoNow).not.toHaveBeenCalled();
  });

  it("offline with no room for the video: the report is still kept, without the video, and the person is told", async () => {
    draft(3); online(false);
    holdVideoForReport.mockResolvedValue("no_room");
    const user = userEvent.setup();
    setup();
    await chooseAndSend(user);
    await waitFor(() => expect(JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]")).toHaveLength(1));
    expect((JSON.parse(localStorage.getItem(QUEUE_KEY)!) as QueuedReport[])[0].video).toBeUndefined();
    expect(await screen.findByText(t.vpVideoNotSaved)).toBeInTheDocument();
  });
});
