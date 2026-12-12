import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Join from "@/app/join/[token]/page";
import { GET as inviteRedirect } from "@/app/invite/route";
import JoinAccept from "@/components/join/JoinAccept";
import { dict } from "@/lib/i18n";
import { isToken, joinScreen, maskEmail, NO_INVITATION, stateOf, type InvitationView } from "@/lib/invitation-view";

const TOKEN = "a1".repeat(24);
const t = dict.bn;
const read = vi.hoisted(() => ({ inv: null as unknown }));
const who = vi.hoisted(() => ({ user: null as null | { id: string; email: string }, role: "citizen" }));
const post = vi.hoisted(() => vi.fn());

vi.mock("@/lib/i18n", async (orig) => ({ ...(await orig<typeof import("@/lib/i18n")>()), getLang: async () => "bn" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => `/join/${TOKEN}` }));
vi.mock("@/lib/invitation-view", async (orig) => ({ ...(await orig<typeof import("@/lib/invitation-view")>()), readInvitation: async () => read.inv }));
vi.mock("@/lib/supabase/server", () => ({ currentUser: async () => ({ user: who.user, actor: who.user ? { role: who.role } : null }) }));
vi.mock("@/lib/api-client", () => ({ api: post }));

const office: InvitationView = { state: "valid", kind: "office", role: "case_officer", areaBn: "ঢাকা-১", areaEn: "Dhaka-1", agencyBn: null, agencyEn: null, inviter: "Rahim Uddin", expiresAt: "2026-12-20T00:00:00Z", email: "officer@example.org" };
const platform: InvitationView = { ...NO_INVITATION, state: "valid", kind: "platform", role: "moderator", inviter: null, expiresAt: "2026-12-15T00:00:00Z", email: "mod@example.org" };

beforeEach(() => { post.mockReset(); read.inv = office; who.user = null; who.role = "citizen"; });
const page = () => Join({ params: Promise.resolve({ token: TOKEN }), searchParams: Promise.resolve({}) });

describe("invitation view rules", () => {
  it("tells valid, expired, used and withdrawn apart", () => {
    const now = Date.parse("2026-12-12T00:00:00Z");
    expect(stateOf("pending", "2026-12-13T00:00:00Z", now)).toBe("valid");
    expect(stateOf("pending", "2026-12-12T00:00:00Z", now)).toBe("expired");
    expect(stateOf("pending", "2026-12-01T00:00:00Z", now)).toBe("expired");
    expect(stateOf("accepted", "2026-12-30T00:00:00Z", now)).toBe("used");
    expect(stateOf("revoked", "2026-12-30T00:00:00Z", now)).toBe("revoked");
    expect(stateOf("weird", "2026-12-30T00:00:00Z", now)).toBe("unknown");
  });
  it("accepts only a 48-character lower-case hex token and masks the address", () => {
    expect(isToken(TOKEN)).toBe(true);
    for (const bad of ["", "abc", TOKEN.toUpperCase(), `${TOKEN}0`, `../${TOKEN}`, null, 5]) expect(isToken(bad)).toBe(false);
    expect(maskEmail("officer@example.org")).toBe("of•••@example.org");
    expect(maskEmail("nonsense")).toBe("•••");
  });
  it("offers the button only to the right account, with the same checks as the database", () => {
    const cit = { email: "Officer@Example.org", platformRole: "citizen" };
    expect(joinScreen(office, null)).toBe("sign_in");
    expect(joinScreen(office, cit)).toBe("ready");
    expect(joinScreen(office, { ...cit, platformRole: "staff" })).toBe("ready");
    expect(joinScreen(office, { ...cit, platformRole: "moderator" })).toBe("cannot");
    expect(joinScreen(office, { email: "other@example.org", platformRole: "citizen" })).toBe("wrong_account");
    expect(joinScreen(office, { email: null, platformRole: "citizen" })).toBe("wrong_account");
    expect(joinScreen(platform, { email: "mod@example.org", platformRole: "citizen" })).toBe("ready");
    expect(joinScreen(platform, { email: "mod@example.org", platformRole: "staff" })).toBe("cannot");
    expect(joinScreen({ ...office, state: "expired" }, cit)).toBe("expired");
  });
});

