import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { daysToFix, loadResults, loadSolvedCount, pickBeforeAfter } from "@/lib/results";
import { SolvedCounter } from "@/components/citizen/HomeBlocks";
import { dict } from "@/lib/i18n";

let lang: "bn" | "en" = "en";
vi.mock("@/lib/i18n", async (orig) => ({ ...(await orig<typeof import("@/lib/i18n")>()), getLang: async () => lang }));

/** A chainable stand-in for the Supabase query builder: every filter returns itself, awaiting it gives `result`. */
function query(result: unknown) {
  const calls: [string, unknown[]][] = [];
  const q: Record<string, unknown> = {};
  for (const m of ["select", "eq", "in", "not", "order", "limit", "gte"]) q[m] = (...a: unknown[]) => { calls.push([m, a]); return q; };
  q.then = (res: (v: unknown) => unknown) => Promise.resolve(result).then(res);
  return { q, calls };
}

const issue = (id: string, resolved: string | null, extra = {}) => ({ id, ref: `JK-${id}`, title: `Title ${id}`, category: "roads", area: "Mirpur", created_at: "2026-11-01T00:00:00Z", resolved_at: resolved, resolution_note: "Fixed the road.", is_demo: false, ...extra });
const media = (issue_id: string, at: string, path = `${issue_id}/${at}.jpg`) => ({ issue_id, storage_path: path, caption: null, width: 800, height: 600, created_at: at });

function fakeSvc(issues: unknown[], photos: unknown[]) {
  const iq = query({ data: issues, error: null }), mq = query({ data: photos, error: null });
  const sign = vi.fn(async (paths: string[]) => ({ data: paths.map((p) => ({ path: p, signedUrl: `https://cdn.test/${p}` })) }));
  const svc = { from: (t: string) => (t === "issues" ? iq.q : mq.q), storage: { from: () => ({ createSignedUrls: sign }) } } as unknown as SupabaseClient;
  return { svc, iq, mq, sign };
}

describe("results data", () => {
  it("counts days to fix and never goes negative", () => {
    expect(daysToFix("2026-11-01T00:00:00Z", "2026-11-15T00:00:00Z")).toBe(14);
    expect(daysToFix("2026-11-15T00:00:00Z", "2026-11-01T00:00:00Z")).toBe(0);
  });

  it("picks the last photo before the fix and the first one after it", () => {
    const p = pickBeforeAfter("2026-11-10T00:00:00Z", [media("a", "2026-11-12T00:00:00Z"), media("a", "2026-11-02T00:00:00Z"), media("a", "2026-11-05T00:00:00Z"), media("a", "2026-11-11T00:00:00Z")]);
    expect(p?.before.created_at).toBe("2026-11-05T00:00:00Z");
    expect(p?.after.created_at).toBe("2026-11-11T00:00:00Z");
    expect(pickBeforeAfter("2026-11-10T00:00:00Z", [media("a", "2026-11-02T00:00:00Z")])).toBeNull();
    expect(pickBeforeAfter("2026-11-10T00:00:00Z", [media("a", "2026-11-12T00:00:00Z")])).toBeNull();
  });

  it("shows only issues with both a before and an after photo, reading approved public photos only", async () => {
    const { svc, iq, mq } = fakeSvc(
      [issue("1", "2026-11-10T00:00:00Z"), issue("2", "2026-11-09T00:00:00Z")],
      [media("1", "2026-11-02T00:00:00Z"), media("1", "2026-11-11T00:00:00Z"), media("2", "2026-11-03T00:00:00Z")],
    );
    const r = await loadResults(svc);
    expect(r.ok && r.data.map((x) => x.ref)).toEqual(["JK-1"]);
    expect(r.ok && r.data[0]).toMatchObject({ days: 9, before: { url: "https://cdn.test/1/2026-11-02T00:00:00Z.jpg" }, after: { url: "https://cdn.test/1/2026-11-11T00:00:00Z.jpg" } });
    expect(iq.calls).toContainEqual(["eq", ["public_visibility", true]]);
    expect(iq.calls).toContainEqual(["in", ["status", ["resolved", "closed"]]]);
    expect(mq.calls).toContainEqual(["eq", ["visibility", "public"]]);
    expect(mq.calls).toContainEqual(["eq", ["moderation_status", "approved"]]);
  });

  it("returns an empty list (not an error) when nothing is resolved, and fails without a service client", async () => {
    expect(await loadResults(fakeSvc([], []).svc)).toEqual({ ok: true, data: [] });
    expect(await loadResults(null)).toEqual({ ok: false });
  });

  it("counts resolved and closed public issues", async () => {
    const { q, calls } = query({ count: 42, error: null });
    expect(await loadSolvedCount({ from: () => q } as unknown as SupabaseClient)).toEqual({ ok: true, data: 42 });
    expect(calls).toContainEqual(["in", ["status_detail", ["resolved", "closed"]]]);
    expect(calls).toContainEqual(["eq", ["is_demo", false]]);
    const bad = query({ count: null, error: { message: "x" } });
    expect(await loadSolvedCount({ from: () => bad.q } as unknown as SupabaseClient)).toEqual({ ok: false });
  });
});

