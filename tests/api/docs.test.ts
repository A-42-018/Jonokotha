/** The live docs page against the real database: who sees it, who changes it, and what leaves it (migration 0321). */
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as pageData } from "../../src/app/api/v1/docs/route";
import { GET as exportFile } from "../../src/app/api/v1/docs/export/route";
import { GET as teamPhoto } from "../../src/app/api/v1/docs/team/[id]/photo/route";
import { GET as adminGet, POST as adminSave } from "../../src/app/api/v1/admin/docs/route";
import { GET as history, POST as section } from "../../src/app/api/v1/admin/docs/sections/[key]/route";
import { POST as addMember } from "../../src/app/api/v1/admin/docs/team/route";
import { POST as memberAct } from "../../src/app/api/v1/admin/docs/team/[id]/route";
import { POST as addPhoto } from "../../src/app/api/v1/admin/docs/team/[id]/photo/route";
import { admin, anonClient, as, call, cleanup, env, makeUser, type TestUser } from "./harness";

let citizen: TestUser, moderator: TestUser, boss: TestUser;
const areas: string[] = [];
const stamp = Date.now().toString(36);

const reset = async () => {
  await admin.from("docs_settings").update({ enabled: true, starts_at: null, ends_at: null, team_name: null, section_order: [] }).eq("id", true).throwOnError();
  await admin.from("docs_sections").delete().neq("key", "").throwOnError();
  await admin.from("docs_team_members").delete().gte("position", 0).throwOnError();
};

beforeAll(async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = env.url; process.env.SUPABASE_SERVICE_ROLE_KEY = env.service; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = env.anon;
  citizen = await makeUser("citizen"); moderator = await makeUser("moderator"); boss = await makeUser("admin");
  await reset();
});
afterAll(async () => { as(null); await reset(); await cleanup(areas); });

const read = async () => call(pageData, "GET", "/api/v1/docs");
const settings = (body: unknown) => call(adminSave, "POST", "/api/v1/admin/docs", { body });
const access = (o: Record<string, unknown>) => settings({ action: "access", enabled: true, starts_at: null, ends_at: null, ...o });
const act = (key: string, body: unknown) => call(section, "POST", `/api/v1/admin/docs/sections/${key}`, { body, params: { key } });
const stats = async () => (as(boss), (await call(adminGet, "GET", "/api/v1/admin/docs")).json.data.stats);

describe("who may change the page", () => {
  it("refuses visitors, citizens and moderators at the route and in the database", async () => {
    for (const who of [null, citizen, moderator]) {
      as(who);
      const sb = who?.sb ?? anonClient;
      expect([401, 403]).toContain((await access({ enabled: false })).status);
      expect([401, 403]).toContain((await act("problem", { action: "publish", heading: "x", text: "y" })).status);
      expect([401, 403]).toContain((await call(adminGet, "GET", "/api/v1/admin/docs")).status);
      expect((await sb.rpc("docs_set_access", { p_enabled: false, p_starts: null, p_ends: null })).error).toBeTruthy();
      expect((await sb.rpc("docs_admin_get")).error).toBeTruthy();
      expect((await sb.rpc("docs_publish", { p_key: "problem" })).error).toBeTruthy();
    }
    as(null);
    expect((await read()).status).toBe(200);
  });
  it("gives clients no way to the tables or the unchecked figures", async () => {
    for (const sb of [anonClient, citizen.sb, boss.sb]) {
      for (const table of ["docs_settings", "docs_sections", "docs_section_versions", "docs_team_members"]) {
        expect((await sb.from(table).select("*")).error?.code).toBe("42501");
      }
      expect((await sb.rpc("docs_stats_unchecked")).error).toBeTruthy();
    }
  });
});

describe("sections", () => {
  it("keeps a draft private, publishes it, keeps every version and restores an old one as a draft", async () => {
    as(boss);
    expect((await act("problem", { action: "save", heading: "Draft heading", text: "Draft (text)." })).status).toBe(200);
    as(null);
    expect((await read()).json.data.sections.find((s: { key: string }) => s.key === "problem").title).not.toBe("Draft heading");
    as(boss);
    expect((await act("problem", { action: "publish", heading: "First", text: "One." })).json.data.version).toBe(1);
    expect((await act("problem", { action: "publish", heading: "Second", text: "Two." })).json.data.version).toBe(2);
    as(null);
    const live = async () => (await read()).json.data.sections.find((s: { key: string }) => s.key === "problem");
    expect(await live()).toMatchObject({ title: "Second", body: "Two." });
    as(boss);
    const versions = (await call(history, "GET", "/api/v1/admin/docs/sections/problem", { params: { key: "problem" } })).json.data;
    expect(versions.map((v: { heading: string }) => v.heading)).toEqual(["Second", "First"]);
    expect((await act("problem", { action: "restore", version: 1 })).status).toBe(200);
    as(null);
    expect((await live()).title).toBe("Second");
    as(boss);
    expect((await act("problem", { action: "discard" })).status).toBe(200);
    expect((await act("problem", { action: "unpublish" })).status).toBe(200);
    expect((await act("problem", { action: "unpublish" })).status).toBe(409);
    as(null);
    expect((await live()).title).toBe("Problem");
  });
  it("moves a section and the public page follows", async () => {
    as(boss);
    expect((await settings({ action: "move", key: "solution", step: -1 })).status).toBe(200);
    as(null);
    expect((await read()).json.data.sections.slice(0, 2).map((s: { key: string }) => s.key)).toEqual(["solution", "problem"]);
  });
});

