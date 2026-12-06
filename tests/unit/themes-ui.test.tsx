import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ThemesOffice from "@/components/themes/ThemesOffice";
import ThemesPublic from "@/components/themes/ThemesPublic";
import { json, stub } from "./helpers-r11";

afterEach(() => { vi.unstubAllGlobals(); });

const src = (over = {}) => ({ kind: "idea", ref: "ID-2026-1001", link_ref: "ID-2026-1001", title: "বাজারের রাস্তা মেরামত", excerpt: "বাজারের সামনের রাস্তায় বড় গর্ত।", created_at: "2026-12-01T00:00:00Z", ...over });
const theme = (over = {}) => ({ ref: "TH-2026-1001", title: "রাস্তার গর্ত", summary: "রাস্তার গর্ত নিয়ে একাধিক লেখা এসেছে।", lang: "bn", method: "ai", edited: false, generated_at: "2026-12-02T00:00:00Z", reviewed_at: "2026-12-03T00:00:00Z", source_count: null, sources: [src(), src({ kind: "issue", ref: "JK-2026-5", link_ref: "JK-2026-5", title: "রাস্তায় গর্ত" })], ...over });

describe("public themes page body (WP 11)", { timeout: 15000 }, () => {
  it("shows the AI label, a few sources instead of a number under 5, and a link for every source", async () => {
    stub({ "GET /themes": () => json(200, { data: { themes: [theme()], label: "ai_assisted_staff_approved" } }) });
    render(<ThemesPublic constituency="dhaka-1" />);
    expect(await screen.findByRole("heading", { name: "রাস্তার গর্ত" })).toBeTruthy();
    expect(screen.getByText("এআই সাজিয়েছে, কর্মী অনুমোদন করেছেন")).toBeTruthy();
    expect(screen.getByText(/কয়েকটি প্রকাশ্য লেখা থেকে/)).toBeTruthy();
    expect(screen.queryByText(/২টি প্রকাশ্য লেখা/)).toBeNull();
    const links = screen.getAllByRole("link", { name: "মূল লেখা খুলুন" }) as HTMLAnchorElement[];
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/ideas/ID-2026-1001", "/issue/JK-2026-5"]);
  });
  it("shows the exact count from 5 up and a baseline label for keyword grouping", async () => {
    stub({ "GET /themes": () => json(200, { data: { themes: [theme({ source_count: 7, method: "baseline" })], label: "ai_assisted_staff_approved" } }) });
    render(<ThemesPublic constituency="dhaka-1" />);
    expect(await screen.findByText(/৭টি প্রকাশ্য লেখা থেকে/)).toBeTruthy();
    expect(screen.getByText(/সাধারণ পদ্ধতি: শব্দ মিলিয়ে সাজানো/)).toBeTruthy();
  });
  it("has an empty state and an error state with retry", async () => {
    stub({ "GET /themes": () => json(200, { data: { themes: [], label: "ai_assisted_staff_approved" } }) });
    const a = render(<ThemesPublic constituency="dhaka-1" />);
    expect(await screen.findByText("এখনো কোনো বিষয় দেখানোর মতো তৈরি নেই")).toBeTruthy();
    a.unmount();
    stub({ "GET /themes": () => json(500, { code: "internal_error" }) });
    render(<ThemesPublic constituency="dhaka-1" />);
    expect(await screen.findByRole("alert", {}, { timeout: 9000 })).toBeTruthy();
  });
});

describe("office themes screen (WP 11)", () => {
  const draft = (over = {}) => ({ ...theme({ source_count: undefined }), status: "draft", model: "claude-opus-5-5", review_note: null, source_total: 2, ...over });
  it("drafts, then a staff member approves: nothing is public before that", async () => {
    let themes: unknown[] = [];
    const calls = stub({
      "GET /office/themes": () => json(200, { data: { themes, items: 14 } }),
      "POST /office/themes/generate": () => { themes = [draft()]; return json(201, { data: { created: 1, method: "ai", items: 14 } }); },
      "POST /office/themes/TH-2026-1001/decision": () => { themes = [draft({ status: "approved" })]; return json(200, { data: { ref: "TH-2026-1001", status: "approved" } }); },
    });
    render(<ThemesOffice constituency="dhaka-1" />);
    expect(await screen.findByText("এখনো কোনো খসড়া নেই")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "খসড়া বানান" }));
    const card = (await screen.findByRole("heading", { name: "রাস্তার গর্ত" })).closest("article")!;
    expect(within(card).getByText("খসড়া, এখনো প্রকাশ হয়নি")).toBeTruthy();
    await userEvent.click(within(card).getByRole("button", { name: "অনুমোদন দিন" }));
    await waitFor(() => expect(calls.filter((c) => c.key === "POST /office/themes/TH-2026-1001/decision").map((c) => c.body)).toEqual([{ decision: "approve" }]));
    expect(await screen.findByText("অনুমোদিত, সবার সামনে আছে")).toBeTruthy();
  });
  it("rejecting needs a reason from the database; the screen says so", async () => {
    stub({
      "GET /office/themes": () => json(200, { data: { themes: [draft()], items: 14 } }),
      "POST /office/themes/TH-2026-1001/decision": () => json(422, { code: "validation_failed", field_errors: { note: "required_or_invalid" } }),
    });
    render(<ThemesOffice constituency="dhaka-1" />);
    await userEvent.click(await screen.findByRole("button", { name: "বাতিল করুন" }));
    expect(await screen.findByText(/বাতিল করতে কারণ লিখুন/)).toBeTruthy();
  });
  it("says plainly when a source is no longer public and when the person may not draft", async () => {
    stub({
      "GET /office/themes": () => json(200, { data: { themes: [draft({ sources: [src({ gone: true, link_ref: null, title: null, excerpt: null })] })], items: 3 } }),
      "POST /office/themes/generate": () => json(403, { code: "forbidden" }),
    });
    render(<ThemesOffice constituency="dhaka-1" />);
    await userEvent.click(await screen.findByText("যে লেখাগুলো থেকে এটি এসেছে"));
    expect(screen.getByText("এই লেখাটি আর প্রকাশ্য নেই")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "খসড়া বানান" }));
    expect(await screen.findByText(/শুধু অফিস ম্যানেজার আর এমপির আছে/)).toBeTruthy();
  });
});
