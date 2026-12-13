// Engineer office work orders (migration 0320). Written without a local database: CI's database job runs it.
import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, addMember, attempt, createConstituency, createIssue, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

let n = 0;
const uniq = () => `eng-${Date.now().toString(36)}-${n++}`;

/** One area with a citizen's report, an office manager, an administrator and an engineer office with one account. */
async function world(c: Client) {
  const area = await createConstituency(c);
  const [citizen, manager, admin, engineer, outsider] = [await createUser(c), await createUser(c, "staff"), await createUser(c, "admin"), await createUser(c, "staff"), await createUser(c, "staff")];
  const agency = await scalar<string>(c, "insert into agencies (key, name_bn, name_en, categories, source, executes_work) values ($1,'নমুনা প্রকৌশল অফিস','Sample Engineer Office','{roads}','test', true) returning id", [uniq()]);
  await addMember(c, manager, area, "office_manager");
  await addMember(c, engineer, area, "agency_liaison");
  await c.query("update office_members set agency_id = $1 where user_id = $2", [agency, engineer]);
  const issue = await createIssue(c, area, citizen);
  const areaKey = await scalar<string>(c, "select key from constituencies where id=$1", [area]);
  return { area, areaKey, citizen, manager, admin, engineer, outsider, agency, issue };
}
type W = Awaited<ReturnType<typeof world>>;

async function send(c: Client, w: W) {
  await actAs(c, w.manager);
  const r = await attempt(c, "select work_send($1,$2,'Fix the broken surface', current_date + 7) as r", [w.issue.id, w.agency]);
  expect(r.ok).toBe(true);
  return (r.ok ? (r.rows[0].r as { referral: string }).referral : "") as string;
}
const stage = (c: Client, id: string, s: string, note: string | null = null) => attempt(c, "select work_set_stage($1,$2,$3) as r", [id, s, note]);
const photo = (c: Client, w: W, id: string, phase = "completion") =>
  attempt(c, "select work_photo_add($1, $2 || '/' || gen_random_uuid() || '.jpg', $3, null, 1000, 10, 10, 'h', 'not_scanned') as r", [id, w.issue.id, phase]);

describe("work order from send to verified", () => {
  it("runs the whole chain; only the office's check resolves the report", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const id = await send(c, w);
    expect(await scalar(c, "select status::text from issues where id=$1", [w.issue.id])).toBe("referred_to_authority");

    await actAs(c, w.engineer);
    expect(await stage(c, id, "in_progress")).toMatchObject({ ok: false, code: "JK003" });          // accept first
    expect((await stage(c, id, "accepted")).ok).toBe(true);
    expect((await stage(c, id, "in_progress")).ok).toBe(true);
    expect(await stage(c, id, "accepted")).toMatchObject({ ok: false, code: "JK001" });             // never back
    expect(await attempt(c, "select work_submit($1,'Surface repaired') as r", [id])).toMatchObject({ ok: false, code: "JK003" });   // photo first
    const p = await photo(c, w, id);
    expect(p.ok).toBe(true);
    const media = p.ok ? (p.rows[0].r as string) : "";
    expect((await attempt(c, "select work_submit($1,'Surface repaired') as r", [id])).ok).toBe(true);
    await actAsOwner(c);
    expect(await scalar(c, "select status::text from issues where id=$1", [w.issue.id])).toBe("referred_to_authority");     // "done" is not "solved"

    // Before the check, the reporter and the public see no engineer photo.
    await actAs(c, w.citizen);
    expect((await c.query("select 1 from issue_media where id=$1", [media])).rowCount).toBe(0);

    await actAs(c, w.manager);
    expect(await attempt(c, "select work_verify($1,'Checked on site','{}'::uuid[]) as r", [id])).toMatchObject({ ok: false, code: "JK002" });
    expect((await attempt(c, "select work_verify($1,'Checked on site', array[$2]::uuid[]) as r", [id, media])).ok).toBe(true);

    await actAsOwner(c);
    expect(await scalar(c, "select status::text from issues where id=$1", [w.issue.id])).toBe("resolved");
    expect(await scalar(c, "select stage from work_orders where referral_id=$1", [id])).toBe("verified");

    await actAs(c, null);
    const steps = (await c.query("select stage from public_work_progress where case_ref=$1 order by created_at, stage", [w.issue.ref])).rows.map((r) => r.stage);
    expect(steps).toEqual(expect.arrayContaining(["sent", "accepted", "in_progress", "done", "verified"]));
    expect((await c.query("select 1 from public_case_events where case_ref=$1 and status_detail='referred_to_authority'", [w.issue.ref])).rowCount).toBe(1);   // work rows stay out of the old timeline
  })));

  it("can be sent back, and the person who did the work cannot check it", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const id = await send(c, w);
    await actAs(c, w.engineer);
    await stage(c, id, "accepted");
    await photo(c, w, id);
    await attempt(c, "select work_submit($1,'Surface repaired') as r", [id]);
    expect(await attempt(c, "select work_return($1,'Not finished') as r", [id])).toMatchObject({ ok: false });   // the engineer is not the checker
    await actAsOwner(c);
    await c.query("update work_orders set completed_by=$1 where referral_id=$2", [w.manager, id]);
    await actAs(c, w.manager);
    expect(await attempt(c, "select work_return($1,'Not finished') as r", [id])).toMatchObject({ ok: false, code: "JK003" });
    await actAsOwner(c);
    await c.query("update work_orders set completed_by=$1 where referral_id=$2", [w.engineer, id]);
    await actAs(c, w.manager);
    expect((await attempt(c, "select work_return($1,'Not finished') as r", [id])).ok).toBe(true);
    await actAs(c, w.engineer);
    expect((await stage(c, id, "in_progress")).ok).toBe(true);
  })));
});

