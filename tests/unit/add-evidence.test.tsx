import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import AddEvidence from "@/components/issue/AddEvidence";
import { ToastProvider } from "@/components/ui/Toast";
import { dict } from "@/lib/i18n";

vi.mock("@/lib/video-client", async (orig) => {
  const m = await orig<typeof import("@/lib/video-client")>();
  return { ...m, checkVideo: async (file: File) => ({ video: { file, mime: "video/mp4", seconds: 9 } }) };
});
const sendVideoNow = vi.fn();
vi.mock("@/lib/video-send", () => ({ sendVideoNow: (...a: unknown[]) => sendVideoNow(...a), browserEnv: () => ({ store: null }), newVideoKey: () => "key-1" }));

const t = dict.bn;
afterEach(() => { vi.unstubAllGlobals(); sendVideoNow.mockReset(); });
const answer = (status: number) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(status === 200 ? { data: { since: null, roles: [] } } : { code: "forbidden" }), { status })));
const ui = (signedIn = true) => render(<ToastProvider><AddEvidence refId="JK-1" signedIn={signedIn} /></ToastProvider>);

describe("AddEvidence: a video added later, for the reporter only (NT-V2)", () => {
  it("draws nothing for someone who is not signed in, and asks nothing", () => {
    const f = vi.fn(); vi.stubGlobal("fetch", f);
    ui(false);
    expect(screen.queryByText(t.vpAddTitle)).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });
  it("draws nothing when the server says this is not the person's own report", async () => {
    answer(403);
    ui();
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByText(t.vpAddTitle)).toBeNull();
  });
  it("for the reporter: the picker, the consent line, and a send button that appears once a video is chosen", async () => {
    answer(200);
    const { container } = ui();
    expect(await screen.findByText(t.vpAddTitle)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t.vpSendNow })).toBeNull();
    const user = userEvent.setup();
    await user.upload(container.querySelector('input[accept*="video/mp4"]') as HTMLInputElement, new File([new Uint8Array(3000)], "v.mp4", { type: "video/mp4" }));
    // without the consent tick nothing is sent
    await user.click(await screen.findByRole("button", { name: t.vpSendNow }));
    expect(sendVideoNow).not.toHaveBeenCalled();
    expect(await screen.findByText(t.vdNeedConsent)).toBeInTheDocument();
    sendVideoNow.mockResolvedValue({ kind: "sent" });
    await user.click(screen.getByRole("checkbox", { name: t.vdConsent }));
    await user.click(screen.getByRole("button", { name: t.vpSendNow }));
    await waitFor(() => expect(sendVideoNow).toHaveBeenCalledWith("JK-1", expect.objectContaining({ seconds: 9 }), "key-1", expect.anything(), expect.anything()));
    expect(await screen.findByText(t.vpSent)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t.vpSendNow })).toBeNull();     // sent: the choice is cleared
  });
  it("a video kept for later says so and clears the choice; a refusal keeps it so the person can read why", async () => {
    answer(200);
    const { container } = ui();
    await screen.findByText(t.vpAddTitle);
    const user = userEvent.setup();
    const pick = async () => { await user.upload(container.querySelector('input[accept*="video/mp4"]') as HTMLInputElement, new File([new Uint8Array(3000)], "v.mp4", { type: "video/mp4" })); await user.click(await screen.findByRole("checkbox", { name: t.vdConsent })); };
    sendVideoNow.mockResolvedValueOnce({ kind: "queued" });
    await pick(); await user.click(screen.getByRole("button", { name: t.vpSendNow }));
    expect(await screen.findByText(t.vpQueuedLater)).toBeInTheDocument();
    sendVideoNow.mockResolvedValueOnce({ kind: "refused", reason: "daily_limit" });
    await pick(); await user.click(screen.getByRole("button", { name: t.vpSendNow }));
    expect(await screen.findByText(t.vpDailyLimit)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.vpSendNow })).toBeInTheDocument();
  });
});
