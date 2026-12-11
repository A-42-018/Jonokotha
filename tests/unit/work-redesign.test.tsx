import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import Login from "@/app/login/page";
import Privacy from "@/app/privacy/page";
import OfficeCharts from "@/components/office/OfficeCharts";
import NoticeSheet from "@/components/receipt/NoticeSheet";
import { dict } from "@/lib/i18n";
import type { CaseRecord } from "@/lib/types";

vi.mock("@/lib/i18n", async (orig) => ({ ...(await orig<typeof import("@/lib/i18n")>()), getLang: async () => "bn" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/login" }));

const t = dict.bn;
beforeAll(() => { HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); }; });

describe("redesigned privacy page", () => {
  it("has a contents list whose every link leads to a part of the page", async () => {
    const { container } = render(await Privacy());
    const links = [...screen.getByRole("navigation", { name: t.b6Toc }).querySelectorAll("a")];
    expect(links.length).toBe(9);   // plain version, summary and the seven parts
    for (const a of links) expect(container.querySelector(a.getAttribute("href")!), a.getAttribute("href")!).not.toBeNull();
  });
});

describe("staff sign-in", () => {
  const page = (next: string) => Login({ params: Promise.resolve({}), searchParams: Promise.resolve({ next }) });
  it("says it is for staff and offers a way home when the person came from an office page", async () => {
    render(await page("/office"));
    expect(screen.getByText(t.b6StaffOnly)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: t.b6StaffBack })).toHaveAttribute("href", "/");
  });
  it("stays the ordinary sign-in for everyone else, including a look-alike address", async () => {
    render(await page("/officers"));
    expect(screen.queryByText(t.b6StaffOnly)).toBeNull();
    expect(screen.getByText(t.lgWelcome)).toBeInTheDocument();
  });
});

describe("redesigned printable notice", () => {
  it("carries the title, reference, link and a code to scan", () => {
    render(<NoticeSheet t={t} kind={t.nbIdea} title="জেব্রা ক্রসিং" text="বিবরণ" reference="ID-7" date="১ ডিসেম্বর" url="https://example.com/ideas/ID-7" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("জেব্রা ক্রসিং");
    expect(screen.getByText(/ID-7 ·/)).toBeInTheDocument();
    expect(screen.getByText("https://example.com/ideas/ID-7")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: t.nbJoin })).toBeInTheDocument();
  });
});

describe("redesigned office charts", () => {
  it("writes out the number next to every bar", () => {
    const mk = (ref: string): CaseRecord => ({ ref, title: ref, category: "roads", description: "d", area: "ওয়ার্ড ৩", constituencyId: "demo-1", status: "received", createdAt: "2026-11-01T00:00:00Z", timeline: [], ai: { summary: "", similarRefs: [], agencyId: "a", confidence: 0.5 } });
    render(<OfficeCharts cases={[mk("A"), mk("B")]} t={t} lang="bn" />);
    expect(screen.getAllByText("২").length).toBe(3);
  });
});