describe("who may do what", () => {
  it("outsiders see and change nothing; the engineer gets no reporter identity; the reporter reads no instructions", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const id = await send(c, w);
    await actAs(c, w.outsider);
    expect(await scalar(c, "select jsonb_array_length(work_mine())")).toBe(0);
    expect(await stage(c, id, "accepted")).toMatchObject({ ok: false, code: "JK404" });
    await actAs(c, w.engineer);
    const mine = await scalar<Record<string, unknown>[]>(c, "select work_mine()");
    expect(mine).toHaveLength(1);
    expect(JSON.stringify(mine)).not.toContain(w.citizen);
    expect(await attempt(c, "select liaison_close_task($1,'done and dusted') as r", [id])).toMatchObject({ ok: false, code: "JK003" });
    await actAs(c, w.citizen);
    expect((await c.query("select 1 from work_orders")).rowCount).toBe(0);
  })));

  it("only an administrator gives an engineer account", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const invite = () => attempt(c, "select create_office_invitation($1,$2,'agency_liaison',null,$3) as r", [`${uniq()}@example.test`, w.areaKey, w.agency]);
    await actAs(c, w.manager);
    expect(await invite()).toMatchObject({ ok: false, code: "42501" });
    await actAs(c, w.admin, "aal2");
    expect((await invite()).ok).toBe(true);
    // The setup screen reads which office a waiting invitation is for.
    expect(await attempt(c, "select agency_id from office_invitations where agency_id = $1", [w.agency])).toMatchObject({ ok: true });
  })));

  it("an office manager can suspend an engineer account but only an administrator switches it back on", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const member = await scalar<string>(c, "select id from office_members where user_id = $1", [w.engineer]);
    const set = (status: string) => attempt(c, "select office_set_member_status($1,$2,'checked by the test') as r", [member, status]);
    await actAs(c, w.manager);
    expect((await set("suspended")).ok).toBe(true);
    expect(await set("active")).toMatchObject({ ok: false, code: "42501" });
    await actAs(c, w.admin, "aal2");
    expect((await set("active")).ok).toBe(true);
  })));

  it("a report with an open order cannot get a second one, and settling the report ends the order", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const id = await send(c, w);
    expect(await attempt(c, "select work_send($1,$2) as r", [w.issue.id, w.agency])).toMatchObject({ ok: false, code: "JK003" });
    expect((await attempt(c, "select transition_issue($1,'resolved', '{\"resolution_note\":\"Fixed by others\"}'::jsonb) as r", [w.issue.id])).ok).toBe(true);
    await actAsOwner(c);
    expect(await scalar(c, "select stage from work_orders where referral_id=$1", [id])).toBe("cancelled");
  })));

  it("erasing the engineer's account keeps the work photo without a name", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const id = await send(c, w);
    await actAs(c, w.engineer);
    await stage(c, id, "accepted");
    await photo(c, w, id);
    await actAsOwner(c);
    await c.query("select erase_user_data_unchecked($1)", [w.engineer]);
    expect((await c.query("select uploader_id from issue_media where referral_id=$1", [id])).rows).toEqual([{ uploader_id: null }]);
  })));
});