describe("team", () => {
  it("shows an address only when its switch is on, and serves a small metadata-free photo", async () => {
    as(boss);
    await settings({ action: "team_name", name: "Team under test" });
    const add = (name: string, show_email: boolean) => call(addMember, "POST", "/api/v1/admin/docs/team", { body: { name, role: "Tester", email: `${name.toLowerCase()}@example.test`, show_email } });
    const shown = await add("Shown", true), hidden = await add("Hidden", false);
    expect(shown.status).toBe(201);
    const id = shown.json.data.id as string, path = `/api/v1/admin/docs/team/${id}/photo`;

    const source = await sharp({ create: { width: 900, height: 500, channels: 3, background: "#146b4a" } }).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    const form = new FormData();
    form.set("file", new File([new Uint8Array(source)], "me.jpg", { type: "image/jpeg" }));
    const up = await addPhoto(new Request(`http://localhost${path}`, { method: "POST", body: form, headers: { "x-forwarded-for": "10.9.8.7" } }), { params: Promise.resolve({ id }) } as never);
    expect(up.status).toBe(200);

    as(null);
    const team = (await read()).json.data.team;
    expect(team.name).toBe("Team under test");
    expect(team.members.map((m: { email: string | null }) => m.email)).toEqual(["shown@example.test", null]);
    expect(JSON.stringify(team)).not.toContain("hidden@example.test");
    const photo = await teamPhoto(new Request(`http://localhost/api/v1/docs/team/${id}/photo`), { params: Promise.resolve({ id }) } as never);
    expect(photo.status).toBe(200);
    const meta = await sharp(Buffer.from(await photo.arrayBuffer())).metadata();
    expect([meta.width, meta.height, meta.format, meta.exif, meta.orientation]).toEqual([320, 320, "jpeg", undefined, undefined]);

    as(boss);
    expect((await call(memberAct, "POST", `/api/v1/admin/docs/team/${hidden.json.data.id}`, { body: { action: "move", step: -1 }, params: { id: hidden.json.data.id } })).status).toBe(200);
    as(null);
    expect((await read()).json.data.team.members.map((m: { name: string }) => m.name)).toEqual(["Hidden", "Shown"]);
  });
});

describe("closing the page", () => {
  const photoStatus = async (id: string) => (await teamPhoto(new Request(`http://localhost/api/v1/docs/team/${id}/photo`), { params: Promise.resolve({ id }) } as never)).status;
  it("closes data, export and photo to everyone but an administrator, for each way of closing", async () => {
    as(boss);
    const id = (await call(adminGet, "GET", "/api/v1/admin/docs")).json.data.members.find((m: { photo: number | null }) => m.photo).id as string;
    const hour = 3_600_000, at = (h: number) => new Date(Date.now() + h * hour).toISOString();
    for (const [window, reason] of [[{ enabled: false }, "off"], [{ starts_at: at(1) }, "not_yet"], [{ starts_at: at(-2), ends_at: at(-1) }, "ended"]] as const) {
      as(boss);
      expect((await access(window)).status).toBe(200);
      expect((await read()).status, `admin preview when ${reason}`).toBe(200);
      for (const who of [null, citizen, moderator]) {
        as(who);
        const data = await read();
        expect([data.status, data.json.field_errors?._]).toEqual([404, reason]);
        expect((await exportFile(new Request("http://localhost/api/v1/docs/export"))).status).toBe(404);
        expect(await photoStatus(id)).toBe(404);
        const direct = (await (who?.sb ?? anonClient).rpc("docs_public")).data as Record<string, unknown>;
        expect(Object.keys(direct).sort()).toEqual(["admin", "state"]);
        expect((await (who?.sb ?? anonClient).rpc("docs_team_photo", { p_id: id })).data).toBeNull();
      }
    }
    as(boss);
    expect((await access({ duration: { amount: 2, unit: "days" } })).status).toBe(200);
    as(null);
    expect((await read()).status).toBe(200);
    expect(await photoStatus(id)).toBe(200);
    as(boss);
    expect((await access({ starts_at: at(2), ends_at: at(1) })).status).toBe(422);
  });
});

describe("live figures", () => {
  it("counts real reports, leaves example ones out and hides groups under five", async () => {
    const area = async (is_demo: boolean) => {
      const key = `docs-${stamp}-${is_demo ? "demo" : "real"}`;
      const { data } = await admin.from("constituencies").insert({ key, name_bn: key, name_en: key, is_demo }).select("id").single().throwOnError();
      areas.push(data!.id);
      return data!.id as string;
    };
    const real = await area(false), example = await area(true);
    const file = (constituency_id: string, n: number, is_demo = false) => admin.from("issues")
      .insert(Array.from({ length: n }, () => ({ reporter_id: citizen.id, title: "Broken drain", category: "other", description: "Water stands on the road", constituency_id, is_demo }))).throwOnError();

    const before = await stats();
    await file(example, 6);
    await file(real, 6, true);
    expect((await stats()).reports).toBe(before.reports);
    await file(real, 6);
    const after = await stats();
    expect(after.reports).toBeGreaterThanOrEqual((before.reports ?? 0) + 6);
    for (const [name, value] of Object.entries(after)) {
      if (["reports", "reports_30d", "answered", "resolved", "areas_with_reports", "accounts", "areas_with_offices", "events_total", "events_30d"].includes(name)) {
        expect(value === null || (value as number) >= 5, name).toBe(true);
      }
    }
  });
});
