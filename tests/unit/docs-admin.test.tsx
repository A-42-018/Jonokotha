import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { Panels } from "@/components/admin/DocsAdmin";
import { registerFallbackDicts } from "@/components/ui/I18nProvider";
import QueryProvider from "@/components/QueryProvider";
import { dict } from "@/lib/i18n";
import { shapeAdmin } from "@/lib/docs/service";

const row = {
  state: { open: true, reason: "open" as const, opens_at: null }, settings: { enabled: true, starts_at: null, ends_at: null, team_name: null, order: [] },
  sections: [], members: [], stats: null,
};
const show = (data: ReturnType<typeof shapeAdmin>) => render(<QueryProvider><Panels data={data} /></QueryProvider>);

describe("/admin/docs screen", () => {
  // The browser only has the strings of the page language, so a field that asks for another one breaks the screen.
  type All = Parameters<typeof registerFallbackDicts>[0];
  beforeAll(() => registerFallbackDicts({ bn: dict.bn } as unknown as All));
  afterAll(() => registerFallbackDicts(dict as unknown as All));

  test("a section saves exactly what is typed, parentheses and all", async () => {
    const sent: { url: string; body: unknown }[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
      sent.push({ url: String(url), body: init?.body ? JSON.parse(init.body as string) : null });
      return new Response(JSON.stringify({ data: { saved: true } }), { status: 200 });
    });
    show(shapeAdmin(row));
    fireEvent.click(screen.getByRole("button", { name: /(বদলান|Edit): Problem$/ }));
    const text = screen.getByRole("textbox", { name: /^(লেখা|Text)/ });
    fireEvent.change(text, { target: { value: "Try the tour (demo)." } });
    fireEvent.click(screen.getByRole("button", { name: /^(সেভ করে রাখুন|Save draft)$/ }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toEqual({ url: "/api/v1/admin/docs/sections/problem", body: { action: "save", heading: "Problem", text: "Try the tour (demo)." } });
  });
  test("without the tables nothing can be saved", () => {
    show(shapeAdmin(null));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^(সেভ করুন|Save)$/ })).toBeDisabled();
  });
});
