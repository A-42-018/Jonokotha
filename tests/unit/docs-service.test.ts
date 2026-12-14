import { describe, expect, test } from "vitest";
import { DEFAULT_SECTIONS } from "@/lib/docs/defaults";
import { adminDocs, memberAction, saveMember, saveSettings, sectionAction, sectionHistory, shapeAdmin } from "@/lib/docs/service";
import { SECTION_KEYS, moveSection, orderedKeys } from "@/lib/docs/sections";
import { loadDocs } from "@/lib/docs/view";
import { fakeCtx, fakeDb } from "./docs-fake";

const params = { key: "problem" };
const words = { heading: "The problem", text: "New words." };

describe("editing a section", () => {
  test("save keeps a draft and nothing else", async () => {
    const { c, calls } = fakeCtx({ role: "admin", params, body: { action: "save", ...words } });
    await sectionAction(c);
    expect(calls).toEqual([["docs_save_draft", { p_key: "problem", p_title: "The problem", p_body: "New words." }]]);
  });
  test("publish saves what is on the screen first, then publishes it", async () => {
    const { c, calls } = fakeCtx({ role: "admin", params, body: { action: "publish", ...words }, rpc: { docs_publish: { data: { key: "problem", version: 2 } } } });
    expect((await sectionAction(c)).data).toEqual({ key: "problem", version: 2 });
    expect(calls.map((x) => x[0])).toEqual(["docs_save_draft", "docs_publish"]);
  });
  test("an old version comes back as a draft, not straight to the page", async () => {
    const rows = [{ version: 1, title: "First", body: "Old words.", published_at: "2026-12-01T00:00:00Z", published_by: "A" }];
    const { c, calls } = fakeCtx({ role: "admin", params, body: { action: "restore", version: 1 }, rpc: { docs_versions: { data: rows } } });
    await sectionAction(c);
    expect(calls.map((x) => x[0])).toEqual(["docs_versions", "docs_save_draft"]);
    expect(calls[1][1]).toEqual({ p_key: "problem", p_title: "First", p_body: "Old words." });
    await expect(sectionAction(fakeCtx({ role: "admin", params, body: { action: "restore", version: 9 }, rpc: { docs_versions: { data: rows } } }).c)).rejects.toMatchObject({ code: "not_found" });
    const history = await sectionHistory(fakeCtx({ role: "admin", params, rpc: { docs_versions: { data: rows } } }).c);
    expect(history.data).toEqual([{ version: 1, heading: "First", text: "Old words.", published_at: "2026-12-01T00:00:00Z", published_by: "A" }]);
  });
  test.each([
    ["an empty heading", { action: "save", heading: " ", text: "x" }],
    ["text over the limit", { action: "save", heading: "h", text: "x".repeat(20_001) }],
    ["an unknown action", { action: "delete" }],
    ["an unknown field", { action: "discard", key: "vision" }],
  ])("%s is refused", async (_name, body) => {
    const { c, calls } = fakeCtx({ role: "admin", params, body });
    await expect(sectionAction(c)).rejects.toMatchObject({ code: "validation_failed" });
    expect(calls).toEqual([]);
  });
  test("an unknown section is a 404 and only administrators may edit", async () => {
    await expect(sectionAction(fakeCtx({ role: "admin", params: { key: "nope" }, body: { action: "discard" } }).c)).rejects.toMatchObject({ code: "not_found" });
    for (const role of ["citizen", "moderator", undefined]) {
      const { c, calls } = fakeCtx({ role, params, body: { action: "publish", ...words } });
      await expect(sectionAction(c)).rejects.toMatchObject({ code: "forbidden" });
      await expect(sectionHistory(c)).rejects.toMatchObject({ code: "forbidden" });
      await expect(adminDocs(c)).rejects.toMatchObject({ code: "forbidden" });
      expect(calls).toEqual([]);
    }
  });
  test("what is published replaces the built-in text; a draft shows only in an administrator's preview", async () => {
    const published = [{ key: "vision", title: "Where next", body: "Published.", published_at: "2026-12-15T00:00:00Z" }, { key: "gone", title: "x", body: "y", published_at: null }];
    const rpc = {
      docs_public: { data: { state: { open: true, reason: "open", opens_at: null }, admin: true, order: null, sections: published, team: { name: null, members: [] }, stats: null } },
      docs_admin_get: { data: { sections: [{ key: "vision", draft_title: "Draft title", draft_body: "Draft words.", draft_at: "2026-12-15T01:00:00Z" }] } },
    };
    const live = await loadDocs(fakeDb(rpc).sb);
    expect(live.sections.find((s) => s.key === "vision")).toMatchObject({ title: "Where next", body: "Published.", draft: false });
    expect(live.sections.find((s) => s.key === "problem")!.body).toBe(DEFAULT_SECTIONS.problem.body);
    expect(live.sections.length).toBe(SECTION_KEYS.length);
    const preview = await loadDocs(fakeDb(rpc).sb, { drafts: true });
    expect(preview.sections.find((s) => s.key === "vision")).toMatchObject({ title: "Draft title", body: "Draft words.", draft: true });
  });
  test("the editor gets built-in, draft and published text under names the browser client does not rewrite", () => {
    const d = shapeAdmin({
      state: { open: true, reason: "open", opens_at: null }, settings: { enabled: true, starts_at: null, ends_at: null, team_name: "T", order: [] }, members: [], stats: null,
      sections: [{ key: "vision", draft_title: "D", draft_body: "d", draft_at: "t", published_title: "P", published_body: "p", published_version: 3, published_at: "u" }],
    });
    const v = d.sections.find((s) => s.key === "vision")!;
    expect(v.draft).toEqual({ heading: "D", text: "d", at: "t" });
    expect(v.published).toEqual({ heading: "P", text: "p", at: "u", version: 3 });
    expect(d.ready).toBe(true);
    expect(shapeAdmin(null)).toMatchObject({ ready: false, settings: { enabled: true, ends_at: null } });
    expect(JSON.stringify(shapeAdmin(null).sections[0])).not.toMatch(/"(title|body)":/);
  });
});

