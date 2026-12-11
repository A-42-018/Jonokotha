import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import Login from "@/app/login/page";
import ModerationQueue from "@/components/admin/ModerationQueue";
import VerifyForm from "@/components/admin/VerifyForm";
import AnnouncementComposer from "@/components/office/AnnouncementComposer";
import NoAccess from "@/components/ui/NoAccess";
import { ToastProvider } from "@/components/ui/Toast";
import type { QueueItem } from "@/lib/admin-api";
import { dict } from "@/lib/i18n";

vi.mock("@/lib/i18n", async (orig) => ({ ...(await orig<typeof import("@/lib/i18n")>()), getLang: async () => "bn" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/login" }));

const t = dict.bn;
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});

describe("admin sign-in", () => {
  const page = (next: string) => Login({ params: Promise.resolve({}), searchParams: Promise.resolve({ next }) });
  it("says it is for the admin team when the person came from an admin page", async () => {
    render(await page("/admin/stats"));
    expect(screen.getByText(t.b7AdminOnly)).toBeInTheDocument();
    expect(screen.queryByText(t.b6StaffOnly)).toBeNull();
  });
  it("keeps the staff wording for office pages and ignores a look-alike address", async () => {
    const { unmount } = render(await page("/office"));
    expect(screen.queryByText(t.b7AdminOnly)).toBeNull();
    unmount();
    render(await page("/administrator"));
    expect(screen.queryByText(t.b7AdminOnly)).toBeNull();
    expect(screen.getByText(t.lgWelcome)).toBeInTheDocument();
  });
});

describe("no-access card", () => {
  it("names the right team for the page that was refused", () => {
    const { unmount } = render(<NoAccess t={t} email="staff@example.test" role="staff" next="/admin" />);
    expect(screen.getByText(t.b7NoAccessAdmin)).toBeInTheDocument();
    unmount();
    render(<NoAccess t={t} email="citizen@example.test" role="citizen" next="/office" />);
    expect(screen.getByText(t.stNoAccessBody)).toBeInTheDocument();
    expect(screen.getByText("citizen@example.test")).toBeInTheDocument();
  });
});

describe("moderation filter", () => {
  it("shows only the chosen kind, using the list already loaded", async () => {
    const user = userEvent.setup();
    const items: QueueItem[] = [
      { kind: "report", target_type: "idea", target_ref: "ID-1", excerpt: "রিপোর্ট হওয়া লেখা", reasons: ["spam"], report_count: 2, oldest: "2026-11-10T06:00:00Z" },
      { kind: "review", target_type: "question", target_ref: "Q-7", excerpt: "অপেক্ষার প্রশ্ন", reasons: [], report_count: 0, oldest: "2026-11-11T06:00:00Z" },
    ];
    const f = vi.fn(async () => json({ data: items }));
    vi.stubGlobal("fetch", f);
    render(<ToastProvider><ModerationQueue /></ToastProvider>);
    expect(await screen.findByText("রিপোর্ট হওয়া লেখা")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: t.adKind_review }));
    expect(screen.queryByText("রিপোর্ট হওয়া লেখা")).toBeNull();
    expect(screen.getByText("অপেক্ষার প্রশ্ন")).toBeInTheDocument();
    expect(f).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});

describe("verification decision buttons", () => {
  it("sends the chosen decision; revoking needs no source link", async () => {
    const user = userEvent.setup();
    const f = vi.fn(async () => json({ data: {} }));
    vi.stubGlobal("fetch", f);
    render(<ToastProvider><VerifyForm /></ToastProvider>);
    await user.type(screen.getByLabelText(t.adVfId), "123e4567-e89b-42d3-a456-426614174000");
    await user.click(screen.getByRole("radio", { name: t.adVfRevoked }));
    await user.click(screen.getByRole("button", { name: t.adVfSubmit }));
    await vi.waitFor(() => expect(f).toHaveBeenCalled());
    expect(JSON.parse((f.mock.calls as unknown as [string, RequestInit][])[0][1].body as string)).toEqual({ status: "revoked" });
    vi.unstubAllGlobals();
  });
});

describe("announcement preview", () => {
  it("is on screen before typing and follows what is typed", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("fetch", vi.fn(async () => json({ data: [] })));
    render(<ToastProvider><AnnouncementComposer constituency="demo-1" /></ToastProvider>);
    expect(screen.getByText(t.b7AnPreviewEmpty)).toBeInTheDocument();
    await user.type(screen.getByLabelText(t.anFieldTitle), "ড্রেন পরিষ্কার");
    expect(screen.queryByText(t.b7AnPreviewEmpty)).toBeNull();
    expect(screen.getByText("ড্রেন পরিষ্কার")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
