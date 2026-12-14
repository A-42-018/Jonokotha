import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * NT-V2: record in the page, send the video after the report, keep it on the phone without signal. Chromium with a fake camera (no real phone, no real storage):
 * the project's API and the storage address are answered by `page.route`. The resumable (chunked) path is NOT covered here: it needs the person's session token in
 * the browser, which this mock-only run does not have; its chunk sequence, cut and resume are covered by tests/unit/tus-lite.test.ts and tests/unit/video-send.test.ts.
 * Run with: npm run test:e2e:nt (needs the dev screens: the server starts with JK_AUDIT=1).
 */
test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] }, permissions: ["camera"] });
test.setTimeout(120_000);

const DRAFT = (step: number) => ({ quick: "", values: { title: "রাস্তায় বড় গর্ত", description: "বাজারের সামনে রাস্তায় বড় গর্ত, রিকশা উল্টে যায়।", area: "ওয়ার্ড ৩", category: "roads" }, ai: [], edited: [], step });
// "START" is matched exactly: the restored-draft banner has a button whose name ends in the same words ("clear and start fresh").
const RECORD = "এখনই ভিডিও করুন", START = "শুরু করুন", STOP = "থামান", CONSENT = /আমি জানি, ভিডিওতে অন্য কারও মুখ/;

async function open(page: Page, step: number) {
  if (process.env.VIDEO_SPEC_DEBUG) {   // VIDEO_SPEC_DEBUG=1 prints the page's console, page errors and the recorder's events
    page.on("console", (m) => { if (!m.text().includes("Content Security Policy")) console.log("[page]", m.type(), m.text().slice(0, 240)); });
    page.on("pageerror", (e) => console.log("[pageerror]", String(e).slice(0, 240)));
    page.on("response", (r) => { if (r.status() >= 400) console.log("[http]", r.status(), r.url().slice(0, 160)); });
    page.on("framenavigated", (f) => { if (f === page.mainFrame()) console.log("[nav]", f.url()); });
    await page.addInitScript(() => {
      const R = window.MediaRecorder; if (!R) return;
      window.MediaRecorder = class extends R {
        constructor(stream: MediaStream, opts?: MediaRecorderOptions) { super(stream, opts); const log = (...a: unknown[]) => console.log("[rec]", ...a);
          log("new", JSON.stringify(opts)); this.addEventListener("error", (e) => log("error event", String((e as unknown as { error?: unknown }).error ?? e.type))); this.addEventListener("stop", () => log("stop event")); }
      } as typeof MediaRecorder;
    });
  }
  const res = await page.goto("/dev/screens/report");
  test.skip(res?.status() !== 200, "demo screens are off (start the server with JK_AUDIT=1)");
  await page.evaluate((d) => localStorage.setItem("jonokotha:report-draft:v2", JSON.stringify(d)), DRAFT(step));
  await page.reload();
  await page.waitForLoadState("networkidle");
}

/** The project's side, answered by the test: the report, a video slot, the file, the server's check. Records what arrived. */
async function mockApi(page: Page, seen: string[], opts: { slotStatus?: number } = {}) {
  const origin = new URL(page.url()).origin;
  await page.route("**/api/v1/issues", (r) => { seen.push("POST report"); return r.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ data: { ref: "JK-TEST-1", status: "submitted" } }) }); });
  await page.route("**/api/v1/issues/JK-TEST-1/video", (r) => {
    seen.push("POST slot");
    if (opts.slotStatus) return r.fulfill({ status: opts.slotStatus, contentType: "application/json", body: JSON.stringify({ code: "rate_limited", field_errors: { video: "daily_limit" } }) });
    return r.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ data: { id: "m1", upload: { path: "i/m1.mp4", signed_url: `${origin}/__storage/signed`, method: "PUT", max_bytes: 50_000_000 } } }) });
  });
  await page.route("**/__storage/signed", async (r) => { seen.push(`PUT file ${r.request().postDataBuffer()?.length ?? 0 > 1000 ? "big" : "empty"}`); await r.fulfill({ status: 200, body: "{}" }); });
  await page.route("**/api/v1/issues/JK-TEST-1/video/m1/complete", (r) => { seen.push("POST complete"); return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: { status: "ready" } }) }); });
  await page.route("**/api/v1/issues/JK-TEST-1/video/m1/poster", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: {} }) }));
  await page.route("**/api/v1/issues/JK-TEST-1/photos", (r) => r.fulfill({ status: 200, body: "{}" }));
}

