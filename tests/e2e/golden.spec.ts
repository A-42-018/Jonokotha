import { expect, test, type Page } from "@playwright/test";

/**
 * Phase 3.5 suites. Signed-in screens run on the labelled demo screens (/dev/screens/*, see audit.spec.ts) with the
 * API mocked in the browser, so the UI flow is real and no Supabase session is needed. Real API behaviour that does
 * not need a session (401 and 403 paths) is checked with plain requests.
 */
async function demo(page: Page, name: string) {
  const res = await page.goto(`/dev/screens/${name}`);
  test.skip(res?.status() !== 200, "demo screens are off (start the server with JK_AUDIT=1)");
  await page.waitForLoadState("networkidle");
}

test.describe("citizen golden path", () => {
  test("describe in words, AI drafts (labelled), review in five steps, send, get a reference number", async ({ page }) => {
    await page.route("**/api/v1/ai/intake", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: { source: "ai", title: "রাস্তায় বড় গর্ত", category: "roads", description: "বাজারের সামনে রাস্তায় বড় গর্ত, রাতে দুর্ঘটনা হচ্ছে।", area_hint: "ওয়ার্ড ৩" } }) }));
    let sent: Record<string, unknown> | undefined;
    await page.route("**/api/v1/issues", async (r) => { sent = r.request().postDataJSON(); await r.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ data: { ref: "JK-GOLD-1", status: "submitted" } }) }); });
    await demo(page, "report");

    await page.getByRole("textbox", { name: "সবচেয়ে সহজ: নিজের ভাষায় বলুন" }).fill("পাড়ার রাস্তায় বড় গর্ত, রাতে দুর্ঘটনা হচ্ছে");
    await page.getByRole("button", { name: "লেখা সাজিয়ে দিন" }).click();
    await expect(page.getByText("✓ ").first()).toBeVisible();
    await expect(page.getByText("এআই-এর প্রস্তাব").first()).toBeVisible(); // AI-filled fields are labelled

    // The footer button is "পরের ধাপ" (next step) on every step but the last.
    for (let i = 0; i < 4; i++) await page.getByRole("button", { name: /^পরের ধাপ/ }).click();
    await expect(page.getByRole("heading", { name: "দেখে পাঠান" })).toBeVisible();
    await expect(page.getByText("রাস্তায় বড় গর্ত").first()).toBeVisible();
    await page.getByRole("button", { name: "পাঠান" }).click();

    await expect(page.getByRole("heading", { name: "আপনার সমস্যা পাঠানো হয়েছে" })).toBeVisible();
    await expect(page.getByText("JK-GOLD-1")).toBeVisible();
    expect(sent).toMatchObject({ title: "রাস্তায় বড় গর্ত", category: "roads", area: "ওয়ার্ড ৩" });
    expect(await page.evaluate(() => localStorage.getItem("jonokotha:report-draft:v2"))).toBeNull();
  });

  test("Next on an empty step shows a clear error and does not advance", async ({ page }) => {
    await demo(page, "report");
    await page.getByRole("button", { name: "পরের ধাপ" }).click();
    await expect(page.getByText("সমস্যাটি কোন ধরনের?").first()).toBeVisible();
    await expect(page.locator("[data-field-error]").first()).toBeVisible();
  });

  test("a signed-out visitor can fill in a report and is asked to sign in only when sending", async ({ page, baseURL }) => {
    // Nobody is placed in the sample area without saying so: until an area is chosen the report cannot be sent, and no sign-in is asked for. Choose one first.
    await page.context().addCookies([{ name: "constituency", value: "demo-1", url: baseURL! }]);
    await page.goto("/report");
    await page.evaluate(() => localStorage.setItem("jonokotha:report-draft:v2", JSON.stringify({ quick: "", values: { title: "রাস্তায় বড় গর্ত", description: "বাজারের সামনে বড় গর্ত আছে।", area: "ওয়ার্ড ৩", category: "roads" }, ai: [], edited: [], step: 4 })));
    await page.reload();
    await page.waitForLoadState("networkidle");
    await expect(page).toHaveURL(/\/report/);
    await page.getByRole("button", { name: "লগইন করে পাঠান" }).click();
    await expect(page).toHaveURL(/\/login\?need=1&next=%2Freport/);
    await expect(page.getByLabel("ইমেইল").first()).toBeVisible(); // password sign-in and the email code each have one
  });

  test("public issue page shows status and timeline but no private fields", async ({ page }) => {
    await demo(page, "issue");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("ড্রেন বন্ধ");
    await expect(page.getByText("এমপির অফিস পেয়েছে").first()).toBeVisible();
    const html = await page.content();
    expect(html).not.toContain("নমুনা সারাংশ"); // ai.summary is staff-only
    expect(html).not.toContain("demo-agency");
  });
});

