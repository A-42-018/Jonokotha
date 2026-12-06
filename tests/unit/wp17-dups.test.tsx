import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const inserted: unknown[] = [];
vi.mock("@/lib/supabase/service", () => ({
  serviceClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ eq: async () => ({ data: [] }) }) }) }), insert: (v: unknown) => { inserted.push(v); return { select: () => ({ single: async () => ({ data: { id: "s1" } }) }) }; } }) }),
}));
vi.mock("@/lib/ai/log", () => ({ logAiRun: vi.fn(async () => "run1") }));

import DuplicateModeNote from "@/components/ai/DuplicateModeNote";
import { BASELINE_MIN_SCORE, duplicateMode, suggestDuplicates } from "@/lib/ai/duplicates";
import { dict } from "@/lib/i18n";

const rows = [
  { id: "i1", ref: "JK-1", title: "Pothole on market road", description: "Big pothole near the market, bikes skid", area: "Ward 3", status: "new", created_at: "2026-11-01T00:00:00Z", constituency_id: "c1", category_id: "k1" },
  { id: "i2", ref: "JK-2", title: "Big pothole on market road", description: "Pothole near the market, bikes skid at night", area: "Ward 3", status: "new", created_at: "2026-11-02T00:00:00Z", constituency_id: "c1", category_id: "k1" },
  { id: "i3", ref: "JK-3", title: "Street vendors block footpath", description: "Vendors occupy pavement, people walk on road", area: "Ward 5", status: "new", created_at: "2026-11-03T00:00:00Z", constituency_id: "c1", category_id: "k1" },
];
function userSb() {
  const chain = (data: unknown) => { const q: Record<string, unknown> = {}; for (const k of ["eq", "not", "neq", "order", "limit"]) q[k] = () => q; q.maybeSingle = async () => ({ data: rows[0] }); q.returns = () => q; q.then = (r: (v: unknown) => void) => r({ data }); return q; };
  return { from: () => ({ select: () => chain(rows.slice(1)) }) } as never;
}

beforeEach(() => { delete process.env.EMBEDDINGS_BASE_URL; delete process.env.EMBEDDINGS_API_KEY; inserted.length = 0; });
afterEach(() => vi.unstubAllEnvs());

describe("duplicate finder without an embeddings key", () => {
  it("says it is the baseline, and the threshold is the one the evaluation measures", () => {
    expect(duplicateMode()).toBe("baseline");
    expect(BASELINE_MIN_SCORE).toBe(0.35);
  });
  it("matches by shared words, shows only the similar report, and stores a pending suggestion that a person decides", async () => {
    const out = await suggestDuplicates(userSb(), "i1", { actorId: "u1" });
    expect(out.mode).toBe("baseline");
    expect(out.available).toBe(true);
    expect(out.candidates.map((c) => c.ref)).toEqual(["JK-2"]);
    expect(out.candidates[0].reasons).toMatchObject({ method: "lexical_baseline", same_area_text: true });
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({ suggestion_type: "duplicate", payload: { master_ref: "JK-2" } });
  });
  it("with a key set the mode is embeddings", () => {
    vi.stubEnv("EMBEDDINGS_BASE_URL", "https://e.example.test/v1"); vi.stubEnv("EMBEDDINGS_API_KEY", "k");
    expect(duplicateMode()).toBe("embeddings");
  });
});

describe("DuplicateModeNote", () => {
  it("shows the baseline-only line for the baseline and nothing for the model", () => {
    const { container, rerender } = render(<DuplicateModeNote mode="baseline" />);
    expect(screen.getByText(dict.bn.dupBaseline)).toBeInTheDocument();
    rerender(<DuplicateModeNote mode="embeddings" />);
    expect(container).toBeEmptyDOMElement();
  });
});
