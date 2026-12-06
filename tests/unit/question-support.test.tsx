import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import PublicQuestions from "@/components/ask/PublicQuestions";
import QueryProvider from "@/components/QueryProvider";
import { ToastProvider } from "@/components/ui/Toast";
import { ApiError } from "@/lib/api-client";
import { listQuestionSupports } from "@/lib/question-support";
import { supportProblem } from "@/lib/question-support-api";
import { json, stub } from "./helpers-r11";

afterEach(() => { vi.unstubAllGlobals(); });

const pq = { ref: "Q-1", constituency_key: "dhaka-1", title: "পানির লাইন কবে?", body: "পানির লাইন কবে বসবে?", status: "open", created_at: "2026-12-01T00:00:00Z", last_message_at: "2026-12-01T00:00:00Z", message_count: 0 };
const view = (signedIn = true) => render(<QueryProvider><ToastProvider><PublicQuestions constituency="dhaka-1" signedIn={signedIn} /></ToastProvider></QueryProvider>);

describe("I also ask this (WP 3)", () => {
  it("joins a public question and sends one request; a small count reads as a few, never a number", async () => {
    let mine = false;
    const calls = stub({
      "GET /questions": () => json(200, { data: [pq], page: { next_cursor: null, limit: 10 } }),
      "GET /question-supports": () => json(200, { data: [{ ref: "Q-1", support_count: null, has_supporters: true, mine }] }),
      "POST /questions/Q-1/support": () => { mine = true; return json(200, { data: { mine: true, support_count: null } }); },
    });
    view();
    expect(await screen.findByText("কয়েকজন জানতে চান")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "আমিও এটা জানতে চাই" }));
    await waitFor(() => expect(calls.filter((c) => c.key === "POST /questions/Q-1/support")).toHaveLength(1));
    expect(await screen.findByRole("button", { name: "আপনিও জানতে চেয়েছেন" })).toBeTruthy();
  });
  it("shows the count once it is 5 or more, and a sign-in link when signed out", async () => {
    stub({ "GET /questions": () => json(200, { data: [pq], page: { next_cursor: null, limit: 10 } }), "GET /question-supports": () => json(200, { data: [{ ref: "Q-1", support_count: 7, has_supporters: true, mine: false }] }) });
    view(false);
    expect(await screen.findByText("৭ জন জানতে চান")).toBeTruthy();
    expect(screen.getByRole("link", { name: "যোগ দিতে সাইন ইন করুন" })).toBeTruthy();
  });
  it("reads the server's reasons", () => {
    expect(supportProblem(new ApiError("x", 422, { _: "own_question" }))).toBe("own");
    expect(supportProblem(new ApiError("x", 422, { _: "not_open" }))).toBe("closed");
    expect(supportProblem(new ApiError("x", 401))).toBe("auth");
    expect(supportProblem(new ApiError("x", 0))).toBe("fail");
  });
  it("the list service marks only the signed-in person's own joins", async () => {
    const b: Record<string, unknown> = {}; for (const m of ["select", "eq"]) b[m] = () => b;
    b.limit = async () => ({ data: [{ question_ref: "Q-1", support_count: null, has_supporters: true }, { question_ref: "Q-2", support_count: 6, has_supporters: true }], error: null });
    const sb = { from: () => b, rpc: async () => ({ data: ["Q-2"], error: null }) };
    const r = await listQuestionSupports({ sb, user: { id: "u" }, url: new URL("http://x/api/v1/question-supports?constituency=dhaka-1"), params: {} } as never);
    expect(r.data).toEqual([{ ref: "Q-1", support_count: null, has_supporters: true, mine: false }, { ref: "Q-2", support_count: 6, has_supporters: true, mine: true }]);
  });
});
