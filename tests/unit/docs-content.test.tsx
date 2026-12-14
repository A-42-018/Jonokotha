import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import DocsTools from "@/components/docs/DocsTools";
import Markup from "@/components/docs/Markup";
import { DEFAULT_SECTIONS } from "@/lib/docs/defaults";
import { parseDoc, parseInline, safeDocHref, type Block } from "@/lib/docs/markup";
import { featureState } from "@/lib/docs/present";
import { SECTION_KEYS } from "@/lib/docs/sections";
import { envSwitches } from "@/lib/docs/view";

const data = { switches: null, stats: null, team: { name: null, members: [] } };

describe("the text format is safe", () => {
  test("only web, mail, own-page and anchor links", () => {
    for (const ok of ["https://example.org", "mailto:a@example.test", "#results", "/report", "/issue/JK-1"]) expect(safeDocHref(ok), ok).toBe(ok);
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "//evil.example", "/\\evil.example", "vbscript:x", "report", " "]) expect(safeDocHref(bad), bad).toBeNull();
    expect(parseInline("[x](javascript:alert)")).toEqual([{ t: "text", v: "[x](javascript:alert)" }]);
  });
  test("typed HTML is shown as text", () => {
    const { container } = render(<Markup source={"<img src=x onerror=alert(1)>\n\n<script>alert(2)</script>\n\n[go](javascript:alert(3))"} data={data} />);
    expect(container.querySelector("img, script, a")).toBeNull();
    expect(container.textContent).toContain("<script>alert(2)</script>");
  });
  test("diagrams, tables and the team draw from the text", () => {
    render(<Markup source={"```diagram layers\nAPI: Routes; Jobs (queue)\n```\n\n```team\n```\n\n| A | B |\n|---|---|\n| 1 | 2 |"} data={{ ...data, team: { name: "Team One", members: [{ id: "a", name: "Test Person", role: "Lead", email: null, photo: null }] } }} />);
    expect(screen.getByText("Routes")).toBeInTheDocument();
    expect(screen.getByText("queue")).toBeInTheDocument();
    expect(screen.getByText("TP")).toBeInTheDocument();     // the fallback avatar is the initials
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });
});

describe("the built-in page", () => {
  const blocks = (b: string) => parseDoc(b);
  const all = SECTION_KEYS.map((k) => [k, DEFAULT_SECTIONS[k]] as const);
  const inline = (b: Block): string[] => b.t === "p" || b.t === "note" || b.t === "heading" ? [b.text] : b.t === "list" ? b.items : b.t === "table" ? [...b.head, ...b.rows.flat()] : b.t === "flow" ? [...b.steps.map((s) => s.text), b.loop] : [];

  test("every section has a title and text within the editor's limits", () => {
    for (const [k, s] of all) {
      expect(s.title.length, k).toBeGreaterThan(0);
      expect(s.title.length, k).toBeLessThanOrEqual(120);
      expect(s.body.length, k).toBeLessThanOrEqual(20_000);
      expect(blocks(s.body).some((b) => b.t === "code"), `${k} has an unknown block`).toBe(false);
    }
  });
  test("every link in it leads somewhere that exists", () => {
    const app = path.join(process.cwd(), "src/app");
    for (const [k, s] of all) {
      for (const text of blocks(s.body).flatMap(inline)) {
        for (const p of parseInline(text)) {
          if (p.t !== "link") continue;
          if (p.href.startsWith("#")) expect(SECTION_KEYS, `${k}: ${p.href}`).toContain(p.href.slice(1));
          else if (p.href.startsWith("/")) expect(existsSync(path.join(app, p.href, "page.tsx")), `${k}: ${p.href}`).toBe(true);
        }
      }
    }
  });
  test("every switch the feature matrix names exists, so no row is silently unsynced", () => {
    const dir = path.join(process.cwd(), "supabase/migrations");
    const sql = readdirSync(dir).map((f) => readFileSync(path.join(dir, f), "utf8")).join("\n");
    const rows = blocks(DEFAULT_SECTIONS.features.body).flatMap((b) => (b.t === "features" ? b.items : []));
    expect(rows.length).toBeGreaterThan(30);
    for (const row of rows) {
      for (const s of row.switches) {
        if (s.startsWith("env:")) expect(envSwitches(), `${row.name}: ${s}`).toHaveProperty(s);
        else expect(sql, `${row.name}: ${s}`).toMatch(new RegExp(`\\('${s}',\\s*(true|false)|create_feature_flag\\('${s}'`));
      }
    }
  });
  test("a row follows its switches, and keeps its written state when they cannot be read", () => {
    const row = { status: "upcoming" as const, switches: ["a", "env:b"] };
    expect(featureState(row, { a: true, "env:b": true })).toEqual({ status: "current", synced: true });
    expect(featureState(row, { a: true, "env:b": false })).toEqual({ status: "upcoming", synced: true });
    expect(featureState({ status: "planned", switches: ["a"] }, { a: false })).toEqual({ status: "planned", synced: true });
    expect(featureState(row, null)).toEqual({ status: "upcoming", synced: false });
    expect(featureState(row, { a: true })).toEqual({ status: "upcoming", synced: false });
  });
});

describe("search", () => {
  test("marks the section and both of its links (phone list and side column)", () => {
    const { container } = render(
      <>
        <DocsTools />
        <ul><li data-doc-nav="a">A</li><li data-doc-nav="b">B</li></ul>
        <ul><li data-doc-nav="a">A</li><li data-doc-nav="b">B</li></ul>
        <section data-doc-section="a">open311 reports</section>
        <section data-doc-section="b">team</section>
      </>,
    );
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Open311" } });
    const missed = [...container.querySelectorAll("[data-miss]")].map((e) => e.getAttribute("data-doc-nav") ?? e.getAttribute("data-doc-section"));
    expect(missed).toEqual(["b", "b", "b"]);
    expect(screen.getByRole("status").textContent).toBe("1 section matches.");
  });
});
