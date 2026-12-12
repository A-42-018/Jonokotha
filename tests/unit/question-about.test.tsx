import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import AskForm from "@/components/ask/AskForm";
import QuestionsAbout from "@/components/ask/QuestionsAbout";
import { dict } from "@/lib/i18n";
import { ToastProvider } from "@/components/ui/Toast";
import { aboutHref, parseAbout } from "@/lib/question-about-api";
import { listQuestionsAbout } from "@/lib/question-about";
import { json, stub } from "./helpers-r11";

afterEach(() => { vi.unstubAllGlobals(); });

describe("ask about this (WP 3)", () => {
  it("builds and reads the link, and refuses anything that is not a project or budget line", () => {
    expect(parseAbout("project:PR-2026-1001")).toEqual({ kind: "project", ref: "PR-2026-1001" });
    expect(parseAbout("budget_entry:6f1c2a3e-1111-2222-3333-444455556666")?.kind).toBe("budget_entry");
    for (const bad of ["issue:JK-1", "project:", "project:a b", "project:../x", undefined]) expect(parseAbout(bad as string | undefined)).toBeNull();
    expect(aboutHref({ kind: "project", ref: "PR-1" }, "রাস্তা")).toBe("/ask?about=project%3APR-1&label=%E0%A6%B0%E0%A6%BE%E0%A6%B8%E0%A7%8D%E0%A6%A4%E0%A6%BE");
  });
  it("the form names the subject and sends it with the question", async () => {
    const user = userEvent.setup();
    const f = vi.fn(async () => json(201, { data: { ref: "Q-1", pii_removed: [] } }));
    vi.stubGlobal("fetch", f);
    render(<ToastProvider><AskForm signedIn constituency="demo-1" about={{ kind: "project", ref: "PR-1" }} aboutLabel="খেলার মাঠ" /></ToastProvider>);
    expect(screen.getByText(/আপনার প্রশ্ন এই বিষয়ে: খেলার মাঠ/)).toBeTruthy();
    await user.click(screen.getByRole("radio", { name: new RegExp(dict.bn.askKindPrivate) }));
    await user.selectOptions(screen.getByLabelText(dict.bn.askTopic), "roads");
    await user.type(screen.getByLabelText(dict.bn.askSubject), "মাঠের কাজ কবে শেষ?");
    await user.type(screen.getByLabelText(dict.bn.askMessage), "মাঠের কাজ কবে শেষ হবে, জানতে চাই।");
    await user.click(screen.getByRole("button", { name: dict.bn.askSend }));
    await waitFor(() => expect(f).toHaveBeenCalled());
    const [, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body)).about).toEqual({ kind: "project", ref: "PR-1" });
    await waitFor(() => expect(screen.queryByText(/আপনার প্রশ্ন এই বিষয়ে/)).toBeNull()); // the subject is cleared after sending
  });
  it("lists public questions about an item with the office's reply, or says there are none", async () => {
    stub({ "GET /question-about": () => json(200, { data: [{ question_ref: "Q-1", title: "কাজ কবে শেষ?", status: "answered", created_at: "2026-12-01T00:00:00Z", last_office_reply: "আগামী মাসে", last_office_reply_at: "2026-12-03T00:00:00Z" }] }) });
    const a = render(<QuestionsAbout about={{ kind: "project", ref: "PR-1" }} label="মাঠ" />);
    expect(await screen.findByText("আগামী মাসে")).toBeTruthy();
    expect(screen.getByRole("link", { name: "এই বিষয়ে প্রশ্ন করুন" }).getAttribute("href")).toContain("about=project%3APR-1");
    a.unmount();
    stub({ "GET /question-about": () => json(200, { data: [] }) });
    render(<QuestionsAbout about={{ kind: "project", ref: "PR-1" }} />);
    expect(await screen.findByText(/সবার সামনে এখনো কেউ প্রশ্ন করেননি/)).toBeTruthy();
  });
  it("the service reads only the public view for the named item", async () => {
    const seen: string[] = [];
    const b: Record<string, unknown> = {}; for (const m of ["select", "order"]) b[m] = () => b;
    b.eq = (k: string, v: string) => { seen.push(`${k}=${v}`); return b; };
    b.limit = async () => ({ data: [{ question_ref: "Q-1", is_demo: true }], error: null });
    const r = await listQuestionsAbout({ sb: { from: (v: string) => { seen.push(v); return b; } }, url: new URL("http://x/api/v1/question-about?kind=project&ref=PR-1"), params: {} } as never);
    expect(seen).toEqual(["public_question_about", "about_kind=project", "about_ref=PR-1"]);
    expect(r.data).toEqual([{ question_ref: "Q-1", is_sample: true }]);
  });
});
