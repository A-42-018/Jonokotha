import { describe, expect, it } from "vitest";
import { config } from "@/proxy";
import { WIDGET_HEADERS, widgetData, widgetHtml, type WidgetData } from "@/lib/widget";

/** P5-20: the area widget other sites put in a frame. */
const data: WidgetData = {
  key: "bd-017", nameBn: "ঢাকা-১৭", nameEn: "Dhaka-17", sample: false, reported: 12, inProgress: 3, resolved: 7,
  cases: [{ ref: "JK-2026-1005", title: `<img src=x onerror="alert(1)">`, status: "in_progress", created_at: "2026-12-01T05:00:00Z" }],
};

describe("area widget (P5-20)", () => {
  it("shows the counts and links back to the site, in both languages", () => {
    const en = widgetHtml(data, "en", "https://site.test");
    expect(en).toContain("Problems in Dhaka-17");
    expect(en).toContain("<b>12</b>Waiting");
    expect(en).toContain('href="https://site.test/issue/JK-2026-1005"');
    expect(en).toContain('href="https://site.test/report"');
    expect(widgetHtml(data, "bn", "https://site.test")).toContain("<b>১২</b>");
  });

  it("never lets report text become markup, and runs no script", () => {
    const html = widgetHtml(data, "en", "https://site.test");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<script");
    expect(WIDGET_HEADERS["content-security-policy"]).toContain("default-src 'none'");
    expect(WIDGET_HEADERS["content-security-policy"]).toContain("frame-ancestors *");
  });

  it("says when the data is a sample", () => {
    expect(widgetHtml({ ...data, sample: true }, "en", "https://site.test")).toContain("Sample data, not real");
    expect(widgetHtml(data, "en", "https://site.test")).not.toContain("Sample data");
  });

  it("answers nothing for a key that is not an area key, without asking the database", async () => {
    expect(await widgetData({} as never, "../../etc")).toBeNull();
  });

  it("is the only part of the site left out of the headers that forbid framing", () => {
    const matcher = new RegExp(`^${config.matcher[0]}$`);
    expect(matcher.test("/embed/bd-017")).toBe(false);
    for (const path of ["/", "/office", "/embedded", "/report"]) expect(matcher.test(path), path).toBe(true);
  });
});
