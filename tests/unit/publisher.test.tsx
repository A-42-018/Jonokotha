import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import Composer from "@/components/publisher/Composer";
import I18nProvider from "@/components/ui/I18nProvider";
import { ToastProvider } from "@/components/ui/Toast";
import type { GovMembershipView } from "@/lib/gov-members";
import { dict } from "@/lib/i18n";
import { emptyForm, formProblems, payload, stepsFor } from "@/lib/publisher";

/** NT-M2: the composer's rules mirror the server's, and a person is offered only the steps their role allows. All data is invented. */
const t = dict.bn;
const MEMBER: GovMembershipView = {
  member_id: "m1", status: "active", gov_role: "editor", needs_countersign: false,
  body: { id: "b1", slug: "sample-ministry", kind: "ministry", level: "national", name_bn: "নমুনা মন্ত্রণালয়", name_en: "Sample Ministry", self_publish: false },
  actions: ["view", "draft", "submit"], mfa_actions: [],
};
const calls: { url: string; method: string; body: unknown }[] = [];
afterEach(() => { vi.unstubAllGlobals(); calls.length = 0; });

describe("the form's rules", () => {
  const full = { ...emptyForm(), title_bn: "নমুনা শিরোনাম", summary_bn: "এটি পরীক্ষার জন্য লেখা সারাংশ।" };
  it("lets an unfinished draft be saved, but not sent for approval", () => {
    expect(formProblems(emptyForm(), [], [], false)).toEqual([]);
    expect(formProblems(emptyForm(), [], [], true)).toEqual(["title_bn", "summary_bn"]);
  });
  it("refuses a link off the allowlist, a closing day before the issue day and a seat scope with no seat", () => {
    expect(formProblems({ ...full, source_url: "https://example.org/x" }, ["example.test"], [], true)).toEqual(["source_url"]);
    expect(formProblems({ ...full, source_url: "https://a.example.test/x" }, ["example.test"], [], true)).toEqual([]);
    expect(formProblems({ ...full, issued_on: "2027-03-05", closes: "2027-03-01" }, [], [], true)).toEqual(["closes_at"]);
    expect(formProblems({ ...full, scope: "constituency" }, [], [], false)).toEqual(["areas"]);
  });
  it("sends what was filled in for a new draft and only what changed for an old one", () => {
    expect(payload(full, null, [])).toEqual({ kind: "notice", title_bn: full.title_bn, summary_bn: full.summary_bn, scope_level: "national", areas: [] });
    const before = { ...full, memo_no: "১২", scope: "keep" as const };
    expect(payload({ ...before, memo_no: "", title_en: "Sample" }, before, [])).toEqual({ memo_no: null, title_en: "Sample" });
    expect(payload({ ...before, scope: "constituency" }, before, ["bd-001"])).toEqual({ constituencies: ["bd-001"] });
  });
  it("offers steps by status and role", () => {
    expect(stepsFor("draft", ["draft", "submit"])).toEqual(["edit", "submit"]);
    expect(stepsFor("submitted", ["draft", "submit"])).toEqual([]);
    expect(stepsFor("submitted", ["return", "publish"])).toEqual(["return", "publish"]);
    expect(stepsFor("published", ["withdraw", "correct"])).toEqual(["withdraw", "correct"]);
    expect(stepsFor("collected", ["draft", "publish"])).toEqual([]);
  });
});

describe("the composer", () => {
  it("shows the public card while typing and saves a draft for the person's office", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, method: init?.method ?? "GET", body: init?.body ? JSON.parse(String(init.body)) : undefined });
      const data = init?.method === "POST" ? { ref: "NT-2027-9" } : { items: [], source_suffixes: ["example.test"] };
      return new Response(JSON.stringify({ data }), { status: 200, headers: { "content-type": "application/json" } });
    }));
    const saved = vi.fn();
    render(
      <I18nProvider lang="bn" dicts={{ bn: t }}><QueryClientProvider client={new QueryClient()}><ToastProvider>
        <Composer memberships={[MEMBER]} onSaved={saved} />
      </ToastProvider></QueryClientProvider></I18nProvider>,
    );
    const save = screen.getByRole("button", { name: t.gpbSave }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(t.gpbTitleBn), { target: { value: "নমুনা শিরোনাম" } });
    expect(screen.getByRole("heading", { name: "নমুনা শিরোনাম" })).toBeInTheDocument();
    // a preview is not a link: there is no page for a notice that is still being written
    expect(screen.queryByRole("link", { name: "নমুনা শিরোনাম" })).not.toBeInTheDocument();
    await waitFor(() => expect(save.disabled).toBe(false));
    fireEvent.click(save);
    await waitFor(() => expect(saved).toHaveBeenCalledWith("NT-2027-9"));
    expect(calls.find((c) => c.method === "POST")!.body).toEqual({ body: "sample-ministry", kind: "notice", title_bn: "নমুনা শিরোনাম", scope_level: "national", areas: [] });
  });
});
