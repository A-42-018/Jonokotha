import { describe, expect, test } from "vitest";
import { endAfter, fromDhakaInput, toDhakaInput } from "@/lib/docs/access";
import { exportDocs, publicDocs, saveSettings, teamPhoto } from "@/lib/docs/service";
import { docsLinkOpen, loadDocs } from "@/lib/docs/view";
import { SECTION_KEYS } from "@/lib/docs/sections";
import { fakeCtx, fakeDb } from "./docs-fake";

const stats = { generated_at: "2026-12-15T06:00:00Z", min_group_size: 5, reports: null, reports_30d: null, answered: null, resolved: null, areas_with_reports: null, accounts: 12, areas_with_offices: null, events_total: null, events_30d: null, events_by_name: [], features_on: 3, features_total: 9 };
const open = { open: true, reason: "open", opens_at: null };
const closed = { open: false, reason: "ended", opens_at: null };
const full = (state: object, admin: boolean) => ({ state, admin, order: [], sections: [], team: { name: null, members: [] }, stats });
/** What docs_public() answers to an ordinary visitor while the page is closed. */
const shut = { state: closed, admin: false };

describe("the access window", () => {
  test("times are typed in Bangladesh time and stored as instants", () => {
    expect(fromDhakaInput("2026-12-20T09:30")).toBe("2026-12-20T03:30:00.000Z");
    expect(toDhakaInput("2026-12-20T03:30:00Z")).toBe("2026-12-20T09:30");
    expect(fromDhakaInput("")).toBeNull();
    expect(fromDhakaInput("tomorrow")).toBeNull();
    expect(toDhakaInput(null)).toBe("");
  });
  test("a duration counts from the start time, or from now when there is none", () => {
    expect(endAfter("2026-12-20T00:00:00Z", 3, "days")).toBe("2026-12-23T00:00:00.000Z");
    expect(endAfter(null, 12, "hours", new Date("2026-12-15T00:00:00Z"))).toBe("2026-12-15T12:00:00.000Z");
  });
});

describe("saving who can see the page", () => {
  const body = { action: "access", enabled: true, starts_at: "2026-12-20T00:00:00Z", ends_at: null };
  test("a duration becomes the end time", async () => {
    const { c, calls } = fakeCtx({ role: "admin", body: { ...body, duration: { amount: 2, unit: "days" } }, rpc: { docs_set_access: { data: open } } });
    await saveSettings(c);
    expect(calls).toEqual([["docs_set_access", { p_enabled: true, p_starts: "2026-12-20T00:00:00Z", p_ends: "2026-12-22T00:00:00.000Z" }]]);
  });
  test("no end date is stored as none", async () => {
    const { c, calls } = fakeCtx({ role: "admin", body: { ...body, starts_at: null }, rpc: { docs_set_access: { data: open } } });
    await saveSettings(c);
    expect(calls[0][1]).toEqual({ p_enabled: true, p_starts: null, p_ends: null });
  });
  test.each([
    ["an end before the start", { ...body, ends_at: "2026-12-19T00:00:00Z" }],
    ["an end and a duration together", { ...body, ends_at: "2026-12-25T00:00:00Z", duration: { amount: 1, unit: "days" } }],
    ["a time without a zone", { ...body, starts_at: "2026-12-20T00:00" }],
    ["a duration of nothing", { ...body, duration: { amount: 0, unit: "days" } }],
  ])("%s is refused before the database", async (_name, bad) => {
    const { c, calls } = fakeCtx({ role: "admin", body: bad });
    await expect(saveSettings(c)).rejects.toMatchObject({ code: "validation_failed" });
    expect(calls).toEqual([]);
  });
  test.each(["citizen", "moderator", "staff", undefined])("%s cannot change it", async (role) => {
    const { c, calls } = fakeCtx({ role, body });
    await expect(saveSettings(c)).rejects.toMatchObject({ code: "forbidden" });
    expect(calls).toEqual([]);
  });
});

describe("what a visitor gets", () => {
  test("open: every section, built in where nothing was published", async () => {
    const view = await loadDocs(fakeDb({ docs_public: { data: full(open, false) } }).sb);
    expect(view.sections.map((s) => s.key)).toEqual([...SECTION_KEYS]);
    expect(view.sections.every((s) => s.title && s.body && !s.draft)).toBe(true);
  });
  test("closed: no content, team, figures or switches", async () => {
    const view = await loadDocs(fakeDb({ docs_public: { data: shut } }).sb);
    expect(view).toMatchObject({ state: closed, admin: false, sections: [], stats: null, switches: null, team: { members: [] } });
  });
  test("closed: an administrator still sees it", async () => {
    const view = await loadDocs(fakeDb({ docs_public: { data: full(closed, true) } }).sb);
    expect(view.admin).toBe(true);
    expect(view.sections.length).toBe(SECTION_KEYS.length);
  });
  test("before the migration the built-in page is shown, open", async () => {
    for (const code of ["PGRST202", "42883", "42P01"]) {
      const view = await loadDocs(fakeDb({ docs_public: { error: { code } } }).sb);
      expect(view.state.open).toBe(true);
      expect(view.sections.length).toBe(SECTION_KEYS.length);
      expect(view.stats).toBeNull();
    }
  });
  test("when the database cannot be asked the page is closed, not guessed open", async () => {
    const view = await loadDocs(fakeDb({ docs_public: { error: { code: "57014" } } }).sb);
    expect(view.state).toMatchObject({ open: false, reason: "unavailable" });
    expect(view.sections).toEqual([]);
    expect(await docsLinkOpen(fakeDb({ docs_state: { error: { code: "57014" } } }).sb)).toBe(false);
    expect(await docsLinkOpen(fakeDb({ docs_state: { error: { code: "PGRST202" } } }).sb)).toBe(true);
    expect(await docsLinkOpen(fakeDb({ docs_state: { data: closed } }).sb)).toBe(false);
  });
  test("the data and export routes refuse while it is closed", async () => {
    for (const handler of [publicDocs, exportDocs]) {
      await expect(handler(fakeCtx({ rpc: { docs_public: { data: shut } } }).c)).rejects.toMatchObject({ code: "feature_disabled" });
      await expect(handler(fakeCtx({ rpc: { docs_public: { error: { code: "57014" } } } }).c)).rejects.toMatchObject({ code: "unavailable" });
    }
  });
  test("a photo the database will not give out is a 404", async () => {
    const id = "00000000-0000-4000-8000-000000000001";
    await expect(teamPhoto(fakeCtx({ params: { id } }).c)).rejects.toMatchObject({ code: "not_found" });
    await expect(teamPhoto(fakeCtx({ params: { id: "../x" } }).c)).rejects.toMatchObject({ code: "not_found" });
  });
});
