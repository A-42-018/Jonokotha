// NT-N1 (migration 0304). WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:api).
// A test session is a password sign-in (aal1): it can never reach aal2, which is exactly what "publish is refused without a two-step session" needs. The
// approval paths that need aal2 are covered against the database in tests/db/notices.test.ts. All bodies and links are invented test data.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as list, POST as create } from "../../src/app/api/v1/office/gov/notices/route";
import { GET as detail, PATCH as patch } from "../../src/app/api/v1/office/gov/notices/[ref]/route";
import { POST as submit } from "../../src/app/api/v1/office/gov/notices/[ref]/submit/route";
import { POST as publish } from "../../src/app/api/v1/office/gov/notices/[ref]/publish/route";
import { POST as addFile } from "../../src/app/api/v1/office/gov/notices/[ref]/files/route";
import { GET as queue } from "../../src/app/api/v1/admin/notices/route";
import { POST as fromLink } from "../../src/app/api/v1/admin/notices/from-link/route";
import { POST as adminPublish } from "../../src/app/api/v1/admin/notices/[ref]/publish/route";
import { POST as hide } from "../../src/app/api/v1/admin/notices/[ref]/hide/route";
import { GET as domains, POST as setDomain } from "../../src/app/api/v1/admin/notice-domains/route";
import { clearFlagCache } from "../../src/lib/capabilities";
import { admin, as, call, cleanup, env, makeUser, type TestUser } from "./harness";

let admin1: TestUser, citizen: TestUser, moderator: TestUser, editor: TestUser, approver: TestUser, outsider: TestUser;
const stamp = Date.now().toString(36);
const slug = `t-ntc-${stamp}`, suffix = `t-${stamp}.example.test`;
let bodyId: string, ref: string, wasPublishers: boolean;

const fields = { title_bn: "পরীক্ষার নোটিশ", summary_bn: "এটি কেবল পরীক্ষার জন্য লেখা একটি নোটিশ।" };

beforeAll(async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = env.url; process.env.SUPABASE_SERVICE_ROLE_KEY = env.service; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = env.anon;
  admin1 = await makeUser("admin"); citizen = await makeUser("citizen"); moderator = await makeUser("moderator"); editor = await makeUser("staff"); approver = await makeUser("staff"); outsider = await makeUser("staff");
  const { data } = await admin.from("gov_bodies").insert({
    slug, kind: "department", level: "national", name_bn: "বিভাগ", name_en: `Department ${stamp}`, status: "verified",
    verified_by: admin1.id, verified_at: new Date().toISOString(), source_url: "https://example.test/list", source_checked_at: "2026-12-01",
  }).select("id").single().throwOnError();
  bodyId = data!.id;
  for (const [u, role] of [[editor, "editor"], [approver, "approver"]] as const) {
    await admin.from("gov_members").insert({ user_id: u.id, gov_body_id: bodyId, gov_role: role, status: "active", verification_method: "callback", verification_note: "called the official number", verified_by: admin1.id, verified_at: new Date().toISOString() }).throwOnError();
    u.actor = { ...u.actor!, gov: [{ bodyId, bodySlug: slug, govRole: role }] };
  }
  await admin.from("gov_source_domains").insert({ suffix, reason: "invented test domain for this run" }).throwOnError();
  const f = await admin.from("feature_flags").select("enabled").eq("key", "gov_publishers").single().throwOnError();
  wasPublishers = f.data!.enabled;
  await admin.from("feature_flags").update({ enabled: true }).eq("key", "gov_publishers").throwOnError();
});
afterAll(async () => {
  as(null);
  await admin.from("notices").delete().eq("issuer_body_id", bodyId);
  await admin.from("gov_members").delete().eq("gov_body_id", bodyId);
  await admin.from("gov_bodies").delete().eq("id", bodyId);
  await admin.from("gov_source_domains").delete().eq("suffix", suffix);
  await admin.from("feature_flags").update({ enabled: wasPublishers }).eq("key", "gov_publishers");
  await cleanup();
});

const path = (extra = "") => `/api/v1/office/gov/notices${extra}`;

describe("who may call the office routes", () => {
  it("signed-out visitors get 401; a citizen and a member of no body cannot draft for this body", async () => {
    as(null);
    expect((await call(list, "GET", path())).status).toBe(401);
    for (const u of [citizen, outsider]) {
      as(u);
      expect([403, 404]).toContain((await call(create, "POST", path(), { body: { body: slug, ...fields } })).status);
    }
  });
  it("an editor drafts, reads and changes; the draft is not visible to a person outside the body", async () => {
    as(editor);
    const made = await call(create, "POST", path(), { body: { body: slug, ...fields, source_url: `https://n.${suffix}/1` } });
    expect(made.status).toBe(201);
    ref = made.json.data.ref;
    expect((await call(detail, "GET", path(`/${ref}`), { params: { ref } })).status).toBe(200);
    expect((await call(patch, "PATCH", path(`/${ref}`), { params: { ref }, body: { title_en: "Test notice" } })).status).toBe(200);
    expect((await call(list, "GET", path(`?body=${slug}`))).json.data.items.map((i: { ref: string }) => i.ref)).toContain(ref);
    as(outsider);
    expect((await call(detail, "GET", path(`/${ref}`), { params: { ref } })).status).toBe(404);
  });
  it("a link off the allowlist is refused", async () => {
    as(editor);
    const r = await call(patch, "PATCH", path(`/${ref}`), { params: { ref }, body: { source_url: "https://evil.test/x" } });
    expect(r.status).toBe(422);
  });
});