test.describe("staff approval", () => {
  test("acknowledge needs a note, then confirms with a toast (human decision, logged in the dialog flow)", async ({ page }) => {
    let body: { internal_note?: string } | undefined;
    await page.route("**/api/v1/office/issues/*/acknowledge", async (r) => { body = r.request().postDataJSON(); await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: {} }) }); });
    await demo(page, "case");
    await page.getByRole("button", { name: "স্বীকৃতি দিন" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "স্বীকৃতি দিন" }).click(); // empty note
    await expect(dialog.getByText(/অক্ষর/).first()).toBeVisible();
    expect(body).toBeUndefined();
    await dialog.getByLabel("নোট").fill("ঘটনাস্থলে লোক পাঠানো হচ্ছে, আজ দেখা হবে।");
    await dialog.getByRole("button", { name: "স্বীকৃতি দিন" }).click();
    await expect(page.getByRole("status").filter({ hasText: "স্বীকৃতি দেওয়া হয়েছে" })).toBeVisible();
    expect(body).toMatchObject({ internal_note: "ঘটনাস্থলে লোক পাঠানো হচ্ছে, আজ দেখা হবে।" });
  });

  test("the AI copilot fetches suggestions only on request and changes nothing by itself", async ({ page }) => {
    const posts: string[] = [];
    await page.route("**/api/v1/**", async (r) => {
      const req = r.request();
      if (req.method() === "POST") posts.push(new URL(req.url()).pathname);
      await r.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ code: "unavailable", message: "x", field_errors: {}, request_id: "t" }) });
    });
    await demo(page, "case");
    await expect(page.getByText(/শুধু কর্মীদের|কর্মীদের জন্য/).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "মেনে নিন" })).toHaveCount(0); // nothing to decide until suggestions exist
    expect(posts).toEqual([]);
    await page.getByRole("button", { name: "এআই-এর প্রস্তাব আনুন" }).click();
    await expect(page.getByText("এআই-এর প্রস্তাব এই সার্ভারে চালু নেই।").first()).toBeVisible();
    expect(posts.every((x) => x.endsWith("/copilot") || x.endsWith("/routing") || x.endsWith("/duplicates"))).toBe(true);
  });
});

test.describe("role denial", () => {
  test("API: signed-out calls to staff and citizen endpoints get 401, never data", async ({ request }) => {
    expect((await request.post("/api/v1/office/issues/JK-1/acknowledge", { data: {} })).status()).toBe(401);
    expect((await request.post("/api/v1/issues", { data: {} })).status()).toBe(401);
    expect((await request.post("/api/v1/ai/intake", { data: { text: "road broken here" } })).status()).toBe(401);
    // The legacy routes are gone.
    expect((await request.post("/api/intake", { data: { text: "road broken here" } })).status()).toBe(404);
    expect((await request.post("/api/cases", { data: {} })).status()).toBe(404);
  });

  test("a rejected staff action (403) keeps the note and explains in the dialog", async ({ page }) => {
    await page.route("**/api/v1/office/issues/*/acknowledge", (r) => r.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ code: "forbidden" }) }));
    await demo(page, "case");
    await page.getByRole("button", { name: "স্বীকৃতি দিন" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("নোট").fill("ঘটনাস্থলে লোক পাঠানো হচ্ছে।");
    await dialog.getByRole("button", { name: "স্বীকৃতি দিন" }).click();
    await expect(dialog.getByRole("alert")).toContainText("অনুমতি নেই");
    await expect(dialog.getByLabel("নোট")).toHaveValue("ঘটনাস্থলে লোক পাঠানো হচ্ছে।");
  });

  test("a citizen on an office page sees no-access with who they are signed in as", async ({ page }) => {
    await demo(page, "no-access-citizen");
    await expect(page.getByRole("heading", { name: "এই পাতায় ঢোকার অনুমতি নেই" })).toBeVisible();
    await expect(page.getByText("citizen@example.test")).toBeVisible();
    await expect(page.getByRole("button", { name: /অন্য অ্যাকাউন্টে লগইন/ })).toBeVisible();
  });

  test("a staff member on an admin page sees no-access too", async ({ page }) => {
    await demo(page, "no-access-staff-admin");
    await expect(page.getByRole("heading", { name: "এই পাতায় ঢোকার অনুমতি নেই" })).toBeVisible();
  });

  test("signed-out visitors are redirected from office and admin to sign-in", async ({ page }) => {
    for (const path of ["/office", "/office/JK-1", "/admin", "/admin/stats"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login\?need=1/);
    }
  });
});

test.describe("offline page", () => {
  test("the offline screen explains the state and what to do", async ({ page }) => {
    await page.goto("/offline");
    await expect(page.getByRole("heading", { name: "ইন্টারনেট নেই" })).toBeVisible();
    await expect(page.getByText("সংযোগ ফিরলে আবার চেষ্টা করুন।").first()).toBeVisible();
  });
});
