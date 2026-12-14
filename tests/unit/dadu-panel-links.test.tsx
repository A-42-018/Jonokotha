import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RouterContext } from "next/dist/shared/lib/router-context.shared-runtime";
import type { ContextType } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import DaduLauncher from "@/components/dadu/DaduLauncher";
import type { Block } from "@/lib/helper/types";

vi.mock("next/navigation", () => ({ usePathname: () => "/about", useRouter: () => ({ push: vi.fn() }) }));

const ANSWER = "আমার সমস্যাগুলো পাতায় দেখুন।";
const blocks: Block[] = [
  { type: "text", text: ANSWER },
  { type: "link", href: "/me", label: "আমার সমস্যাগুলো" },
  { type: "handoff", links: [{ href: "/help", label: "সহায়তা" }, { href: "/feedback", label: "মতামত" }] },
];
const push = vi.fn(async () => true);

/** The launcher with an earlier answer, under a stub router, so the real `next/link` decides what counts as a navigation. */
async function openMina() {
  const router = { push, prefetch: vi.fn(async () => {}), beforePopState: vi.fn() } as unknown as ContextType<typeof RouterContext>;
  render(<RouterContext.Provider value={router}><DaduLauncher label="সাহায্য" short="মিনা" /></RouterContext.Provider>);
  fireEvent.click(launcher());
  await screen.findByRole("dialog");
}
const launcher = () => document.querySelector<HTMLButtonElement>("[data-dadu-launcher]")!;

beforeEach(() => {
  push.mockClear();
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia;
  Element.prototype.scrollTo = vi.fn() as unknown as typeof Element.prototype.scrollTo;
  sessionStorage.setItem("jonokotha:dadu:v1", JSON.stringify([{ id: 1, from: "user", text: "খোঁজ কীভাবে নেব?" }, { id: 2, from: "bot", blocks }]));
});

test.each([["link", /আমার সমস্যাগুলো →/, "/me"], ["handoff", "মতামত", "/feedback"]])("a plain tap on a %s answer opens the page, closes the panel and keeps the conversation", async (_type, name, href) => {
  await openMina();
  fireEvent.click(screen.getByRole("link", { name }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(push).toHaveBeenCalledTimes(1);
  expect(push.mock.calls[0]).toContain(href);
  expect(launcher()).toHaveFocus();
  fireEvent.click(launcher());
  expect(await screen.findByText(ANSWER)).toBeInTheDocument();
});

test.each([["ctrl", { ctrlKey: true }], ["cmd", { metaKey: true }], ["shift", { shiftKey: true }]])("a %s click (new tab or window) leaves the panel open", async (_key, init) => {
  const stop = new AbortController();
  await openMina();
  // jsdom cannot open a tab. Stop it at the window, after React has handled the click: next/link ignores an event that is already prevented.
  window.addEventListener("click", (e) => e.preventDefault(), { signal: stop.signal });
  for (const link of [screen.getByRole("link", { name: /আমার সমস্যাগুলো →/ }), screen.getByRole("link", { name: "মতামত" })]) {
    fireEvent.click(link, init);
  }
  stop.abort();
  expect(push).not.toHaveBeenCalled();
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});