describe("Home problems-solved counter", () => {
  it.each(["bn", "en"] as const)("in %s shows the number and links to the results page", (l) => {
    const t = dict[l];
    render(<SolvedCounter t={t} lang={l} solved={{ ok: true, data: 42 }} />);
    const s = screen.getByRole("region", { name: t.hmSolvedTitle });
    expect(s).toHaveTextContent(l === "bn" ? "৪২" : "42");
    expect(within(s).getByRole("link", { name: t.hmSolvedLink })).toHaveAttribute("href", "/results");
  });
  it("hides small numbers and disappears when the count failed", () => {
    const { container, rerender } = render(<SolvedCounter t={dict.en} lang="en" solved={{ ok: true, data: 3 }} />);
    expect(container).toHaveTextContent(dict.en.rsCountFew);
    rerender(<SolvedCounter t={dict.en} lang="en" solved={{ ok: false }} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("Results page", () => {
  beforeEach(() => { lang = "en"; vi.resetModules(); });

  async function renderPage(count: unknown, issues: unknown[], photos: unknown[]) {
    const { svc } = fakeSvc(issues, photos);
    vi.doMock("@/lib/supabase/service", () => ({ serviceClient: () => svc }));
    vi.doMock("@/lib/supabase/server", () => ({ supabaseServer: async () => ({ from: () => query(count).q }) }));
    const { default: Results } = await import("@/app/results/page");
    render(await Results());
  }

  it("shows the count, how results are checked, and before/after photos with alt text", async () => {
    await renderPage({ count: 12, error: null }, [issue("1", "2026-11-10T00:00:00Z")], [media("1", "2026-11-02T00:00:00Z"), media("1", "2026-11-11T00:00:00Z")]);
    const t = dict.en;
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(t.rsTitle);
    expect(screen.getByRole("region", { name: t.rsCountLabel })).toHaveTextContent("12");
    expect(screen.getByRole("heading", { name: t.rsHowTitle })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Before the work: Title 1" })).toHaveAttribute("src", "https://cdn.test/1/2026-11-02T00:00:00Z.jpg");
    expect(screen.getByRole("img", { name: "After the work: Title 1" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: t.rsOpen })).toHaveAttribute("href", "/issue/JK-1");
    expect(screen.getByText("Fixed the road.")).toBeInTheDocument();
  });

  it("says plainly when there are no verified results yet", async () => {
    await renderPage({ count: 0, error: null }, [], []);
    expect(screen.getByText(dict.en.rsEmpty)).toBeInTheDocument();
    expect(screen.getByRole("region", { name: dict.en.rsCountLabel })).toHaveTextContent(dict.en.rsCountFew);
  });
});
