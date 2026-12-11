// Builds the pitch deck PDF from docs/pitch/deck.html. With --shots <url> it first retakes the three product screenshots from a running app.
// Usage: node scripts/deck-to-pdf.mjs [--shots http://localhost:3000]
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const deck = resolve("docs/pitch/deck.html");
const out = resolve("docs/pitch/jonokotha-pitch-deck.pdf");
// Playwright's own browser, or an installed Chrome or Edge when that one has not been downloaded.
const browser = await chromium.launch().catch(() => chromium.launch({ channel: "chrome" })).catch(() => chromium.launch({ channel: "msedge" }));

const at = process.argv.indexOf("--shots");
if (at > -1) {
  const base = process.argv[at + 1] ?? "http://localhost:3000";
  mkdirSync("docs/pitch/img", { recursive: true });
  // A fresh signed-out browser, so no account or private record can appear in a picture.
  const phone = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 1.5 });
  await phone.addCookies([{ name: "lang", value: "en", url: base }]);
  const page = await phone.newPage();
  for (const [name, path] of [["home", "/"], ["report", "/report"], ["results", "/results"]]) {
    await page.goto(base + path, { waitUntil: "load", timeout: 90_000 });
    await page.waitForTimeout(7000);
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.screenshot({ path: `docs/pitch/img/${name}.jpg`, type: "jpeg", quality: 80 });
    console.log(`shot ${name}`);
  }
  await phone.close();
}

const page = await browser.newPage();
await page.goto(pathToFileURL(deck).href, { waitUntil: "load" });
await page.pdf({ path: out, preferCSSPageSize: true, printBackground: true });
await browser.close();
console.log(`wrote ${out}`);
