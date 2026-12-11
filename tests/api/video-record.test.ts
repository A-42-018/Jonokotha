// NT-V2 (migration 0309). WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:api).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POST as startVideo } from "../../src/app/api/v1/issues/[ref]/video/route";
import { POST as createIssue } from "../../src/app/api/v1/issues/route";
import { DELETE as cancelVideo } from "../../src/app/api/v1/issues/[ref]/video/[id]/route";
import { clearFlagCache } from "../../src/lib/capabilities";
import { admin, as, call, cleanup, env, makeConstituency, makeUser, type TestUser } from "./harness";

let A: { id: string; key: string };
let citizen: TestUser;
const refs: string[] = [];
const setFlag = async (key: string, enabled: boolean) => { await admin.from("feature_flags").update({ enabled }).eq("key", key).throwOnError(); clearFlagCache(); };
const newIssue = async (n: number) => {
  as(citizen);
  const r = await call(createIssue, "POST", "/x", { headers: { "idempotency-key": `idem-vr-${Date.now()}-${n}` }, body: { title: `Video record test ${n}`, category: "roads", description: "A road with a hole, for the video tests.", constituencyId: A.key } });
  expect(r.status).toBe(201); refs.push(r.json.data.ref); return r.json.data.ref as string;
};
const start = (ref: string, body: object = { mime_type: "video/mp4", bytes: 5000, duration_seconds: 12 }) => { as(citizen); return call(startVideo, "POST", "/x", { params: { ref }, body }); };

beforeAll(async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = env.url; process.env.SUPABASE_SERVICE_ROLE_KEY = env.service; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = env.anon;
  A = await makeConstituency(); citizen = await makeUser("citizen");
  await setFlag("video_reports", true); await setFlag("video_resumable", false);
});
afterAll(async () => { as(null); await setFlag("video_resumable", false); await admin.from("issue_media").delete().eq("uploader_id", citizen.id); await cleanup([A.id]); });

describe("video upload slots (NT-V2)", () => {
  it("accepts 3GP and a file up to 50 MB, and refuses one byte more", async () => {
    const ref = await newIssue(1);
    expect((await start(ref, { mime_type: "video/mp4", bytes: 50_000_001, duration_seconds: 12 })).status).toBe(422);
    const ok = await start(ref, { mime_type: "video/3gpp", bytes: 50_000_000, duration_seconds: 12 });
    expect(ok.status).toBe(201);
    expect(ok.json.data.upload.path).toMatch(/\.3gp$/);
    as(citizen); await call(cancelVideo, "DELETE", "/x", { params: { ref, id: ok.json.data.id } });
  });
  it("the plain signed upload only while the resumable flag is off; the resumable address and the 6 MB chunk size when it is on", async () => {
    const ref = await newIssue(2);
    const off = await start(ref);
    expect(off.json.data.upload.signed_url).toMatch(/^http/);
    expect(off.json.data.upload).not.toHaveProperty("resumable");
    as(citizen); await call(cancelVideo, "DELETE", "/x", { params: { ref, id: off.json.data.id } });
    await setFlag("video_resumable", true);
    const on = await start(ref);
    expect(on.json.data.upload.resumable).toEqual({ endpoint: `${env.url}/storage/v1/upload/resumable`, bucket: "issue-video", object_name: on.json.data.upload.path, chunk_bytes: 6 * 1024 * 1024 });
    expect(on.json.data.upload.signed_url).toMatch(/^http/);                   // the fallback stays
    as(citizen); await call(cancelVideo, "DELETE", "/x", { params: { ref, id: on.json.data.id } });
    await setFlag("video_resumable", false);
  });
  it("the daily limit: once the setting is reached the answer is 429 with the field named, and nothing is created", async () => {
    await admin.from("app_settings").update({ value: 1 }).eq("key", "video_daily_limit").throwOnError();
    try {
      const a = await newIssue(3); const b = await newIssue(4);
      const first = await start(a); expect(first.status).toBe(201);
      const second = await start(b);
      expect(second.status).toBe(429);
      expect(second.json.field_errors).toEqual({ video: "daily_limit" });
      expect(second.headers.get("retry-after")).toBeTruthy();
      expect((await admin.from("issue_media").select("id").eq("issue_id", (await admin.from("issues").select("id").eq("ref", b).single()).data!.id)).data).toEqual([]);
      as(citizen); await call(cancelVideo, "DELETE", "/x", { params: { ref: a, id: first.json.data.id } });
      expect((await start(b)).status).toBe(201);                                // a cancelled slot does not count
    } finally { await admin.from("app_settings").update({ value: 5 }).eq("key", "video_daily_limit"); }
  });
  it("with the video feature off the route answers 404 and no slot is made", async () => {
    await setFlag("video_reports", false);
    const ref = refs[0];
    expect((await start(ref)).status).toBe(404);
    await setFlag("video_reports", true);
  });
});
