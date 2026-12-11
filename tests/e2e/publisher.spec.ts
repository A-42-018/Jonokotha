import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type Route } from "@playwright/test";

/**
 * NT-X1: the signed-in screens of the notices track in a real browser, at 375 and 1280 px, in Bangla and English: the publisher workspace (NT-M2), the
 * collector and government admin screens and the office events screen. They are rendered at /dev/screens/<name> and every /api/v1 call is answered here, so
 * this checks the screens only: no database, no sign-in, no permission and no real publisher account.
 */
test.skip(process.env.PW_NT !== "1", "run with the notices-track build flag (npm run test:e2e:nt)");

const BODY = { id: "b1", slug: "sample-ministry", kind: "ministry", level: "national", name_bn: "নমুনা মন্ত্রণালয়", name_en: "Sample Ministry", self_publish: false };
const ALL = ["view", "draft", "submit", "return", "publish", "withdraw", "correct", "view_stats"];
const ME = { memberships: [{ member_id: "m1", status: "active", gov_role: "approver", needs_countersign: false, body: BODY, actions: ALL, mfa_actions: [] }], mfa_ok: true };
const NOTICE = {
  ref: "NT-2026-9001", status: "draft", origin: "office", kind: "notice", title_bn: "নমুনা: অফিস খোলার সময়", title_en: "Sample: office hours", summary_bn: "নমুনা সারাংশ: অফিস সকালে খোলে।",
  summary_en: "Sample summary: the office opens in the morning.", body_bn: null, body_en: null, memo_no: null, issued_on: "2026-01-05", closes_at: null, closing_note: null, scope_level: "national",
  source_url: null, issuer_body_id: "b1", review_note: null, withdraw_reason: null, correction_of: null, correction_note: null, created_at: "2026-01-05T04:00:00Z", updated_at: "2026-01-05T04:00:00Z",
};
const COLLECTED = { ...NOTICE, status: "collected", origin: "collector", source_url: "https://sample.example.test/n/1", ai_flags: [{ code: "number_unsupported", field: "summary_bn", value: "7" }] };

function answer(path: string): unknown {
  if (path === "/office/gov/me") return ME;
  if (path === "/office/gov/notices") return { items: [NOTICE], source_suffixes: [".example.test"] };
  if (path.startsWith("/office/gov/notices/")) return { notice: NOTICE, areas: [], files: [{ id: "f1", url: "https://sample.example.test/f.pdf", title: "Sample file" }] };
  if (path === "/admin/notices") return [COLLECTED];
  if (path.startsWith("/admin/notices/")) return { notice: COLLECTED, files: [], possible_duplicates: [{ ref: "NT-2026-9000", status: "published", reason: "same_title" }] };
  if (path === "/admin/ingestion/sources") return [{ key: "sample-source", name: "Sample source", kind: "gov_notices", url: "https://sample.example.test/list", license: "Sample licence note", license_ok: false, license_checked_at: null, enabled: false, last_run_at: null, parser: "rss", issuer: "sample-ministry", refresh_hours: 24 }];
  if (path === "/admin/gov/bodies") return [{ ...BODY, country_code: "BD", parent_id: null, admin_unit_id: null, short_name: null, website_url: "https://sample.example.test", notice_board_url: null, official_domains: ["sample.example.test"], source_url: null, source_checked_at: null, status: "draft", review_note: null, is_demo: true, created_by_me: false }];
  if (path === "/admin/gov/office-holders") return [];
  if (path === "/admin/gov/category-map") return { categories: [{ slug: "roads", name_bn: "রাস্তা", name_en: "Roads" }], map: [] };
  if (path === "/admin/project-imports") return [{ id: "r1", record_key: "k1", payload: { title: "Sample road work", url: "https://sample.example.test/p/1" }, status: "staged", applied_ref: null, budget_confirmed: false, created_at: "2026-01-05T04:00:00Z" }];
  if (path === "/office/area-events") return [{ ref: "AE-2026-1", kind: "public_hearing", title: "নমুনা গণশুনানি", description: null, starts_at: "2026-02-01T04:00:00Z", ends_at: null, venue_text: "নমুনা হলঘর", source_url: null, status: "draft", cancel_reason: null, project_ref: null, representative_id: null, published_at: null, is_sample: true }];
  return [];
}

async function mock(page: Page) {
  await page.route("**/api/v1/**", (route: Route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/v1", "");
    return route.fulfill({ json: { data: answer(path) } });
  });
}

const violations = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`);
const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
/** Buttons, selects and text fields inside the page body that are shorter than 44 px (links inside a sentence are exempt). */
const smallTargets = (page: Page) => page.locator("main").evaluate((main) => [...main.querySelectorAll<HTMLElement>("button, select, textarea, input:not([type=checkbox]):not([type=radio]):not([type=hidden])")]
  .filter((el) => el.offsetParent !== null && el.getBoundingClientRect().height < 43.5)
  .map((el) => `${el.tagName} ${el.textContent?.trim() || el.getAttribute("name") || el.id}`));

/** Each screen and a text that shows its data has arrived. */
const SCREENS: [name: string, ready: string | RegExp][] = [
  ["publisher", "NT-2026-9001"], ["publisher-new", /Sample Ministry|নমুনা মন্ত্রণালয়/], ["publisher-notice", "NT-2026-9001"], ["publisher-stats", /Sample Ministry|নমুনা মন্ত্রণালয়/],
  ["publisher-team", /Sample Ministry|নমুনা মন্ত্রণালয়/], ["admin-notices", /Sample: office hours|নমুনা: অফিস খোলার সময়/], ["admin-notice-sources", "Sample source"],
  ["admin-gov", /Sample Ministry|নমুনা মন্ত্রণালয়/], ["admin-project-imports", /k1|Sample road work/], ["office-events", "নমুনা গণশুনানি"],
];

for (const lang of ["bn", "en"] as const) {
  test.describe(`notices-track signed-in screens (${lang})`, () => {
    test.beforeEach(async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: "lang", value: lang, url: baseURL! }]);
      await mock(page);
    });

    for (const [name, ready] of SCREENS) {
      test(`${name}: axe, no side scroll, 44 px controls`, async ({ page }) => {
        await page.goto(`/dev/screens/${name}`);
        await expect(page.locator("main").getByText(ready).first()).toBeAttached({ timeout: 30_000 });
        expect(await violations(page)).toEqual([]);
        expect(await noSideScroll(page)).toBeLessThanOrEqual(0);
        expect(await smallTargets(page)).toEqual([]);
      });
    }
  });
}

test("keyboard only: a publisher reaches the first notice and the save button of a draft", async ({ page, context, baseURL, isMobile }) => {
  test.skip(isMobile, "keyboard paths are checked on the desktop viewport");
  await context.addCookies([{ name: "lang", value: "en", url: baseURL! }]);
  await mock(page);
  const tabTo = async (target: ReturnType<Page["getByRole"]>) => {
    for (let i = 0; i < 80; i++) {
      if (await target.evaluate((el) => el === document.activeElement)) return;
      await page.keyboard.press("Tab");
    }
    throw new Error("not reached with the Tab key");
  };
  await page.goto("/dev/screens/publisher");
  const first = page.getByRole("link", { name: "Sample: office hours" }).first();
  await expect(first).toBeVisible();
  await tabTo(first);
  await page.goto("/dev/screens/publisher-notice");
  const title = page.getByRole("textbox").first();
  await expect(title).toBeVisible();
  await tabTo(title);
  await page.keyboard.press("End");
  await page.keyboard.type("।");
  await tabTo(page.locator("main form button[type=submit]"));
});
