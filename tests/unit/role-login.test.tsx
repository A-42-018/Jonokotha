import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Login from "@/app/login/page";
import PasswordAuth from "@/components/PasswordAuth";
import InviteEntry from "@/components/login/InviteEntry";
import { dict } from "@/lib/i18n";

const push = vi.fn();
const signInWithPassword = vi.fn();
const signInWithOtp = vi.fn();
const lang = vi.hoisted(() => ({ v: "bn" as "bn" | "en" }));

vi.mock("@/lib/i18n", async (orig) => ({ ...(await orig<typeof import("@/lib/i18n")>()), getLang: async () => lang.v }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }), usePathname: () => "/login", redirect: (to: string) => { throw new Error(`redirect:${to}`); } }));
vi.mock("@/lib/supabase/client", () => ({ supabaseBrowser: () => ({ auth: { signInWithPassword, signInWithOtp } }) }));
const signedIn = vi.hoisted(() => ({ v: false }));
vi.mock("@/lib/supabase/server", () => ({ currentUser: async () => ({ user: signedIn.v ? { id: "u" } : null }) }));

beforeEach(() => { push.mockReset(); signInWithPassword.mockReset(); signInWithOtp.mockReset(); signedIn.v = false; lang.v = "bn"; });

const page = (sp: Record<string, string>) => Login({ params: Promise.resolve({}), searchParams: Promise.resolve(sp) });

describe("/login: three doors", () => {
  it("shows the three doors in both languages, with the citizen door open by default", async () => {
    for (const l of ["bn", "en"] as const) {
      lang.v = l;
      const t = dict[l];
      const { unmount } = render(await page({}));
      const nav = screen.getByRole("navigation", { name: t.rlDoorsLabel });
      expect(within(nav).getByRole("link", { name: new RegExp(t.rlDoorCitizen) })).toHaveAttribute("aria-current", "page");
      expect(within(nav).getByRole("link", { name: new RegExp(t.rlDoorOffice) })).toHaveAttribute("href", "/login?door=office");
      expect(within(nav).getByRole("link", { name: new RegExp(t.rlDoorPlatform) })).toHaveAttribute("href", "/login?door=platform");
      // The citizen door keeps its welcome panel and, in the form (client text, Bangla in tests), the sign-in / new account tabs.
      expect(screen.getByRole("button", { name: dict.bn.paTabSignUp })).toBeInTheDocument();
      expect(screen.getByText(t.lgWelcome)).toBeInTheDocument();
      unmount();
    }
  });

  it("office door: sign in only, says why, offers the invitation box", async () => {
    const t = dict.bn; // the form and the invitation box are client text, which the test renders in Bangla
    render(await page({ door: "office" }));
    expect(screen.queryByRole("button", { name: t.paTabSignUp })).toBeNull();
    expect(screen.getByText(t.rlNoSignupOffice)).toBeInTheDocument();
    expect(screen.getByText(t.rlHaveInvite)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.paSignIn })).toBeInTheDocument();
    expect(screen.queryByText(t.lgWelcome)).toBeNull();
    expect(screen.queryByText(t.slNote)).toBeNull(); // the "we only receive your name and email" line belongs to the social buttons
  });

  it("platform door: sign in only, no invitation box, mentions the second step", async () => {
    const t = dict.bn;
    render(await page({ door: "platform" }));
    expect(screen.queryByRole("button", { name: t.paTabSignUp })).toBeNull();
    expect(screen.getByText(t.rlNoSignupPlatform)).toBeInTheDocument();
    expect(screen.getByText(t.rlTwoStep)).toBeInTheDocument();
    expect(screen.queryByText(t.rlHaveInvite)).toBeNull();
  });

  it("a deep link opens the matching door and keeps the amber staff-only note", async () => {
    const t = dict.bn;
    const { unmount } = render(await page({ next: "/office/staff" }));
    expect(screen.getByText(t.b6StaffOnly)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t.paTabSignUp })).toBeNull();
    expect(screen.getByRole("link", { name: new RegExp(t.rlDoorOffice) })).toHaveAttribute("aria-current", "page");
    unmount();
    render(await page({ next: "/admin" }));
    expect(screen.getByText(t.b7AdminOnly)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: new RegExp(t.rlDoorPlatform) })).toHaveAttribute("aria-current", "page");
  });

  it("never lets the page choose a role: no role field, and the door carries nothing but a page name", async () => {
    const { container } = render(await page({ door: "platform" }));
    expect(container.querySelector("[name=role]")).toBeNull();
    expect(container.querySelector("input[type=hidden]")).toBeNull();
  });

  it("a signed-in visit goes straight to the landing rule, keeping a real destination only", async () => {
    signedIn.v = true;
    await expect(page({})).rejects.toThrow("redirect:/auth/landing");
    await expect(page({ next: "/office/staff" })).rejects.toThrow("redirect:/auth/landing?next=%2Foffice%2Fstaff");
    // A session that just expired asks for a fresh sign-in instead.
    render(await page({ expired: "1" }));
    expect(screen.getByRole("navigation", { name: dict.bn.rlDoorsLabel })).toBeInTheDocument();
  });
});

describe("sign-in only forms", () => {
  it("PasswordAuth without sign-up has no new-account tab and goes to the landing rule", async () => {
    signInWithPassword.mockResolvedValue({ error: null });
    const user = userEvent.setup();
    render(<PasswordAuth signUp={false} />);
    expect(screen.queryByRole("button", { name: dict.bn.paTabSignUp })).toBeNull();
    await user.type(screen.getByLabelText(dict.bn.paEmail), "a@b.com");
    await user.type(screen.getByLabelText(dict.bn.paPassword), "secret-pass");
    await user.click(screen.getByRole("button", { name: dict.bn.paSignIn }));
    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/auth/landing"));
  });
});

describe("invitation box", () => {
  const tok = "0f".repeat(24);
  it("opens /join/<code> for a pasted link and rejects text without a code", async () => {
    const user = userEvent.setup();
    render(<InviteEntry />);
    await user.click(screen.getByText(dict.bn.rlHaveInvite));
    const box = screen.getByLabelText(dict.bn.rlInviteLabel);
    await user.type(box, "not a code");
    await user.click(screen.getByRole("button", { name: dict.bn.rlInviteOpen }));
    expect(await screen.findByText(dict.bn.rlInviteBad)).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    await user.clear(box);
    await user.type(box, `https://example.org/invite?token=${tok}`);
    await user.click(screen.getByRole("button", { name: dict.bn.rlInviteOpen }));
    expect(push).toHaveBeenCalledWith(`/join/${tok}`);
  });
});
