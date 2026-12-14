import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import FollowedFeed from "@/components/citizen/FollowedFeed";
import { ToastProvider } from "@/components/ui/Toast";
import { dict } from "@/lib/i18n";

const t = dict.bn;
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

/** The server's answer to POST /me/follows is held until the test lets it through, like a slow network. */
function slowServer(refuse = false) {
  let release: () => void = () => {};
  const gate = new Promise<void>((r) => { release = r; });
  const follows: { id: string; type: string; target: string; created_at: string }[] = [];
  const f = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.startsWith("/api/v1/me/feed")) return json(200, { data: [] });
    if (url.startsWith("/api/v1/me/follows") && init?.method === "POST") {
      await gate;
      if (refuse) return json(500, { error: { code: "server_error", message: "no" } });
      const row = { id: "real-1", ...(JSON.parse(String(init.body)) as { type: string; target: string }), created_at: "2026-12-14T00:00:00Z" };
      follows.push(row);
      return json(201, { data: row });
    }
    if (url.startsWith("/api/v1/me/follows")) return json(200, { data: follows });
    return json(200, { data: [] });
  });
  vi.stubGlobal("fetch", f);
  return { release };
}

describe("picking a topic on the home feed", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("ticks at once, before the server answers, and leaves the other topics tappable", async () => {
    const user = userEvent.setup();
    const s = slowServer();
    render(<ToastProvider><FollowedFeed signedIn /></ToastProvider>);
    await user.click(screen.getByText(t.fdPickCats, { selector: "summary" }));
    const roads = await screen.findByRole("button", { name: new RegExp(`^${t.cats.roads}$`) });
    await user.click(roads);
    expect(await screen.findByRole("button", { name: `✓ ${t.cats.roads}` })).toHaveAttribute("aria-pressed", "true"); // server has not answered yet
    expect(screen.getByRole("button", { name: `✓ ${t.cats.roads}` })).toBeDisabled(); // only that one waits
    expect(screen.getByRole("button", { name: new RegExp(`^${t.cats.drainage}$`) })).toBeEnabled();
    s.release();
    await vi.waitFor(() => expect(screen.getByRole("button", { name: `✓ ${t.cats.roads}` })).toBeEnabled());
  });

  it("puts the tick back when the server refuses", async () => {
    const user = userEvent.setup();
    const s = slowServer(true);
    render(<ToastProvider><FollowedFeed signedIn /></ToastProvider>);
    await user.click(screen.getByText(t.fdPickCats, { selector: "summary" }));
    await user.click(await screen.findByRole("button", { name: new RegExp(`^${t.cats.roads}$`) }));
    expect(await screen.findByRole("button", { name: `✓ ${t.cats.roads}` })).toBeInTheDocument();
    s.release();
    expect(await screen.findByRole("button", { name: new RegExp(`^${t.cats.roads}$`) })).toHaveAttribute("aria-pressed", "false");
  });
});