describe("the second step", () => {
  it("publish is refused without aal2 with the code the browser needs, and nothing changes", async () => {
    as(editor);
    expect((await call(submit, "POST", path(`/${ref}/submit`), { params: { ref } })).status).toBe(200);
    as(approver);
    const r = await call(publish, "POST", path(`/${ref}/publish`), { params: { ref } });
    expect(r.status).toBe(403);
    expect(r.json.field_errors?._).toBe("mfa_required");
    const { data } = await admin.from("notices").select("status").eq("ref", ref).single().throwOnError();
    expect(data!.status).toBe("submitted");
  });
  it("an editor cannot publish at all", async () => {
    as(editor);
    const r = await call(publish, "POST", path(`/${ref}/publish`), { params: { ref } });
    expect(r.status).toBe(403);
    expect(r.json.field_errors?._).toBe("no_permission");
  });
});

describe("files", () => {
  const upload = (bytes: string, name: string) => {
    const boundary = "----nt-boundary";
    const raw = `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: application/pdf\r\n\r\n${bytes}\r\n--${boundary}--\r\n`;
    return { rawBody: raw, headers: { "content-type": `multipart/form-data; boundary=${boundary}` } };
  };
  let draftRef: string;
  beforeAll(async () => { as(editor); draftRef = (await call(create, "POST", path(), { body: { body: slug, ...fields } })).json.data.ref; });
  it("a web page renamed .pdf is refused; a real PDF header is stored", async () => {
    as(editor);
    const bad = await call(addFile, "POST", path(`/${draftRef}/files`), { params: { ref: draftRef }, ...upload("<html><script>alert(1)</script></html>", "a.pdf") });
    expect(bad.status).toBe(422);
    const good = await call(addFile, "POST", path(`/${draftRef}/files`), { params: { ref: draftRef }, ...upload("%PDF-1.4\n%%EOF", "b.pdf") });
    expect(good.status).toBe(201);
    expect(good.json.data.scan_status).toBe("not_scanned");
  });
});

describe("administrator routes", () => {
  it("a citizen and a publisher get 403; a moderator reads the queue and the domains but cannot type a notice or change domains", async () => {
    for (const u of [citizen, editor]) {
      as(u);
      expect((await call(queue, "GET", "/api/v1/admin/notices")).status).toBe(403);
      expect((await call(domains, "GET", "/api/v1/admin/notice-domains")).status).toBe(403);
    }
    as(moderator);
    expect((await call(queue, "GET", "/api/v1/admin/notices")).status).toBe(200);
    expect((await call(domains, "GET", "/api/v1/admin/notice-domains")).status).toBe(200);
    expect((await call(fromLink, "POST", "/api/v1/admin/notices/from-link", { body: { issuer: slug, source_url: `https://n.${suffix}/m` } })).status).toBe(403);
    expect((await call(setDomain, "POST", "/api/v1/admin/notice-domains", { body: { suffix: "x.example.test", reason: "a recorded reason here" } })).status).toBe(403);
  });
  it("an administrator types a notice from a link, cannot publish it without aal2, and the same page cannot be typed twice", async () => {
    as(admin1);
    const made = await call(fromLink, "POST", "/api/v1/admin/notices/from-link", { body: { issuer: slug, source_url: `https://n.${suffix}/typed`, fields } });
    expect(made.status).toBe(201);
    const again = await call(fromLink, "POST", "/api/v1/admin/notices/from-link", { body: { issuer: slug, source_url: `https://n.${suffix}/typed/` } });
    expect(again.status).toBe(409);
    const r = await call(adminPublish, "POST", `/api/v1/admin/notices/${made.json.data.ref}/publish`, { params: { ref: made.json.data.ref } });
    expect([403, 409]).toContain(r.status);
    const h = await call(hide, "POST", `/api/v1/admin/notices/${made.json.data.ref}/hide`, { params: { ref: made.json.data.ref }, body: { reason: "a legal order was received" } });
    expect([403, 409]).toContain(h.status);
  });
});

describe("the flag", () => {
  it("the office routes answer 404 feature_disabled while gov_publishers is off", async () => {
    await admin.from("feature_flags").update({ enabled: false }).eq("key", "gov_publishers").throwOnError();
    clearFlagCache(); // the server keeps flags for 15 seconds
    as(editor);
    const r = await call(list, "GET", path());
    expect(r.status).toBe(404);
    expect(r.json.code).toBe("feature_disabled");
    await admin.from("feature_flags").update({ enabled: true }).eq("key", "gov_publishers").throwOnError();
    clearFlagCache();
  });
});
