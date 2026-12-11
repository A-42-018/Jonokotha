import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import DisasterBanner from "@/components/citizen/DisasterBanner";
import { loadDisasterMode } from "@/lib/disaster";
import { dict } from "@/lib/i18n";

/** P5-7: the warning residents see. */
describe("flood and cyclone banner", () => {
  it("shows the emergency number, the steps for that danger and the office's note", () => {
    const html = renderToStaticMarkup(<DisasterBanner t={dict.en} lang="en" mode={{ kind: "flood", note: "Shelter open at the school.", ends_at: "2026-12-20T00:00:00Z" }} />);
    expect(html).toContain('href="tel:999"');
    expect(html).toContain("Flood warning");
    expect(html).toContain(dict.en.dmFlood1);
    expect(html).not.toContain(dict.en.dmCyclone1);
    expect(html).toContain("Shelter open at the school.");
  });

  it("is simply absent when the database cannot answer", async () => {
    expect(await loadDisasterMode({ from: () => { throw new Error("down"); } } as never, "bd-017")).toBeNull();
  });
});
