import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkPlain, readingCheck } from "@/lib/ai/plain";
import { dict } from "@/lib/i18n";
import { PLAIN_PAGES } from "@/lib/plain/pages";

/** WP 6: each simple-language line is checked sentence by sentence against the original lines it summarises, in both languages. */
const get = (lang: "bn" | "en", k: string) => (dict[lang] as unknown as Record<string, string>)[k];

describe("simple-language pages say only what the original says", () => {
  for (const [page, lines] of Object.entries(PLAIN_PAGES)) {
    for (const lang of ["bn", "en"] as const) {
      it(`${page} (${lang})`, () => {
        for (const l of lines) {
          const plain = get(lang, l.plain);
          const originals = l.from.map((k) => get(lang, k));
          expect(plain, l.plain).toBeTruthy();
          expect(originals.every(Boolean), l.from.join()).toBe(true);
          const r = checkPlain(plain, originals);
          expect(r.unsupported, `${l.plain}: ${plain}`).toEqual([]);
        }
      });
    }
    it(`${page}: Bangla lines read easily (short sentences, no office words)`, () => {
      for (const l of lines) expect(readingCheck(get("bn", l.plain), "bn").issues, l.plain).toEqual([]);
    });
  }
});

describe("the sentence check catches what a plain version must not add", () => {
  const orig = ["অফিস নির্দিষ্ট সময়ে উত্তর দিতে বাধ্য নয়। বিপদে ৯৯৯-এ ফোন করুন।"];
  it("accepts a faithful short version", () => {
    expect(checkPlain("বিপদে ৯৯৯-এ ফোন করুন। অফিস সময় ধরে উত্তর দিতে বাধ্য নয়।", orig).ok).toBe(true);
  });
  it("flags a new number", () => expect(checkPlain("অফিস ৫ দিনে উত্তর দেবে না।", orig).unsupported.map((f) => f.kind)).toContain("number"));
  it("flags a new date", () => expect(checkPlain("১২ মার্চ উত্তর আসবে, তা নয়।", orig).unsupported.map((f) => f.kind)).toContain("date"));
  it("flags a new place", () => expect(checkPlain("স্টেশন রোড এলাকায় ফোন করুন না।", orig).unsupported.map((f) => f.kind)).toContain("place"));
  it("flags a new promise", () => expect(checkPlain("অফিস অবশ্যই উত্তর দেবে। এটা নয়।", orig).unsupported.map((f) => f.kind)).toContain("promise"));
  it("flags a lost 'not'", () => expect(checkPlain("অফিস উত্তর দেবে।", orig).unsupported.map((f) => f.kind)).toContain("negation"));
  it("works in English too", () => {
    const o = ["Offices are not obliged to reply within a set time."];
    expect(checkPlain("Offices need not reply within 3 days, not ever.", o).unsupported.map((f) => f.kind)).toContain("number");
    expect(checkPlain("Offices must reply.", o).unsupported.map((f) => f.kind)).toContain("negation");
    expect(checkPlain("Offices are not obliged to reply on time.", o).ok).toBe(true);
  });
});

describe("reading check", () => {
  it("passes short everyday sentences", () => expect(readingCheck("আপনার সমস্যা পেয়েছি। কাল দেখব।").ok).toBe(true));
  it("flags a long sentence", () => {
    const r = readingCheck("আমরা আপনার পাঠানো সমস্যাটি পেয়েছি এবং এলাকার দায়িত্বে থাকা অফিসে সেটি আজ সকালে পাঠিয়ে দিয়েছি যাতে তারা খুব দ্রুত দেখে।");
    expect(r.issues.map((i) => i.kind)).toContain("long");
  });
  it("flags office words and suggests an everyday word", () => {
    const r = readingCheck("আপনার অভিযোগ দাখিল হয়েছে।");
    expect(r.issues.filter((i) => i.kind === "formal").map((i) => i.plain)).toEqual(["সমস্যা", "জমা"]);
  });
  it("does not flag Bangla formal words in an English text", () => expect(readingCheck("Your report was received.", "en").ok).toBe(true));
});

describe("report, tracking and privacy have a simple version too (f-reader)", () => {
  it("the privacy page shows the plain card and the original anchor", () => {
    const src = readFileSync("src/app/privacy/page.tsx", "utf8");
    expect(src).toContain('<PlainSummary t={t} page="privacy" />');
    expect(src).toContain('id="original"');
  });
  it("the report and tracking pages fold the card away and point to the help page", () => {
    expect(readFileSync("src/app/report/page.tsx", "utf8")).toContain('page="report" originalHref="/help" compact');
    expect(readFileSync("src/components/issue/IssueView.tsx", "utf8")).toContain('page="tracking" originalHref="/help" compact');
  });
  it("every card says the Bangla wording awaits a native-speaker review", () => {
    expect(dict.en.fpPlReview).toMatch(/native Bangla speaker has not reviewed/);
    expect(dict.bn.fpPlReview).toBeTruthy();
    expect(readFileSync("src/components/PlainSummary.tsx", "utf8")).toContain("t.fpPlReview");
  });
});

describe("pages keep the original one tap away", () => {
  for (const [file, page] of [["terms", "terms"], ["about", "about"], ["accessibility", "accessibility"]] as const) {
    it(`${file} page shows the plain card and the original anchor`, () => {
      const src = readFileSync(`src/app/${file}/page.tsx`, "utf8");
      expect(src).toContain(`<PlainSummary t={t} page="${page}" />`);
      expect(src).toContain('id="original"');
    });
  }
});