describe("/join/[token]", () => {
  it("valid, signed out: shows role, area, inviter and a masked address, and asks to sign in or create an account", async () => {
    render(await page());
    expect(screen.getByRole("heading", { name: t.rjOfficeInvite })).toBeInTheDocument();
    expect(screen.getByText(t.rcxRole_case_officer)).toBeInTheDocument();
    expect(screen.getByText("ঢাকা-১")).toBeInTheDocument();
    expect(screen.getByText("Rahim Uddin")).toBeInTheDocument();
    expect(screen.getByText("of•••@example.org")).toBeInTheDocument();
    expect(screen.queryByText("officer@example.org")).toBeNull(); // the full address is never printed
    const go = screen.getByRole("link", { name: t.rjSignIn });
    expect(go).toHaveAttribute("href", `/login?door=citizen&next=${encodeURIComponent(`/join/${TOKEN}`)}`);
    expect(screen.queryByRole("button", { name: t.rjAccept })).toBeNull();
  });

  it("valid, right account: shows the accept button", async () => {
    who.user = { id: "u1", email: "officer@example.org" };
    render(await page());
    expect(screen.getByRole("button", { name: t.rjAccept })).toBeInTheDocument();
  });

  it("platform invitation shows its own title and the generic inviter", async () => {
    read.inv = platform; who.user = { id: "u1", email: "mod@example.org" };
    render(await page());
    expect(screen.getByRole("heading", { name: t.rjPlatformInvite })).toBeInTheDocument();
    expect(screen.getByText(t.rcxRole_moderator)).toBeInTheDocument();
    expect(screen.getByText(t.rjInviterUnknown)).toBeInTheDocument();
  });

  it.each([
    ["expired", t.rjExpiredTitle], ["used", t.rjUsedTitle], ["revoked", t.rjRevokedTitle], ["unknown", t.rjUnknownTitle],
  ] as const)("%s: says so and offers no accept button", async (state, title) => {
    read.inv = state === "unknown" ? NO_INVITATION : { ...office, state: state === "used" ? "used" : state };
    who.user = { id: "u1", email: "officer@example.org" };
    render(await page());
    expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t.rjAccept })).toBeNull();
    expect(screen.queryByText("Rahim Uddin")).toBeNull(); // a spent invitation reveals nothing
  });

  it("wrong account: names the signed-in address and offers to switch", async () => {
    who.user = { id: "u2", email: "someone@else.org" };
    render(await page());
    expect(screen.getByRole("heading", { name: t.rjWrongTitle })).toBeInTheDocument();
    expect(screen.getByText(/someone@else\.org/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.naSwitch })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t.rjAccept })).toBeNull();
  });

  it("an account that cannot take it (a moderator, for an office invitation) is told so", async () => {
    who.user = { id: "u3", email: "officer@example.org" }; who.role = "moderator";
    render(await page());
    expect(screen.getByRole("heading", { name: t.rjCannotTitle })).toBeInTheDocument();
  });

  it("a malformed token is simply 'not found'", async () => {
    render(await Join({ params: Promise.resolve({ token: "nope" }), searchParams: Promise.resolve({}) }));
    expect(screen.getByRole("heading", { name: t.rjUnknownTitle })).toBeInTheDocument();
  });
});

describe("accepting", () => {
  it("calls the office accept route, then offers the way to the dashboard", async () => {
    post.mockResolvedValue({ data: { office_role: "case_officer" } });
    const user = userEvent.setup();
    render(<JoinAccept token={TOKEN} kind="office" />);
    await user.click(screen.getByRole("button", { name: t.rjAccept }));
    expect(post).toHaveBeenCalledWith("/invitations/accept", { body: { token: TOKEN } });
    expect(await screen.findByText(t.rjAcceptedTitle)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: t.rjGoHome })).toHaveAttribute("href", "/auth/landing");
  });
  it("calls the platform accept route for a platform invitation", async () => {
    post.mockResolvedValue({ data: { role: "moderator" } });
    const user = userEvent.setup();
    render(<JoinAccept token={TOKEN} kind="platform" />);
    await user.click(screen.getByRole("button", { name: t.rjAccept }));
    expect(post).toHaveBeenCalledWith("/invitations/platform/accept", { body: { token: TOKEN } });
  });
  it("shows a plain error when the database refuses and lets the person try again", async () => {
    post.mockRejectedValueOnce(new Error("403"));
    const user = userEvent.setup();
    render(<JoinAccept token={TOKEN} kind="office" />);
    await user.click(screen.getByRole("button", { name: t.rjAccept }));
    expect(await screen.findByRole("alert")).toHaveTextContent(t.rjAcceptFail);
    await waitFor(() => expect(screen.getByRole("button", { name: t.rjAccept })).toBeEnabled());
  });
});

describe("/invite?token= (the link in the invitation email)", () => {
  it("goes to the join page, or to the invitation box when the token is unreadable", () => {
    const go = (q: string) => inviteRedirect(new Request(`https://x.test/invite${q}`)).headers.get("location");
    expect(go(`?token=${TOKEN}`)).toBe(`https://x.test/join/${TOKEN}`);
    expect(go(`?token=${TOKEN.toUpperCase()}`)).toBe(`https://x.test/join/${TOKEN}`);
    expect(go("?token=../../admin")).toBe("https://x.test/login?door=office");
    expect(go("")).toBe("https://x.test/login?door=office");
  });
});
