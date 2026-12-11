import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { render } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import SampleCasePhoto from "@/components/office/SampleCasePhoto";
import { dict } from "@/lib/i18n";
import { CATEGORIES } from "@/lib/categories";
import { DEMO_CASES } from "@/lib/demo/cases";
import { SAMPLE_DUPLICATE } from "@/lib/demo/samples";
import { DEMO_PHOTOS } from "@/lib/demoPhotos";
import { SAMPLE_SPOTS } from "@/lib/demoSampleSpots";
import { simulate } from "@/lib/demo-sim";
import type { IssueStatus, Status } from "@/lib/types";

const root = path.resolve(__dirname, "../..");
const num = (ref: string) => ref.slice(-4);
const realRef = (ref: string) => ref.replace("JKD-", "JK-");

/** What the seed script loads: the demo cases in Bangla, oldest first so "latest" lists them in the same order as the demo. */
const seedRows = [...DEMO_CASES]
  .sort((a, b) => b.days - a.days || a.ref.localeCompare(b.ref))
  .map((c) => ({
    ref: realRef(c.ref), category: c.category, status: c.detail, title: c.title.bn, area: c.area.bn, description: c.description.bn,
    ...SAMPLE_SPOTS[num(c.ref)], similar: c.ref === SAMPLE_DUPLICATE.ref ? [realRef(SAMPLE_DUPLICATE.of)] : [],
  }));

const LEGACY: Partial<Record<IssueStatus, Status>> = { submitted: "received", under_review: "received", acknowledged: "acknowledged", in_progress: "acknowledged", referred_to_authority: "referred", resolved: "resolved" };

describe("sample problems", () => {
  it("every category has three to five", () => {
    for (const cat of CATEGORIES) {
      const n = DEMO_CASES.filter((c) => c.category === cat).length;
      expect(n, cat).toBeGreaterThanOrEqual(3);
      expect(n, cat).toBeLessThanOrEqual(5);
    }
  });

  it("the demo list and its category filter return them", async () => {
    for (const cat of CATEGORIES) {
      const rows = (await simulate(`/issues?category=${cat}`, { method: "GET" }))!.data as { category: string; is_sample: boolean; location: unknown }[];
      expect(rows.length, cat).toBeGreaterThanOrEqual(3);
      expect(rows.every((r) => r.category === cat && r.is_sample && r.location), cat).toBe(true);
    }
  });

  it("has unique numbers and a mix of statuses with a matching timeline", () => {
    expect(new Set(DEMO_CASES.map((c) => c.ref)).size).toBe(DEMO_CASES.length);
    expect(new Set(DEMO_CASES.map((c) => c.detail)).size).toBeGreaterThanOrEqual(5);
    for (const c of DEMO_CASES) {
      expect(c.steps[c.steps.length - 1].status, c.ref).toBe(LEGACY[c.detail]);
      const after = c.steps.map((s) => s.after);
      expect(after, c.ref).toEqual([...after].sort((a, b) => a - b));
      expect(Math.max(...after), c.ref).toBeLessThanOrEqual(c.days);
    }
  });

  it("Bangla is plain: no Latin letters or ASCII digits, no office words, short sentences", () => {
    const formal = /(অভিযোগ|দাখিল|প্রদান করুন|নিবন্ধন|সংশ্লিষ্ট|কার্যালয়|প্রস্তাবনা|(?<!বি)জ্ঞাপন|প্রেরণ|উন্মুক্ত|বিজ্ঞপ্তি|অবস্থান নির্ধারণ|সংযুক্ত|পর্যবেক্ষণ|সম্পাদনা|গ্রহণ)/;
    const sadhu = /(করিয়া|হইবে|হইয়া|করিবেন|করিতে|দিয়াছে|যাইবে|হইতে|কর্তৃক|তাহা|যাহা|হইল)/;
    for (const c of DEMO_CASES) {
      for (const s of [c.title.bn, c.description.bn, c.area.bn, DEMO_PHOTOS[c.ref].alt.bn]) {
        expect(s, c.ref).not.toMatch(/[A-Za-z0-9]/);
        expect(s, c.ref).not.toMatch(formal);
        expect(s, c.ref).not.toMatch(sadhu);
        for (const sentence of s.split(/[।?!;]/)) expect(sentence.trim().split(/\s+/).length, `${c.ref}: ${sentence}`).toBeLessThanOrEqual(20);
      }
      expect(c.title.en && c.description.en && c.area.en && DEMO_PHOTOS[c.ref].alt.en, c.ref).toBeTruthy();
    }
  });

  it("every sample has its own freely licensed photo with a credit, the same one for the seeded database row", () => {
    for (const c of DEMO_CASES) {
      const p = DEMO_PHOTOS[c.ref];
      expect(p, c.ref).toBeDefined();
      expect(DEMO_PHOTOS[realRef(c.ref)], c.ref).toBe(p);
      expect(p.licence, c.ref).toMatch(/^(CC0|Public domain|CC BY(-SA)? [234]\.0)$/);
      expect(p.licenceUrl, c.ref).toMatch(/^https:\/\//);
      expect(p.source, c.ref).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(p.author.trim(), c.ref).not.toBe("");
      const file = path.join(root, "public", p.src);
      expect(existsSync(file), p.src).toBe(true);
      expect(statSync(file).size, p.src).toBeLessThanOrEqual(100_000);
      expect(p.at, c.ref).toEqual(SAMPLE_SPOTS[num(c.ref)]);
      expect(p.at!.lat, c.ref).toBeCloseTo(c.lat, 4);
      expect(p.at!.lng, c.ref).toBeCloseTo(c.lng, 4);
    }
    // One photo, one problem: no file and no source picture appears twice (a JKD- and its JK- twin are one entry).
    const all = [...new Set(Object.values(DEMO_PHOTOS))];
    expect(new Set(all.map((p) => p.src)).size).toBe(all.length);
    expect(new Set(all.map((p) => decodeURIComponent(p.source))).size).toBe(all.length);
  });

  it("the office case page shows the same photo and credit, and nothing for a real report", () => {
    const shown = render(createElement(SampleCasePhoto, { refId: "JK-2026-0105", t: dict.en, lang: "en" }));
    expect(shown.getByRole("img").getAttribute("src")).toBe("/demo/issues/JKD-2026-0105.webp");
    expect(shown.getByRole("img").getAttribute("alt")).toBe(DEMO_PHOTOS["JK-2026-0105"].alt.en);
    expect(shown.getByText(dict.en.arDemoPhoto)).toBeTruthy();
    expect(shown.getByRole("link").getAttribute("href")).toBe(DEMO_PHOTOS["JK-2026-0105"].source);
    shown.unmount();
    expect(render(createElement(SampleCasePhoto, { refId: "JK-2026-4821", t: dict.en, lang: "en" })).container.innerHTML).toBe("");
  });

  it("the database seed file holds the same cases (rewrite it with UPDATE_SAMPLES=1)", () => {
    const file = path.join(root, "supabase/seed/data/sample-issues.json");
    if (process.env.UPDATE_SAMPLES === "1") {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, `${JSON.stringify(seedRows, null, 1)}\n`);
    }
    expect(JSON.parse(readFileSync(file, "utf8"))).toEqual(seedRows);
    // Reference numbers below the sequence for real reports (it starts at 1001), so they can never collide.
    expect(seedRows.every((r) => /^JK-2026-0\d{3}$/.test(r.ref))).toBe(true);
  });
});