describe("order", () => {
  test("a section moves inside its group only", () => {
    expect(orderedKeys([]).slice(0, 2)).toEqual(["problem", "solution"]);
    expect(moveSection([], "solution", -1).slice(0, 2)).toEqual(["solution", "problem"]);
    expect(moveSection([], "problem", -1)).toEqual(orderedKeys([]));
    expect(moveSection([], "vision", 1)).toEqual(orderedKeys([]));      // the last pitch section does not cross into technical
    expect(moveSection([], "overview", -1)).toEqual(orderedKeys([]));
    expect(orderedKeys(["changelog", "vision", "unknown"]).indexOf("vision")).toBe(0);
  });
  test("the server computes the new order from what is stored", async () => {
    const { c, calls } = fakeCtx({ role: "admin", body: { action: "move", key: "solution", step: -1 }, rpc: { docs_admin_get: { data: { settings: { order: [] } } } } });
    await saveSettings(c);
    expect(calls[1][0]).toBe("docs_set_order");
    expect((calls[1][1]!.p_keys as string[]).slice(0, 2)).toEqual(["solution", "problem"]);
  });
});

describe("team", () => {
  const id = "00000000-0000-4000-8000-000000000001";
  test("the email stays hidden unless asked for, and cannot be shown when there is none", async () => {
    const a = fakeCtx({ role: "admin", body: { name: "Test Person", role: "Builder", email: "t@example.test" }, rpc: { docs_save_member: { data: id } } });
    expect((await saveMember(a.c)).status).toBe(201);
    expect(a.calls[0][1]).toMatchObject({ p_id: null, p_email: "t@example.test", p_show_email: false });
    const b = fakeCtx({ role: "admin", body: { id, name: "Test Person", role: "Builder", email: "", show_email: true }, rpc: { docs_save_member: { data: id } } });
    expect((await saveMember(b.c)).status).toBe(200);
    expect(b.calls[0][1]).toMatchObject({ p_email: null, p_show_email: false });
  });
  test("a bad address or a missing name is refused; only administrators", async () => {
    await expect(saveMember(fakeCtx({ role: "admin", body: { name: "Test Person", role: "Builder", email: "nope" } }).c)).rejects.toMatchObject({ code: "validation_failed" });
    await expect(saveMember(fakeCtx({ role: "admin", body: { name: "", role: "Builder" } }).c)).rejects.toMatchObject({ code: "validation_failed" });
    await expect(saveMember(fakeCtx({ role: "citizen", body: { name: "Test Person", role: "Builder" } }).c)).rejects.toMatchObject({ code: "forbidden" });
    await expect(memberAction(fakeCtx({ role: "citizen", params: { id }, body: { action: "delete" } }).c)).rejects.toMatchObject({ code: "forbidden" });
  });
  test("delete, move and photo removal call their own functions", async () => {
    for (const [body, fn] of [[{ action: "delete" }, "docs_delete_member"], [{ action: "move", step: 1 }, "docs_move_member"], [{ action: "remove_photo" }, "docs_set_member_photo"]] as const) {
      const { c, calls } = fakeCtx({ role: "admin", params: { id }, body });
      await memberAction(c);
      expect(calls[0][0]).toBe(fn);
    }
  });
});
