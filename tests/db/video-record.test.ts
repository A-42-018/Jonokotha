// NT-V2, migration 0309. WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:db).
import { describe, expect, it } from "vitest";
import { actAs, actAsOwner, attempt, createConstituency, createIssue, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

type C = import("pg").Client;
async function addVideo(c: C, issueId: string, user: string, status = "awaiting_upload", path = `${issueId}/${Math.random().toString(36).slice(2)}.mp4`) {
  await c.query(
    `insert into issue_media (issue_id, uploader_id, storage_path, media_type, mime_type, bytes, duration_seconds, upload_status) values ($1,$2,$3,'video','video/mp4',5000000,12,$4)`,
    [issueId, user, path, status]);
  return path;
}
/** One user with `n` issues, each carrying one video (the one-per-issue rule stops two on the same issue). */
async function withVideos(c: C, n: number) {
  const A = await createConstituency(c);
  const user = await createUser(c);
  for (let i = 0; i < n; i++) { const issue = await createIssue(c, A, user); await addVideo(c, issue.id, user); }
  return { A, user };
}
const allowed = async (c: C, user: string | null) => { await actAs(c, user); try { return await scalar<boolean>(c, "select video_start_allowed()"); } finally { await actAsOwner(c); } };

describe("bucket, setting and flag (0309)", () => {
  it("the bucket takes 50 MB and 3GP", () => withClient(async (c) => {
    if (!(await scalar(c, "select to_regclass('storage.buckets')"))) return;
    const { rows } = await c.query("select file_size_limit, allowed_mime_types, public from storage.buckets where id = 'issue-video'");
    expect(rows[0]).toMatchObject({ file_size_limit: "50000000", public: false });
    expect(rows[0].allowed_mime_types).toEqual(expect.arrayContaining(["video/mp4", "video/webm", "video/quicktime", "video/3gpp"]));
  }));
  it("the daily limit starts at 5 and the resumable flag starts off", () => withClient(async (c) => {
    expect(await scalar<string>(c, "select value::text from app_settings where key = 'video_daily_limit'")).toBe("5");
    expect(await scalar<boolean>(c, "select enabled from feature_flags where key = 'video_resumable'")).toBe(false);
  }));
  it("the migration can be run again without error", () => withClient(async (c) => {
    const sql = (await import("node:fs")).readFileSync("supabase/migrations/0309_video_record.sql", "utf8");
    await c.query(sql); await c.query(sql);
    expect(await scalar<number>(c, "select count(*)::int from feature_flags where key = 'video_resumable'")).toBe(1);
  }));
});

describe("video_start_allowed (G7 daily limit)", () => {
  it("a person with no videos may start one; someone not signed in may not", () => withClient((c) => tx(c, async () => {
    const user = await createUser(c);
    expect(await allowed(c, user)).toBe(true);
    await actAs(c, null); // signed-out visitors may not even call it
    expect(await attempt(c, "select video_start_allowed()")).toMatchObject({ ok: false, code: "42501" });
    await actAsOwner(c);
  })));
  it("after the limit is reached in 24 hours the answer is no; before it, yes", () => withClient((c) => tx(c, async () => {
    const { user } = await withVideos(c, 4);
    expect(await allowed(c, user)).toBe(true);
    const A = await createConstituency(c); const issue = await createIssue(c, A, user); await addVideo(c, issue.id, user);
    expect(await allowed(c, user)).toBe(false);
  })));
  it("a rejected video still counts (so repeated bad uploads cannot fill storage); a cancelled one is deleted and does not", () => withClient((c) => tx(c, async () => {
    await c.query("update app_settings set value = '2'::jsonb where key = 'video_daily_limit'");
    const { A, user } = await withVideos(c, 1);
    const i2 = await createIssue(c, A, user); await addVideo(c, i2.id, user, "rejected");
    expect(await allowed(c, user)).toBe(false);
    await c.query("delete from issue_media where uploader_id = $1 and upload_status = 'rejected'", [user]);
    expect(await allowed(c, user)).toBe(true);
  })));
  it("videos older than a day do not count; the limit follows the setting; a missing setting falls back to 5", () => withClient((c) => tx(c, async () => {
    const { user } = await withVideos(c, 5);
    expect(await allowed(c, user)).toBe(false);
    await c.query("update issue_media set created_at = now() - interval '2 days' where uploader_id = $1", [user]);
    expect(await allowed(c, user)).toBe(true);
    await c.query("update issue_media set created_at = now() where uploader_id = $1", [user]);
    await c.query("update app_settings set value = '9'::jsonb where key = 'video_daily_limit'");
    expect(await allowed(c, user)).toBe(true);
    await c.query("delete from app_settings where key = 'video_daily_limit'");
    expect(await allowed(c, user)).toBe(false);
  })));
  it("only signed-in people can call it", () => withClient((c) => tx(c, async () => {
    await actAs(c, null);
    try { expect(await attempt(c, "select video_start_allowed()")).toMatchObject({ ok: false, code: "42501" }); } finally { await actAsOwner(c); }
  })));
});

describe("insert-only storage policy for resumable upload", () => {
  const put = (c: C, name: string, bucket = "issue-video") => attempt(c, "insert into storage.objects (bucket_id, name) values ($1, $2)", [bucket, name]);
  async function kit(c: C) {
    const A = await createConstituency(c);
    const owner = await createUser(c), other = await createUser(c);
    const issue = await createIssue(c, A, owner);
    return { owner, other, issue };
  }
  it("a person may create the object of their own waiting video, and nothing else", () => withClient((c) => tx(c, async () => {
    if (!(await scalar(c, "select to_regclass('storage.objects')"))) return;
    const { owner, other, issue } = await kit(c);
    const mine = await addVideo(c, issue.id, owner);
    const ready = await addVideo(c, (await createIssue(c, await createConstituency(c), owner)).id, owner, "ready");
    await actAs(c, owner);
    try {
      expect(await put(c, mine)).toMatchObject({ ok: true });
      expect(await put(c, ready)).toMatchObject({ ok: false, code: "42501" });                 // already uploaded: no second write
      expect(await put(c, `${issue.id}/not-my-row.mp4`)).toMatchObject({ ok: false, code: "42501" });
      expect(await put(c, mine, "issue-media")).toMatchObject({ ok: false, code: "42501" });   // the policy is for the video bucket only
    } finally { await actAsOwner(c); }
    await actAs(c, other);
    try { expect(await put(c, mine + ".x")).toMatchObject({ ok: false, code: "42501" }); } finally { await actAsOwner(c); }
  })));
  it("someone else cannot write to another person's slot, and anonymous cannot write at all", () => withClient((c) => tx(c, async () => {
    if (!(await scalar(c, "select to_regclass('storage.objects')"))) return;
    const { other, issue, owner } = await kit(c);
    const mine = await addVideo(c, issue.id, owner);
    await actAs(c, other);
    try { expect(await put(c, mine)).toMatchObject({ ok: false, code: "42501" }); } finally { await actAsOwner(c); }
    await actAs(c, null);
    try { expect((await put(c, mine)).ok).toBe(false); } finally { await actAsOwner(c); }
  })));
  it("the policy gives no read, change or delete on stored videos", () => withClient(async (c) => {
    if (!(await scalar(c, "select to_regclass('storage.objects')"))) return;
    const { rows } = await c.query("select cmd from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'issue_video_own_slot_insert'");
    expect(rows).toEqual([{ cmd: "INSERT" }]);
  }));
});
