import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PasswordAuth from "@/components/PasswordAuth";
import { dict } from "@/lib/i18n";

const push = vi.fn();
const refresh = vi.fn();
const signInWithPassword = vi.fn();
const signUp = vi.fn();
const resetPasswordForEmail = vi.fn();
const resend = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }), usePathname: () => "/login" }));
vi.mock("@/lib/supabase/client", () => ({ supabaseBrowser: () => ({ auth: { signInWithPassword, signUp, resetPasswordForEmail, resend } }) }));

const t = dict.bn;
const password = () => screen.getByLabelText(new RegExp(`^${t.paPassword}|^${t.paPasswordNew}`), { selector: "input" });

beforeEach(() => { [push, refresh, signInWithPassword, signUp, resetPasswordForEmail, resend].forEach((f) => f.mockReset()); });

describe("PasswordAuth", () => {
  it("signs in with email and password and goes to `next`", async () => {
    signInWithPassword.mockResolvedValue({ error: null });
    const user = userEvent.setup();
    render(<PasswordAuth next="/office" />);
    await user.type(screen.getByLabelText(t.paEmail), "a@b.com");
    await user.type(password(), "secret-pass");
    await user.click(screen.getByRole("button", { name: t.paSignIn }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/auth/landing?next=%2Foffice"));
    expect(signInWithPassword).toHaveBeenCalledWith({ email: "a@b.com", password: "secret-pass" });
  });

  it("says plainly when the email or password is wrong, and offers to resend the link for an unconfirmed email", async () => {
    signInWithPassword.mockResolvedValueOnce({ error: { code: "invalid_credentials", status: 400 } });
    const user = userEvent.setup();
    render(<PasswordAuth />);
    await user.type(screen.getByLabelText(t.paEmail), "a@b.com");
    await user.type(password(), "x");
    await user.click(screen.getByRole("button", { name: t.paSignIn }));
    expect(await screen.findByText(t.paErrWrong)).toBeInTheDocument();
    signInWithPassword.mockResolvedValueOnce({ error: { code: "email_not_confirmed", status: 400 } });
    await user.click(screen.getByRole("button", { name: t.paSignIn }));
    expect(await screen.findByText(t.paErrUnconfirmed)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.paResend })).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("opens a new account with the name kept, asks for 8 characters first, then says to open the emailed link", async () => {
    signUp.mockResolvedValue({ data: { session: null }, error: null });
    const user = userEvent.setup();
    render(<PasswordAuth />);
    await user.click(screen.getByRole("button", { name: t.paTabSignUp }));
    await user.type(screen.getByLabelText(t.paName), "রহিম");
    await user.type(screen.getByLabelText(t.paEmail), "a@b.com");
    await user.type(password(), "short");
    await user.click(screen.getByRole("button", { name: t.paSignUp }));
    expect(await screen.findByText(t.paErrShort)).toBeInTheDocument();
    expect(signUp).not.toHaveBeenCalled();
    await user.type(password(), "-longer");
    await user.click(screen.getByRole("button", { name: t.paSignUp }));
    await waitFor(() => expect(signUp).toHaveBeenCalled());
    expect(signUp.mock.calls[0][0]).toMatchObject({ email: "a@b.com", password: "short-longer", options: { data: { full_name: "রহিম" } } });
    expect(await screen.findByText(/a@b\.com/)).toBeInTheDocument();
  });

  it("forgot password sends a link that lands on /reset-password and does not reveal whether the account exists", async () => {
    resetPasswordForEmail.mockResolvedValue({ error: null });
    const user = userEvent.setup();
    render(<PasswordAuth />);
    await user.click(screen.getByRole("button", { name: t.paForgot }));
    await user.type(screen.getByLabelText(t.paEmail), "a@b.com");
    await user.click(screen.getByRole("button", { name: t.paForgotSend }));
    expect(await screen.findByText(t.paForgotSent)).toBeInTheDocument();
    expect(resetPasswordForEmail.mock.calls[0][1].redirectTo).toContain(encodeURIComponent("/reset-password"));
  });
});
