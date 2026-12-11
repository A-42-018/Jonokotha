import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import ResetPasswordForm from "@/components/ResetPasswordForm";
import CodeBoxes from "@/components/ui/CodeBoxes";
import { dict } from "@/lib/i18n";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/reset-password" }));
vi.mock("@/lib/supabase/client", () => ({ supabaseBrowser: () => ({ auth: { updateUser: vi.fn() } }) }));

const t = dict.bn;

function Code({ onValue }: { onValue: (v: string) => void }) {
  const [v, setV] = useState("");
  return <CodeBoxes label="code" hint="hint" lang="bn" value={v} onChange={(d) => { setV(d); onValue(d); }} />;
}

describe("six box code field", () => {
  it("takes Bangla or Latin digits, drops spaces and stops at six", async () => {
    const seen = vi.fn();
    const user = userEvent.setup();
    const { container } = render(<Code onValue={seen} />);
    await user.type(screen.getByLabelText("code"), "১২ 3-4567");
    expect(seen).toHaveBeenLastCalledWith("123456");
    expect([...container.querySelectorAll("[data-code-box]")].map((b) => b.textContent).join("")).toBe("১২৩৪৫৬");
  });

  it("takes a pasted code with a space in it", async () => {
    const seen = vi.fn();
    const user = userEvent.setup();
    render(<Code onValue={seen} />);
    await user.click(screen.getByLabelText("code"));
    await user.paste("654 321");
    expect(seen).toHaveBeenLastCalledWith("654321");
  });
});

describe("new password checklist", () => {
  it("marks each rule only once it is met", async () => {
    const user = userEvent.setup();
    render(<ResetPasswordForm />);
    const rules = () => screen.getByRole("list", { name: t.auRules }).querySelectorAll("li");
    const met = () => [...rules()].map((li) => li.getAttribute("data-met"));
    expect(met()).toEqual(["false", "false"]);
    await user.type(screen.getByLabelText(t.paPasswordNew), "longenough1");
    expect(met()).toEqual(["true", "false"]);
    await user.type(screen.getByLabelText(t.paPasswordAgain), "longenough1");
    expect(met()).toEqual(["true", "true"]);
  });
});
