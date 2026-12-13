import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** NT-M1: the ministry pages in a real browser, fed by the labelled demo samples (no database). Run with PW_NT=1. */
test.skip(process.env.PW_NT !== "1", "the office pages exist only with the notices-track build flag (PW_NT=1)");

const violations = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`);
const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const lang of ["bn", "en"] as const) {
  const T = lang === "bn"
    ? { title: "মন্ত্রণালয় ও সরকারি দপ্তর", body: "কল্পনগর সেবা মন্ত্রণালয়", stats: "কাজের হিসাব", structure: "গঠন", child: "কল্পনগর সেবা অধিদপ্তর", people: "দায়িত্বে যাঁরা", person: "কল্পনগরের দায়িত্বপ্রাপ্ত ব্যক্তি", note: "এই সংখ্যাগুলো দপ্তরের কাজের। কোনো ব্যক্তির মূল্যায়ন নয়।" }
    : { title: "Ministries and government offices", body: "Kolponagar Services Ministry", stats: "Work figures", structure: "Structure", child: "Kolponagar Services Department", people: "People in charge", person: "Kolponagar office holder", note: "These figures describe the ministry, not an assessment of the person." };

  test(`directory, one office and its people (${lang})`, async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: "jk_demo", value: "1", url: baseURL! }, { name: "lang", value: lang, url: baseURL! }]);
    const clean = async () => { expect(await violations(page)).toEqual([]); expect(await noSideScroll(page)).toBeLessThanOrEqual(0); };
    await page.goto("/gov");
    await expect(page.getByRole("heading", { level: 1, name: T.title })).toBeVisible();
    await clean();
    await page.getByRole("link", { name: T.body, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: T.body })).toBeVisible();
    await clean();
    await page.getByRole("link", { name: T.stats, exact: true }).click();
    await expect(page.getByRole("table").first()).toBeVisible();
    await clean();
    await page.getByRole("link", { name: T.structure, exact: true }).click();
    await expect(page.getByRole("link", { name: T.child })).toBeVisible();
    await page.getByRole("link", { name: T.people, exact: true }).click();
    await page.getByRole("link", { name: T.person }).click();
    await expect(page.getByText(T.note)).toBeVisible();
    await clean();
  });
}