/** Record about three seconds with the fake camera and keep it. */
async function recordThreeSeconds(page: Page) {
  await page.getByRole("button", { name: RECORD }).click();
  await page.getByRole("button", { name: START, exact: true }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await page.waitForTimeout(3000);
  await page.getByRole("button", { name: STOP, exact: true }).click();
  await expect(page.getByText(/বেছে নেওয়া ভিডিও/)).toBeVisible({ timeout: 20_000 });
}

test.describe("record and send a video (NT-V2)", () => {
  test("records three seconds with the camera, the report goes first, then the video straight to storage, and the success screen stays up", async ({ page }) => {
    await open(page, 3);
    const seen: string[] = []; await mockApi(page, seen);
    await recordThreeSeconds(page);
    // the camera is released as soon as recording stops
    expect(await page.evaluate(() => document.querySelectorAll("video").length)).toBe(0);
    await page.getByRole("checkbox", { name: CONSENT }).check();
    await page.getByRole("button", { name: "পরের ধাপ", exact: true }).click({ timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "দেখে পাঠান" })).toBeVisible();
    await page.getByRole("button", { name: "পাঠান", exact: true }).click({ timeout: 15_000 });
    await expect(page.getByText("ভিডিও পাঠানো হয়েছে।")).toBeVisible({ timeout: 30_000 });
    expect(seen.filter((s) => !s.startsWith("PUT")).slice(0, 3)).toEqual(["POST report", "POST slot", "POST complete"]);
    expect(seen).toContain("PUT file big");
    // nothing is left on the phone once it went
    expect(await page.evaluate(() => localStorage.getItem("jonokotha:media-waiting"))).toBeNull();
  });

  test("with no signal the report and the video are both kept on the phone, then both go when the connection returns", async ({ page, context }) => {
    await open(page, 3);
    await recordThreeSeconds(page);
    await page.getByRole("checkbox", { name: CONSENT }).check();
    await context.setOffline(true);
    await page.getByRole("button", { name: "পরের ধাপ", exact: true }).click({ timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "দেখে পাঠান" })).toBeVisible();
    await page.getByRole("button", { name: "পাঠান", exact: true }).click({ timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "সমস্যাটি ফোনে রাখা হয়েছে" })).toBeVisible();
    const queued = await page.evaluate(() => JSON.parse(localStorage.getItem("jonokotha:report-queue:v1") ?? "[]"));
    expect(queued).toHaveLength(1);
    expect(queued[0].video).toMatchObject({ seconds: expect.any(Number) });
    expect(await page.evaluate(() => localStorage.getItem("jonokotha:media-waiting"))).toBe("1");
    // the file itself is in IndexedDB under the report's id, not in the report queue
    expect(await page.evaluate(() => new Promise<number>((res) => { const r = indexedDB.open("jonokotha-media"); r.onsuccess = () => { const q = r.result.transaction("videos").objectStore("videos").count(); q.onsuccess = () => res(q.result); }; }))).toBe(1);
    const seen: string[] = []; await mockApi(page, seen);
    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect.poll(() => seen.includes("POST complete"), { timeout: 30_000 }).toBe(true);
    expect(seen.filter((s) => !s.startsWith("PUT")).slice(0, 3)).toEqual(["POST report", "POST slot", "POST complete"]);
    await expect.poll(() => page.evaluate(() => localStorage.getItem("jonokotha:media-waiting")), { timeout: 10_000 }).toBeNull();
  });

  test("the daily limit is said in plain words and the video is not kept for ever", async ({ page }) => {
    await open(page, 3);
    const seen: string[] = []; await mockApi(page, seen, { slotStatus: 429 });
    await recordThreeSeconds(page);
    await page.getByRole("checkbox", { name: CONSENT }).check();
    await page.getByRole("button", { name: "পরের ধাপ", exact: true }).click({ timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "দেখে পাঠান" })).toBeVisible();
    await page.getByRole("button", { name: "পাঠান", exact: true }).click({ timeout: 15_000 });
    await expect(page.getByText("আজকের জন্য ভিডিও পাঠানোর সীমা শেষ।")).toBeVisible({ timeout: 30_000 });
    expect(await page.evaluate(() => localStorage.getItem("jonokotha:media-waiting"))).toBeNull();
  });
});

for (const [name, size] of [["375", { width: 375, height: 812 }], ["1280", { width: 1280, height: 800 }]] as const) {
  test(`the recorder panel has no accessibility violations at ${name} px`, async ({ page }) => {
    await page.setViewportSize(size);
    await open(page, 3);
    await page.getByRole("button", { name: RECORD }).click();
    await expect(page.getByRole("button", { name: START, exact: true })).toBeVisible();
    // Playwright scrolls the Start button into view, which can leave a button half under the sticky header; axe then reads it as partly covered (target-size).
    await page.evaluate(() => window.scrollTo(0, 0));
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });
}
