import { expect, test, type Page } from "@playwright/test";

/**
 * Simple-language mode (F5.15) shortens copy; it must not make the home action-card pictures smaller. They are the owner's wide scenes:
 * full card width from 1024px, beside the text from 640px, small squares on phones. The page is read in Bangla, once with the mode off and once on.
 */
const KEY = "jonokotha:personal-modes:v1";

async function sizes(page: Page, width: number, simple: boolean, baseURL: string) {
  await page.context().addCookies([{ name: "lang", value: "bn", url: baseURL }]);
  await page.addInitScript(([k, v]) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } }, [KEY, JSON.stringify({ simple, voiceFirst: simple })]);
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/", { waitUntil: "load" });
  await page.waitForLoadState("networkidle");
  await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute("data-simple") === "true")).toBe(simple);
  const imgs = page.locator('section[aria-labelledby="home-actions"] img');
  await imgs.first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  expect(await imgs.count()).toBe(3);
  return imgs.evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
}

for (const width of [390, 800, 1024, 1440]) {
  test(`home card pictures keep their size in simple mode at ${width}px (Bangla)`, async ({ browser, baseURL }) => {
    test.skip(!baseURL);
    const off = await sizes(await (await browser.newContext()).newPage(), width, false, baseURL!);
    const on = await sizes(await (await browser.newContext()).newPage(), width, true, baseURL!);
    // Width is exact. Height may differ by a few pixels from 640px: the picture fills its card, and simple mode hides one line of text, so the card can be that much shorter.
    expect(on.map(([w]) => w), "simple mode must not change the card picture widths").toEqual(off.map(([w]) => w));
    on.forEach(([, h], i) => expect(Math.abs(h - off[i][1]), "simple mode must not change the card picture heights").toBeLessThanOrEqual(width >= 640 ? 6 : 0));
    if (width >= 640) for (const [w] of off) expect(w, "wide scene, not a small square").toBeGreaterThan(200);
  });
}
