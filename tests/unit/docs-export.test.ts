import { describe, expect, test } from "vitest";
import { toMarkdown } from "@/lib/docs/export";
import { builtinView } from "@/lib/docs/view";
import type { DocsView } from "@/lib/docs/types";

const base = "https://example.test";
const view = (body: string, over: Partial<DocsView> = {}): DocsView => ({
  ...builtinView(), sections: [{ key: "problem", group: "pitch", title: "Problem", body, updatedAt: null, draft: false }], ...over,
});

describe("Markdown export", () => {
  test("the whole built-in page: both groups, every title, diagrams as lists, no leftover fences", () => {
    const md = toMarkdown(builtinView(), base, new Date("2026-12-15T00:00:00Z"));
    expect(md).toContain("# Jonokotha (জনকথা): live docs");
    expect(md).toContain("## Pitch");
    expect(md).toContain("## Technical");
    for (const s of builtinView().sections) expect(md).toContain(`### ${s.title}`);
    expect(md).toContain("- **API:**");
    expect(md).toContain("1. **Input:**");
    expect(md).toContain("| Feature | Status |");
    expect(md).not.toContain("```diagram");
    expect(md).not.toContain("```features");
    expect(md).toContain("Live figures are not available.");
  });
  test("site links work from a file", () => {
    const md = toMarkdown(view("[Report](/report) and [results](#results) and [out](https://example.org/a)"), base);
    expect(md).toContain("[Report](https://example.test/report)");
    expect(md).toContain("[results](https://example.test/docs#results)");
    expect(md).toContain("[out](https://example.org/a)");
  });
  test("typed text cannot become HTML or a script link in the file", () => {
    const md = toMarkdown(view("<img src=x onerror=alert(1)> and [click](javascript:alert(1))\n\n| <b> | b |\n|---|---|\n| a\\ | <script> |"), base);
    expect(md).not.toMatch(/<(img|script|b)\b/);
    expect(md).not.toMatch(/\]\(javascript:/);
  });
  test("figures are written out, small counts stay hidden, and switches set the feature state", () => {
    const stats = { generated_at: "2026-12-15T06:00:00Z", min_group_size: 5, reports: 40, reports_30d: null, answered: null, resolved: null, areas_with_reports: null, accounts: 12, areas_with_offices: null, events_total: 90, events_30d: 9, events_by_name: [{ name: "report_started", count: 9 }], features_on: 3, features_total: 9 };
    const md = toMarkdown(view("```live\n```\n\n```live usage\n```\n\n```features\nA | current | polls\nB | current | surveys\nC | planned\n```", { stats, switches: { polls: true, surveys: false } }), base);
    expect(md).toContain("| Reports submitted | 40 |");
    expect(md).toContain("| Reports in the last 30 days | fewer than 5 |");
    expect(md).toContain("| report started | 9 |");
    expect(md).toContain("| A | Current |");
    expect(md).toContain("| B | Upcoming |");
    expect(md).toContain("| C | Planned |");
  });
  test("a member's email is written only when the page was given it", () => {
    const members = [{ id: "a", name: "Shown Person", role: "Lead", email: "shown@example.test", photo: null }, { id: "b", name: "Quiet Person", role: "Design", email: null, photo: null }];
    const md = toMarkdown(view("```team\n```", { team: { name: "Team One", members } }), base);
    expect(md).toContain("**Team One**");
    expect(md).toContain("- Shown Person, Lead, shown@example.test");
    expect(md).toContain("- Quiet Person, Design\n");
  });
});
