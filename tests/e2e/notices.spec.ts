import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * NT-P1: the public notice board in a real browser, fed by the labelled demo samples (cookie jk_demo=1). No database: the "not switched on" and live-data
 * states are not covered here. Run with PW_NT=1 so the build flag is on (npm run test:e2e:nt).
 */
test.skip(process.env.PW_NT !== "1", "the notice pages exist only with the notices-track build flag (PW_NT=1)");

async function demo(page: Page, baseURL: string, lang: "bn" | "en") {
  await page.context().addCookies([{ name: "jk_demo", value: "1", url: baseURL }, { name: "lang", value: lang, url: baseURL }]);
}
const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const violations = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`);

for (const lang of ["bn", "en"] as const) {
  const T = lang === "bn"
    ? { title: "সরকারি নোটিশ", job: "নমুনা: স্বেচ্ছাসেবক নেওয়া হবে", water: "নমুনা: বর্ষায় পানি ফুটিয়ে পান করুন", listings: "চাকরি, দরপত্র ও সচেতনতা", archive: "পুরোনো", empty: "এখানে এখনও কোনো নোটিশ নেই", apply: "দেখান", search: "শিরোনাম বা স্মারক নম্বর দিয়ে খুঁজুন", none: "এই বাছাইয়ে কিছু পাওয়া যায়নি", follow: "খবর রাখতে সাইন ইন করুন", print: "ছাপানোর পাতা", menu: "নোটিশ", warn: "শুধু সরকারি ওয়েবসাইটে আবেদন করুন। কেউ টাকা চাইলে তা প্রতারণা।", free: "সরকারি নোটিশ, বিনা খরচে ছাপা, এটি বিজ্ঞাপন নয়।", sort: "সাজানোর ধরন", alert: "জরুরি সতর্কবার্তা", partialText: "এই আসনের সব জায়গার তথ্য এখনও যোগ হয়নি। কিছু নোটিশ বাদ পড়তে পারে।" }
    : { title: "Government notices", job: "Sample: volunteers wanted", water: "Sample: boil drinking water in the rains", listings: "Jobs, tenders and campaigns", archive: "Archive", empty: "No notice here yet", apply: "Show", search: "Search by title or memo number", none: "Nothing matches these filters", follow: "Sign in to follow", print: "Page for printing", menu: "Notices", warn: "Apply only on the official website. Anyone asking for money is a scam.", free: "Official notice, published free, not an advertisement.", sort: "Order", alert: "Urgent alerts", partialText: "Area data for this seat is partial. Some notices may be missing." };

  test(`board, tabs and filters (${lang})`, async ({ page, baseURL }) => {
    await demo(page, baseURL!, lang);
    await page.goto("/notices");
    await expect(page.getByRole("heading", { level: 1, name: T.title })).toBeVisible();
    await expect(page.getByRole("link", { name: T.water })).toBeVisible();
    expect(await violations(page)).toEqual([]);
    expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
    await page.getByRole("link", { name: T.listings }).click();
    await expect(page).toHaveURL(/tab=listings/);
    await expect(page.getByRole("link", { name: T.job })).toBeVisible();
    await page.getByRole("link", { name: T.archive }).click();
    await expect(page.getByText(T.empty)).toBeVisible();
    await page.goto("/notices");
    await page.getByLabel(T.search).fill("zzzz");
    await page.getByRole("button", { name: T.apply, exact: true }).click();
    await expect(page.getByText(T.none)).toBeVisible();
  });

  test(`public-service listings: labels, order and warning (${lang})`, async ({ page, baseURL }) => {
    await demo(page, baseURL!, lang);
    await page.goto("/notices?tab=listings");
    await expect(page.getByRole("link", { name: T.job })).toBeVisible();
    await expect(page.getByText(T.warn)).toHaveCount(1);
    await expect(page.getByText(T.free)).toHaveCount(2);
    await page.getByLabel(T.sort).selectOption("closing");
    await page.getByRole("button", { name: T.apply, exact: true }).click();
    await expect(page).toHaveURL(/sort=closing/);
    await expect(page.getByRole("link", { name: T.job })).toBeVisible();
    await expect(page.getByRole("link", { name: T.water })).toHaveCount(0);
    expect(await violations(page)).toEqual([]);
    expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
  });

  test(`area board and its print sheet (${lang})`, async ({ page, baseURL }) => {
    await demo(page, baseURL!, lang);
    await page.goto("/notices/area/demo-1");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: T.alert })).toBeVisible();
    await expect(page.getByText(T.partialText)).toBeVisible();
    expect(await violations(page)).toEqual([]);
    expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
    await page.getByRole("link", { name: T.print }).click();
    await expect(page).toHaveURL(/\/print\/board\/demo-1/);
    await expect(page.locator("article svg[role=img]")).toHaveCount(1);
    expect(await violations(page)).toEqual([]);
  });

  test(`one notice and its print sheet (${lang})`, async ({ page, baseURL }) => {
    await demo(page, baseURL!, lang);
    await page.goto("/notices");
    await page.getByRole("link", { name: T.job }).click();
    await expect(page.getByRole("heading", { level: 1, name: T.job })).toBeVisible();
    await expect(page.getByRole("link", { name: T.follow })).toBeVisible();
    expect(await violations(page)).toEqual([]);
    expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
    await page.getByRole("link", { name: T.print }).click();
    await expect(page).toHaveURL(/\/print\/notice\/NT-2026-9002/);
    await expect(page.locator("article svg[role=img]")).toHaveCount(2);
    expect(await violations(page)).toEqual([]);
  });

  test(`the main menu has the notices link and still fits (${lang})`, async ({ page, baseURL, viewport }) => {
    test.skip((viewport?.width ?? 0) < 1024, "the menu bar is shown from 1024 px; phones use the bottom bar and the home links");
    await demo(page, baseURL!, lang);
    await page.goto("/notices");
    await expect(page.locator("header nav").getByRole("link", { name: T.menu, exact: true })).toHaveAttribute("aria-current", "page");
    expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
    const header = await page.locator("header").first().evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(header).toBeLessThanOrEqual(0);
  });
}

test("MP works page: sample works in demo mode, tabs and no serious accessibility fault", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "jk_demo", value: "1", url: baseURL! }]);
  await page.goto("/mp/sample/works");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "নমুনা রাস্তার কাজ" })).toBeVisible();
  await page.getByRole("link", { name: "শেষ", exact: true }).click();
  await expect(page.getByRole("heading", { name: "নমুনা স্কুল মেরামত" })).toBeVisible();
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
});
