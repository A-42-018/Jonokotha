import { expect, test, type BrowserContext } from "@playwright/test";
import { api, buildWorld, dropWorld, gotoOk, sessionFor, skipUnlessReal, type World } from "./support";

/**
 * NT-W1 (migration 0306) on the real API: area events from the office screen to the public list and the calendar file.
 * WRITTEN WITHOUT A DATABASE OR A BROWSER RUN: it has not been run. Needs a local Supabase with migration 0306 applied and the dev server started
 * with NEXT_PUBLIC_FLAG_AREA_EVENTS=1 (or NEXT_PUBLIC_FLAG_NOTICES_TRACK=1), for example `PW_NT=1 npm run test:e2e:real`.
 * It switches the server flags on for the run and puts them back afterwards.
 */
test.describe.configure({ mode: "serial" });

let w: World;
let office: BrowserContext, visitor: BrowserContext;
const FLAGS = ["area_events", "mp_works"];
let before: { key: string; enabled: boolean }[] = [];
const TITLE = `বাজার সড়কের উদ্বোধন ${Date.now().toString(36)}`;
const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();

test.beforeAll(async ({ browser }, info) => {
  skipUnlessReal();
  w = await buildWorld(info);
  const { data } = await w.admin.from("feature_flags").select("key,enabled").in("key", FLAGS);
  before = data ?? [];
  test.skip(before.length < FLAGS.length, "migration 0306 is not on this local database");
  await w.admin.from("feature_flags").update({ enabled: true }).in("key", FLAGS).throwOnError();
  [office, visitor] = await Promise.all([sessionFor(browser, info, w.accounts.officeA), sessionFor(browser, info, null)]);
});
test.afterAll(async () => {
  await Promise.all([office?.close(), visitor?.close()]);
  if (w) {
    await w.admin.from("area_events").delete().eq("constituency_id", w.A.id);
    for (const f of before) await w.admin.from("feature_flags").update({ enabled: f.enabled }).eq("key", f.key);
    await dropWorld(w);
  }
});

test("an office writes an event on its screen; it is public only after it is published; a cancelled one keeps its reason", async () => {
  const page = await office.newPage();
  const res = await page.goto("/office/events");
  test.skip(res?.status() === 404, "the office events screen is off: start the server with NEXT_PUBLIC_FLAG_AREA_EVENTS=1");
  await page.waitForLoadState("networkidle");
  await page.getByLabel(/^(অনুষ্ঠানের নাম|Name of the event)/).fill(TITLE);
  await page.getByLabel(/^(শুরুর সময়|Starts)/).fill(new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 16));
  await page.getByRole("button", { name: /^(সেভ করে রাখুন|Keep as draft)/ }).click();
  await expect(page.getByRole("heading", { name: TITLE })).toBeVisible();

  const hidden = await api(visitor.request, "GET", `/area-events?constituency=${w.A.key}`);
  expect(hidden.status).toBe(200);
  expect(JSON.stringify(hidden.json.data)).not.toContain(TITLE);

  const list = await api(office.request, "GET", `/office/area-events?constituency=${w.A.key}`);
  const ref = (list.json.data as { ref: string; title: string }[]).find((e) => e.title === TITLE)!.ref;
  expect((await api(office.request, "PATCH", `/office/area-events/${ref}`, { constituency: w.A.key, publish: true })).status).toBe(200);
  const shown = await api(visitor.request, "GET", `/area-events?constituency=${w.A.key}`);
  expect((shown.json.data as { ref: string }[]).map((e) => e.ref)).toContain(ref);

  const ics = await visitor.request.get(`/api/v1/area-events/ics?constituency=${w.A.key}`);
  expect(ics.headers()["content-type"]).toContain("text/calendar");
  expect(await ics.text()).toContain(`UID:${ref}@jonokotha`);

  const bad = await api(office.request, "POST", `/office/area-events/${ref}`, { status: "cancelled" });
  expect(bad.status).toBe(422);
  expect((await api(office.request, "POST", `/office/area-events/${ref}`, { status: "cancelled", reason: "মাঠে পানি জমেছে" })).status).toBe(200);
  const after = await api(visitor.request, "GET", `/area-events?constituency=${w.A.key}`);
  expect((after.json.data as { ref: string; status: string; cancel_reason: string }[]).find((e) => e.ref === ref)).toMatchObject({ status: "cancelled", cancel_reason: "মাঠে পানি জমেছে" });
  await gotoOk(page, "/office/events");
  await expect(page.getByText(/মাঠে পানি জমেছে/)).toBeVisible();
  await page.close();
});

test("a signed-out visitor cannot write, and a citizen cannot read the office list", async () => {
  expect((await api(visitor.request, "POST", "/office/area-events", { constituency: w.A.key, kind: "meeting", title: "A fine event title", starts_at: inDays(5) })).status).toBe(401);
  expect((await api(visitor.request, "GET", `/office/area-events?constituency=${w.A.key}`)).status).toBe(401);
});
