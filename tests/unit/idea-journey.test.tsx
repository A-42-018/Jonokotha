import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import IdeaJourney from "@/components/ideas/IdeaJourney";
import { linkedTo } from "@/lib/idea-journey-api";
import { json, stub } from "./helpers-r11";
import QueryProvider from "@/components/QueryProvider";

afterEach(() => { vi.unstubAllGlobals(); });

const cm = (over: object = {}) => ({ ref: "CM-1", constituency_key: "dhaka-1", title: "ড্রেন মেরামত", description: null, status: "in_progress", due_date: "2026-12-30", published_at: null, updated_at: "2026-12-01T00:00:00Z", announcement_ref: null, project_ref: "PR-7", idea_ref: "ID-1", label: "office_commitment", ...over });
const view = () => render(<QueryProvider><IdeaJourney refId="ID-1" /></QueryProvider>);

describe("idea journey (WP 3)", () => {
  it("keeps only commitments that name this idea", () => {
    expect(linkedTo([cm(), cm({ ref: "CM-2", idea_ref: "ID-2" }), cm({ ref: "CM-3", idea_ref: null })] as never, "ID-1").map((c) => c.ref)).toEqual(["CM-1"]);
  });
  it("shows the linked commitment and its project", async () => {
    stub({ "GET /ideas/ID-1": () => json(200, { data: { constituency_key: "dhaka-1" } }), "GET /commitments": () => json(200, { data: [cm(), cm({ ref: "CM-2", idea_ref: "ID-2", title: "অন্য" })] }) });
    view();
    expect(await screen.findByText("ড্রেন মেরামত")).toBeTruthy();
    expect(screen.queryByText("অন্য")).toBeNull();
    expect(screen.getAllByRole("link").some((a) => a.getAttribute("href") === "/projects/PR-7")).toBe(true);
  });
  it("says so when nothing is linked, and hides itself when commitments are off", async () => {
    stub({ "GET /ideas/ID-1": () => json(200, { data: { constituency_key: "dhaka-1" } }), "GET /commitments": () => json(200, { data: [] }) });
    const a = view();
    expect(await screen.findByText(/কথা দেওয়া কোনো কাজ এখনো জোড়া হয়নি/)).toBeTruthy();
    a.unmount();
    stub({ "GET /ideas/ID-1": () => json(200, { data: { constituency_key: "dhaka-1" } }), "GET /commitments": () => json(404, { code: "feature_disabled" }) });
    const b = view();
    await new Promise((r) => setTimeout(r, 50));
    expect(b.container.textContent).toBe("");
  });
});
