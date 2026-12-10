// NT-V1, migration 0300. WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:db).
import { describe, expect, it } from "vitest";
import { actAs, actAsOwner, addMember, attempt, createConstituency, createIssue, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

const CHECKLIST = { no_bystanders: true, no_children: true, no_plates: true, sound_ok: true };

async function kit(c: import("pg").Client) {
  const A = await createConstituency(c);
  const citizen = await createUser(c);
  const manager = await createUser(c, "staff");
  await addMember(c, manager, A, "office_manager");
  const issue = await createIssue(c, A, citizen);
  return { A, citizen, manager, issue };
}
/** Closes a report 40 days ago, past the status guard that otherwise only lets the workflow functions change a status. */
async function closeLongAgo(c: import("pg").Client, issueId: string) {
  await c.query("select set_config('app.in_transition','on',true)");
  await c.query("update issues set status='closed', closed_at = now() - interval '40 days' where id=$1", [issueId]);
  await c.query("select set_config('app.in_transition','',true)");
}
async function addVideo(c: import("pg").Client, k: Awaited<ReturnType<typeof kit>>, status = "ready", extra = "") {
  const { rows } = await c.query(
    `insert into issue_media (issue_id, uploader_id, storage_path, media_type, mime_type, bytes, duration_seconds, upload_status ${extra ? "," + extra.split("=")[0] : ""})
     values ($1,$2,$3,'video','video/mp4',5000000,12,$4 ${extra ? "," + extra.split("=")[1] : ""}) returning id`,
    [k.issue.id, k.citizen, `${k.issue.id}/${Math.random()}.mp4`, status]);
  return rows[0].id as string;
}
const review = async (c: import("pg").Client, k: Awaited<ReturnType<typeof kit>>, id: string, vis: string, status: string, list?: object) => {
  await actAs(c, k.manager);
  try { return list ? await attempt(c, "select review_issue_media($1,$2,$3,$4::jsonb)", [id, vis, status, JSON.stringify(list)]) : await attempt(c, "select review_issue_media($1,$2,$3)", [id, vis, status]); }
  finally { await actAsOwner(c); }
};

describe("review_issue_media (E5)", () => {
  it("refuses to approve a video whose upload is not ready", () => withClient((c) => tx(c, async () => {
    const k = await kit(c);
    const id = await addVideo(c, k, "awaiting_upload");
    expect(await review(c, k, id, "office", "approved")).toMatchObject({ ok: false, code: "JK003" });
  })));
  it("refuses to approve a file that failed the safety check", () => withClient((c) => tx(c, async () => {
    const k = await kit(c);
    const id = await addVideo(c, k, "ready", "scan_status='infected'");
    expect(await review(c, k, id, "office", "approved")).toMatchObject({ ok: false, code: "JK003" });
  })));
  it("a public video needs the four-point checklist; with it, the checklist is stored", () => withClient((c) => tx(c, async () => {
    const k = await kit(c);
    const id = await addVideo(c, k);
    expect(await review(c, k, id, "public", "approved")).toMatchObject({ ok: false, code: "JK002" });
    expect(await review(c, k, id, "public", "approved", { ...CHECKLIST, no_plates: false })).toMatchObject({ ok: false, code: "JK002" });
    expect(await review(c, k, id, "public", "approved", CHECKLIST)).toMatchObject({ ok: true });
    expect(await scalar(c, "select (review_checklist ->> 'no_children')::boolean from issue_media where id=$1", [id])).toBe(true);
    expect(await scalar(c, "select visibility from issue_media where id=$1", [id])).toBe("public");
  })));
  it("approval for the office alone needs no checklist, and a rejection is always allowed", () => withClient((c) => tx(c, async () => {
    const k = await kit(c);
    const id = await addVideo(c, k);
    expect(await review(c, k, id, "office", "approved")).toMatchObject({ ok: true });
    expect(await review(c, k, id, "private", "rejected")).toMatchObject({ ok: true });
  })));
  it("the audit log records the review", () => withClient((c) => tx(c, async () => {
    const k = await kit(c);
    const id = await addVideo(c, k);
    await review(c, k, id, "office", "approved");
    expect(await scalar(c, "select count(*)::int from audit_logs where action='issue_media.review' and resource_id=$1", [id])).toBe(1);
  })));
});

describe("issue_media_limit and the stale sweep (E2)", () => {
  it("a stale awaiting_upload slot (older than 2 hours) no longer blocks a new video", () => withClient((c) => tx(c, async () => {
    const k = await kit(c);
    const stale = await addVideo(c, k, "awaiting_upload");
    expect((await attempt(c, "insert into issue_media (issue_id, uploader_id, storage_path, media_type, upload_status) values ($1,$2,'x','video','awaiting_upload')", [k.issue.id, k.citizen])).ok).toBe(false);
    await c.query("update issue_media set created_at = now() - interval '3 hours' where id=$1", [stale]);
    expect((await attempt(c, "insert into issue_media (issue_id, uploader_id, storage_path, media_type, upload_status) values ($1,$2,'y','video','awaiting_upload')", [k.issue.id, k.citizen])).ok).toBe(true);
  })));
  it("sweep_stale_video_uploads rejects slots older than a day, returns their paths, and is service-role only", () => withClient((c) => tx(c, async () => {
    const k = await kit(c);
    const old = await addVideo(c, k, "awaiting_upload");
    await c.query("update issue_media set created_at = now() - interval '25 hours' where id=$1", [old]);
    const r = (await c.query("select sweep_stale_video_uploads() as r")).rows[0].r;
    expect(r.rejected).toBe(1);
    expect(r.video_paths).toHaveLength(1);
    expect(await scalar(c, "select upload_status from issue_media where id=$1", [old])).toBe("rejected");
    await c.query("set local role authenticated");
    expect((await attempt(c, "select sweep_stale_video_uploads()")).ok).toBe(false);
  })));
});

describe("erasure and retention reach both buckets (G3)", () => {
  it("erase_user_data returns photo, poster and video paths apart", () => withClient((c) => tx(c, async () => {
    const k = await kit(c);
    await c.query("insert into issue_media (issue_id, uploader_id, storage_path, media_type) values ($1,$2,'i/p.jpg','image')", [k.issue.id, k.citizen]);
    const v = await addVideo(c, k);
    await c.query("update issue_media set poster_path=$2 where id=$1", [v, `${k.issue.id}/posters/${v}.jpg`]);
    const r = (await c.query("select erase_user_data($1) as r", [k.citizen])).rows[0].r;
    expect(r.erased).toBe(true);
    expect(r.storage_paths).toEqual(expect.arrayContaining(["i/p.jpg", `${k.issue.id}/posters/${v}.jpg`]));
    expect(r.video_paths).toHaveLength(1);
    expect(await scalar(c, "select count(*)::int from issue_media where uploader_id=$1", [k.citizen])).toBe(0);
  })));
  it("run_retention keeps private videos of closed reports while no period is set, and removes them once it is", () => withClient((c) => tx(c, async () => {
    const k = await kit(c);
    await closeLongAgo(c, k.issue.id);
    const v = await addVideo(c, k);
    let r = (await c.query("select run_retention() as r")).rows[0].r;
    expect(r.videos_removed).toBe(0);
    expect(await scalar(c, "select count(*)::int from issue_media where id=$1", [v])).toBe(1);
    await c.query("update app_settings set value='30'::jsonb where key='video_retention_days_after_close'");
    r = (await c.query("select run_retention() as r")).rows[0].r;
    expect(r.videos_removed).toBe(1);
    expect(r.video_paths).toHaveLength(1);
  })));
  it("a legal hold on the issue protects its video from retention", () => withClient((c) => tx(c, async () => {
    const k = await kit(c);
    await closeLongAgo(c, k.issue.id);
    await addVideo(c, k);
    await c.query("update app_settings set value='30'::jsonb where key='video_retention_days_after_close'");
    await c.query("insert into legal_holds (subject_type, subject_id, reason, authority_ref) values ('issue',$1,'test hold for retention','ref-1')", [k.issue.id]);
    expect((await c.query("select run_retention() as r")).rows[0].r.videos_removed).toBe(0);
  })));
  it("the retention register lists uploaded videos as proposed, with no period", () => withClient((c) => tx(c, async () => {
    const row = (await c.query("select status, retain_days from retention_policies where data_class='uploaded_videos'")).rows[0];
    expect(row).toEqual({ status: "proposed", retain_days: null });
  })));
});
