import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Continue from "@/app/auth/continue/page";
import { GET } from "@/app/auth/landing/route";
import SignedAsStrip from "@/components/ui/SignedAsStrip";
import { dict } from "@/lib/i18n";
import type { Who } from "@/lib/landing";
import { signedAs, signedAsText } from "@/lib/signed-as";
import type { Actor } from "@/lib/auth";

const who = vi.hoisted(() => ({ v: null as null | Who }));
vi.mock("@/lib/landing-server", () => ({ currentWho: async () => who.v }));
vi.mock("@/lib/i18n", async (orig) => ({ ...(await orig<typeof import("@/lib/i18n")>()), getLang: async () => "bn" }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`redirect:${to}`); }, usePathname: () => "/" }));

beforeEach(() => { who.v = null; });
const land = async (q = "") => (await GET(new Request(`https://x.test/auth/landing${q}`))).headers.get("location");
const two: Who = { platformRole: "staff", offices: ["case_officer", "agency_liaison"] };

describe("GET /auth/landing", () => {
  it("signed out goes to sign-in and keeps the destination", async () => {
    expect(await land()).toBe("https://x.test/login?need=1");
    expect(await land("?next=%2Foffice")).toBe("https://x.test/login?need=1&next=%2Foffice");
  });
  it("sends each role home, reading the role from the database facts", async () => {
    who.v = { platformRole: "citizen", offices: [] }; expect(await land()).toBe("https://x.test/me");
    who.v = { platformRole: "staff", offices: ["mp"] }; expect(await land()).toBe("https://x.test/office");
    who.v = { platformRole: "moderator", offices: [] }; expect(await land()).toBe("https://x.test/admin/moderation");
    who.v = { platformRole: "admin", offices: [] }; expect(await land()).toBe("https://x.test/admin");
  });
  it("keeps ?next= only when the role can open it", async () => {
    who.v = { platformRole: "staff", offices: ["office_manager"] };
    expect(await land("?next=%2Foffice%2Fstaff")).toBe("https://x.test/office/staff");
    expect(await land("?next=%2Fadmin")).toBe("https://x.test/office");
    expect(await land("?next=https%3A%2F%2Fevil.example")).toBe("https://x.test/office");
  });
  it("asks a person with two homes to choose, and ignores a role they do not hold", async () => {
    who.v = two;
    expect(await land()).toBe("https://x.test/auth/continue");
    expect(await land("?as=agency_liaison")).toBe("https://x.test/office/agency");
    expect(await land("?as=admin")).toBe("https://x.test/auth/continue");
    expect(await land("?next=%2Fideas")).toBe("https://x.test/ideas");
  });
});

describe("/auth/continue", () => {
  const page = () => Continue({ params: Promise.resolve({}), searchParams: Promise.resolve({}) });
  it("lists the roles the account holds, plus the citizen home", async () => {
    who.v = two;
    render(await page());
    const t = dict.bn;
    expect(screen.getByRole("link", { name: new RegExp(t.rcxRole_case_officer) })).toHaveAttribute("href", "/auth/landing?as=case_officer");
    expect(screen.getByRole("link", { name: new RegExp(t.rcxRole_agency_liaison) })).toHaveAttribute("href", "/auth/landing?as=agency_liaison");
    expect(screen.getByRole("link", { name: new RegExp(t.rcxCitizen) })).toHaveAttribute("href", "/me");
    expect(screen.queryByText(t.rcxRole_admin)).toBeNull();
  });
  it("skips itself for a person with one home and for signed-out visitors", async () => {
    who.v = { platformRole: "staff", offices: ["mp"] };
    await expect(page()).rejects.toThrow("redirect:/office");
    who.v = null;
    await expect(page()).rejects.toThrow("redirect:/login");
  });
});

describe("signed in as", () => {
  const actor = (role: Actor["role"], offices: Actor["offices"] = []): Actor => ({ id: "u", role, offices, aal: "aal1" });
  const o = (officeRole: Actor["offices"][number]["officeRole"], key: string) => ({ constituencyId: key, constituencyKey: key, officeRole });
  it("names the working role and its office, none for a plain citizen", () => {
    expect(signedAs(null, null)).toBeNull();
    expect(signedAs(actor("citizen"), null)).toBeNull();
    expect(signedAs(actor("moderator"), null)).toEqual({ role: "moderator", areaKey: null });
    expect(signedAs(actor("staff", [o("case_officer", "bd-001")]), null)).toEqual({ role: "case_officer", areaKey: "bd-001" });
    expect(signedAs(actor("staff", [o("mp", "bd-001"), o("mp", "bd-002")]), "bd-002")).toEqual({ role: "mp", areaKey: "bd-002" });
    expect(signedAs(actor("staff", [o("mp", "bd-001")]), "bd-999")?.areaKey).toBe("bd-001"); // a cookie cannot point at someone else's office
    expect(signedAsText("এমপি", "ঢাকা-১")).toBe("এমপি, ঢাকা-১");
    expect(signedAsText("Moderator", null)).toBe("Moderator");
  });
  it("shows in the header strip only when there is a role", () => {
    const { rerender } = render(<SignedAsStrip />);
    expect(screen.queryByTestId("signed-as")).toBeNull();
    rerender(<SignedAsStrip signedAs="কেস অফিসার, ঢাকা-১" />);
    expect(screen.getByTestId("signed-as")).toHaveTextContent(`${dict.bn.rcxSignedAs}: কেস অফিসার, ঢাকা-১`);
  });
});
