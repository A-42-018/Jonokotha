import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import AreaBoard from "@/components/notices/AreaBoard";
import { composeBoard, PRINT_ITEMS, printItems, type BoardItem } from "@/lib/area-board";
import { dict } from "@/lib/i18n";

/** NT-P2: how one list becomes the sections of the area board, with a fixed clock. Rows are invented. */
const NOW = new Date("2027-03-10T06:00:00Z");
const item = (ref: string, over: Partial<BoardItem> = {}): BoardItem => ({
  item_type: "notice", ref, kind: "notice", title_bn: `নমুনা ${ref}`, title_en: `Sample ${ref}`, summary_bn: null, summary_en: null, issuer_type: "gov_body", issuer_ref: "sample",
  issuer_name_bn: "নমুনা দপ্তর", issuer_name_en: "Sample Office", scope_level: "national", published_at: "2027-03-09T00:00:00Z", closes_at: null, starts_at: null, source_url: null,
  state_label: "active", is_demo: true, ...over,
});
const ITEMS = [
  item("NT-1"), item("NT-2", { scope_level: "district" }), item("NT-3", { scope_level: "union" }), item("NT-4", { state_label: "withdrawn" }), item("NT-5", { state_label: "closed" }),
  item("A-1", { item_type: "announcement" }), item("L-new", { item_type: "alert" }), item("L-old", { item_type: "alert", published_at: "2027-03-01T00:00:00Z" }),
  item("E-2", { item_type: "event", starts_at: "2027-03-20T00:00:00Z" }), item("E-1", { item_type: "event", starts_at: "2027-03-12T00:00:00Z" }),
  item("E-past", { item_type: "event", starts_at: "2027-03-01T00:00:00Z", state_label: "closed" }),
];
const refs = (x: BoardItem[]) => x.map((i) => i.ref);

describe("area board composition", () => {
  it("puts each item in one section; old alerts, past events and withdrawn or closed notices stay off", () => {
    const s = composeBoard(ITEMS, NOW, true);
    expect(refs(s.office)).toEqual(["A-1"]);
    expect(refs(s.alerts)).toEqual(["L-new"]);
    expect(refs(s.local)).toEqual(["NT-3"]);
    expect(refs(s.wider)).toEqual(["NT-1", "NT-2"]);
    expect(refs(s.events)).toEqual(["E-1", "E-2"]);
  });
  it("hides national notices when asked, and prints at most eight current items", () => {
    expect(refs(composeBoard(ITEMS, NOW, false).wider)).toEqual(["NT-2"]);
    const many = Array.from({ length: 20 }, (_, i) => item(`NT-${100 + i}`));
    expect(printItems(many, NOW)).toHaveLength(PRINT_ITEMS);
    expect(refs(printItems(ITEMS, NOW))).not.toContain("NT-4");
  });
  it.each(["bn", "en"] as const)("links only government notices to their own page (%s)", (lang) => {
    const t = dict[lang];
    render(<AreaBoard s={composeBoard(ITEMS, NOW, true)} t={t} lang={lang} />);
    expect(screen.getByRole("link", { name: lang === "bn" ? "নমুনা NT-3" : "Sample NT-3" })).toHaveAttribute("href", "/notices/NT-3");
    expect(within(screen.getByRole("region", { name: t.ntcAreaOffice })).queryByRole("link")).not.toBeInTheDocument();
  });
});
