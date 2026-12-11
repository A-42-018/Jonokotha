import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import MediaReview from "@/components/office/MediaReview";
import { dict } from "@/lib/i18n";

vi.mock("@/components/ReportContent", () => ({ default: () => null }));
const t = dict.bn;
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const media = [{ id: "v1", type: "video", url: "https://x.test/v.mp4", poster_url: null, duration_seconds: 12, bytes: 5_000_000, mime_type: "video/mp4", has_audio: true, caption: null, width: null, height: null, visibility: "private", moderation_status: "pending" }];
afterEach(() => vi.unstubAllGlobals());

describe("MediaReview on the office case page (E5, E6)", () => {
  it("lists media with status chips and an empty state", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(200, { data: [] })));
    render(<MediaReview cref="JK-1" />);
    expect(await screen.findByText(t.omdEmpty)).toBeInTheDocument();
  });
  it("approving a video for everyone needs all four ticks, and sends the checklist", async () => {
    const f = vi.fn(async (url: string, init?: RequestInit) => (init?.method === "POST" ? json(200, { data: { id: "v1" } }) : json(200, { data: media })));
    vi.stubGlobal("fetch", f);
    render(<MediaReview cref="JK-1" />);
    expect(await screen.findByText(t.omdChecklistTitle)).toBeInTheDocument();
    expect(screen.getByText(t.omdPending)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: t.omdApprovePublic }));
    expect(screen.getByText(t.omdNeedsChecklist)).toBeInTheDocument();
    expect(f.mock.calls.filter((c) => c[1]?.method === "POST")).toHaveLength(0);
    for (const box of screen.getAllByRole("checkbox")) await userEvent.click(box);
    await userEvent.click(screen.getByRole("button", { name: t.omdApprovePublic }));
    await waitFor(() => expect(f.mock.calls.some((c) => c[1]?.method === "POST")).toBe(true));
    const post = f.mock.calls.find((c) => c[1]?.method === "POST")!;
    expect(String(post[0])).toBe("/api/v1/office/issues/JK-1/media/v1");
    expect(JSON.parse(String(post[1]!.body))).toEqual({ visibility: "public", status: "approved", checklist: { no_bystanders: true, no_children: true, no_plates: true, sound_ok: true } });
  });
  it("shows the refusal when the server will not approve", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init?: RequestInit) => (init?.method === "POST" ? json(409, { code: "rule_not_met", message: "x" }) : json(200, { data: media }))));
    render(<MediaReview cref="JK-1" />);
    await userEvent.click(await screen.findByRole("button", { name: t.omdApproveOffice }));
    expect(await screen.findByText(t.omdFailed)).toBeInTheDocument();
  });
});
