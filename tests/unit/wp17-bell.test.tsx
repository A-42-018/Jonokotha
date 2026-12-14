import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import NotificationBell from "@/components/ui/NotificationBell";
import { FEATURES } from "@/lib/capability";
import { POLL_MS } from "@/lib/live";
import { json, stub } from "./helpers-r11";

// WP 17 (f): the bell's two paths. Polling is the live one (the `realtime` flag is "planned"); the Realtime path is tested here with a fake client only.
const rt = vi.hoisted(() => ({ on: false, statusCb: undefined as ((s: string) => void) | undefined, changeCb: undefined as (() => void) | undefined, removed: vi.fn() }));
vi.mock("@/lib/capability", async (orig) => ({ ...(await orig<typeof import("@/lib/capability")>()), featureStatus: (k: string) => (k === "realtime" && rt.on ? "live" : (k === "realtime" ? "planned" : "live")) }));
vi.mock("@/lib/supabase/client", () => ({
  supabaseBrowser: () => {
    const ch = { on: (_t: string, _f: unknown, cb: () => void) => { rt.changeCb = cb; return ch; }, subscribe: (cb?: (s: string) => void) => { rt.statusCb = cb; return ch; } };
    return { channel: () => ch, removeChannel: rt.removed };
  },
}));

beforeEach(() => { vi.useFakeTimers({ shouldAdvanceTime: true }); rt.on = false; rt.statusCb = undefined; rt.changeCb = undefined; rt.removed.mockClear(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const unread = (n: number) => () => json(200, { data: [] }, { "x-unread-count": String(n) });
const flush = async () => { await act(async () => { await vi.advanceTimersByTimeAsync(5); }); };

describe("notification bell live path (WP 17 f)", () => {
  it("the shipped flag stays planned: Realtime is not switched on, so the bell polls", () => {
    expect(FEATURES.realtime.status).toBe("planned");
    expect(POLL_MS).toBe(60_000);
  });
  it("polling: reads once on load, then again every minute while the tab is visible, and shows the new count", async () => {
    let n = 1;
    const calls = stub({ "GET /me/notifications": () => unread(n)() });
    render(<NotificationBell userId="u-1" />);
    await flush();
    // the counting code is fetched after the page is up (bellCount.ts), so the first read follows a module load
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    expect(await screen.findByRole("link", { name: /১টি না-পড়া/ })).toBeInTheDocument();
    n = 4;
    await act(async () => { await vi.advanceTimersByTimeAsync(POLL_MS); });
    expect(calls.length).toBe(2);
    expect(await screen.findByRole("link", { name: /৪টি না-পড়া/ })).toBeInTheDocument();
  });
  it("polling stops when the bell goes away and never starts for a signed-out visitor", async () => {
    const calls = stub({ "GET /me/notifications": unread(2) });
    const { unmount } = render(<NotificationBell userId="u-1" />);
    await flush();
    unmount();
    await act(async () => { await vi.advanceTimersByTimeAsync(POLL_MS * 3); });
    expect(calls).toHaveLength(1);
    calls.length = 0;
    render(<NotificationBell userId={null} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(POLL_MS * 2); });
    expect(calls).toHaveLength(0);
  });
  it("if Realtime were on: a connected channel replaces polling, an event re-reads the count, a lost channel falls back to polling", async () => {
    rt.on = true;
    const calls = stub({ "GET /me/notifications": unread(3) });
    const { unmount } = render(<NotificationBell userId="u-1" />);
    await flush(); await flush();
    expect(rt.statusCb).toBeTypeOf("function");
    await act(async () => { rt.statusCb!("SUBSCRIBED"); });
    const before = calls.length;
    await act(async () => { await vi.advanceTimersByTimeAsync(POLL_MS * 2); });
    expect(calls.length).toBe(before);                         // connected: no polling
    await act(async () => { rt.changeCb!(); });
    expect(calls.length).toBe(before + 1);                     // an event re-reads the count (the event carries no content)
    await act(async () => { rt.statusCb!("CHANNEL_ERROR"); });
    await act(async () => { await vi.advanceTimersByTimeAsync(POLL_MS); });
    expect(calls.length).toBe(before + 2);                     // lost: polling is back
    unmount();
    expect(rt.removed).toHaveBeenCalled();
  });
});
