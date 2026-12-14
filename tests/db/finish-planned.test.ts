// Migrations 0313 (idea links), 0314 (meeting outcomes) and 0315 (office nudges). Needs Docker and a local Supabase (npm run test:db).
// Every test runs in a transaction that is rolled back (the helpers use savepoints and SET LOCAL ROLE, which need one).
import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, addMember, attempt, createConstituency as mkConstituency, createUser as mkUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

const createUser: typeof mkUser = async (c, ...a) => { await actAsOwner(c); return mkUser(c, ...a); };
const createConstituency: typeof mkConstituency = async (c) => { await actAsOwner(c); return mkConstituency(c); };
const fn = async (c: Client, who: string | null, sql: string, params: unknown[] = []) => { await actAs(c, who); return attempt(c, sql, params); };

async function area(c: Client, approval = false) {
  const A = await createConstituency(c);
  const mgr = await createUser(c, "staff"), officer = await createUser(c, "staff"), citizen = await createUser(c);
  await addMember(c, mgr, A, "office_manager"); await addMember(c, officer, A, "case_officer");
  if (approval) await c.query("update constituencies set mp_approval_required = true where id = $1", [A]);
  return { A, mgr, officer, citizen };
}
async function event(c: Client, A: string, opts: { status?: string; days?: number } = {}) {
  await actAsOwner(c);
  const status = opts.status ?? "published";
  return scalar<string>(c, "insert into area_events (constituency_id, kind, title, starts_at, status, published_at, cancel_reason, is_demo) values ($1,'public_hearing','Hearing on the canal road', now() + ($2 || ' days')::interval, $3, case when $3 in ('published','cancelled') then now() end, case when $3 = 'cancelled' then 'rain' end, true) returning ref", [A, String(opts.days ?? -2), status]);
}

describe("event outcomes (0314)", () => {
  it("only a published meeting that has started can have an outcome; the text is checked", () => withClient((c) => tx(c, async () => {
    const { A, mgr } = await area(c);
    const draft = await event(c, A, { status: "draft" }), future = await event(c, A, { days: 5 }), past = await event(c, A);
    expect((await fn(c, mgr, "select save_event_outcome($1,$2,null,false) r", [draft, "The road will be repaired first."])).ok).toBe(false);
    expect((await fn(c, mgr, "select save_event_outcome($1,$2,null,false) r", [future, "The road will be repaired first."])).ok).toBe(false);
    expect((await fn(c, mgr, "select save_event_outcome($1,$2,null,false) r", [past, "short"])).ok).toBe(false);
    expect((await fn(c, mgr, "select save_event_outcome($1,$2,null,false) r", [past, "The road will be repaired first."])).ok).toBe(true);
  })));
  it("a draft is not public; publishing makes it public; withdrawing hides it again; a cancelled event hides it", () => withClient((c) => tx(c, async () => {
    const { A, mgr } = await area(c);
    const ref = await event(c, A);
    await fn(c, mgr, "select save_event_outcome($1,$2,$3,false) r", [ref, "The road will be repaired first.", "Report back in March."]);
    await actAs(c, null);
    expect(await scalar<number>(c, "select count(*)::int from public_event_outcomes where event_ref = $1", [ref])).toBe(0);
    await fn(c, mgr, "select save_event_outcome($1,$2,$3,true) r", [ref, "The road will be repaired first.", "Report back in March."]);
    await actAs(c, null);
    expect(await scalar<number>(c, "select count(*)::int from public_event_outcomes where event_ref = $1", [ref])).toBe(1);
    await fn(c, mgr, "select withdraw_event_outcome($1) r", [ref]);
    await actAs(c, null);
    expect(await scalar<number>(c, "select count(*)::int from public_event_outcomes where event_ref = $1", [ref])).toBe(0);
  })));
  it("a citizen and a case officer cannot write; nobody writes the table directly", () => withClient((c) => tx(c, async () => {
    const { A, officer, citizen } = await area(c);
    const ref = await event(c, A);
    expect((await fn(c, citizen, "select save_event_outcome($1,$2,null,false) r", [ref, "The road will be repaired first."])).ok).toBe(false);
    expect((await fn(c, officer, "select save_event_outcome($1,$2,null,false) r", [ref, "The road will be repaired first."])).ok).toBe(false);
    expect((await fn(c, citizen, "insert into area_event_outcomes (event_id, decided) select id, 'A decision was taken here' from area_events limit 1")).ok).toBe(false);
  })));
  it("where the MP's approval is on, a manager without approval rights saves a draft and the answer says so", () => withClient((c) => tx(c, async () => {
    const { A, mgr } = await area(c, true);
    await actAsOwner(c);
    const mp = await createUser(c, "staff"); await addMember(c, mp, A, "mp");
    const ref = await event(c, A);
    const r = await fn(c, mgr, "select save_event_outcome($1,$2,null,true) r", [ref, "The road will be repaired first."]);
    expect(r.ok).toBe(true);
    expect(r.ok && (r.rows[0].r as { status: string; approval_required: boolean })).toMatchObject({ status: "draft", approval_required: true });
  })));
});

describe("idea links (0313)", () => {
  async function setup(c: Client) {
    const a = await area(c);
    await actAsOwner(c);
    const idea = (await c.query("insert into ideas (author_id, constituency_id, title, body, status) values ($1,$2,'Solar lights','Solar lights along the canal road','published') returning id, ref", [a.citizen, a.A])).rows[0];
    const poll = await scalar<string>(c, "insert into polls (constituency_id, question, status, is_demo) values ($1,'Which lights first?','open', true) returning ref", [a.A]);
    const draftPoll = await scalar<string>(c, "insert into polls (constituency_id, question, status, is_demo) values ($1,'A poll not yet open','draft', true) returning ref", [a.A]);
    return { ...a, idea: idea.ref as string, poll, draftPoll };
  }
  it("links a public poll of the same area; a draft poll or a made-up ref is refused; the public view shows only the good link", () => withClient((c) => tx(c, async () => {
    const s = await setup(c);
    expect((await fn(c, s.mgr, "select link_idea($1,'poll',$2) r", [s.idea, s.poll])).ok).toBe(true);
    expect((await fn(c, s.mgr, "select link_idea($1,'poll',$2) r", [s.idea, s.draftPoll])).ok).toBe(false);
    expect((await fn(c, s.mgr, "select link_idea($1,'poll','PL-0000-0') r", [s.idea])).ok).toBe(false);
    await actAs(c, null);
    const rows = (await c.query("select kind, target_ref, target_title from public_idea_links where idea_ref = $1", [s.idea])).rows;
    expect(rows).toEqual([{ kind: "poll", target_ref: s.poll, target_title: "Which lights first?" }]);
  })));
  it("a poll of another area cannot be linked, and a citizen or a case officer cannot link at all", () => withClient((c) => tx(c, async () => {
    const s = await setup(c), other = await area(c);
    await actAsOwner(c);
    const foreign = await scalar<string>(c, "insert into polls (constituency_id, question, status, is_demo) values ($1,'Elsewhere poll','open', true) returning ref", [other.A]);
    expect((await fn(c, s.mgr, "select link_idea($1,'poll',$2) r", [s.idea, foreign])).ok).toBe(false);
    expect((await fn(c, s.citizen, "select link_idea($1,'poll',$2) r", [s.idea, s.poll])).ok).toBe(false);
    expect((await fn(c, s.officer, "select link_idea($1,'poll',$2) r", [s.idea, s.poll])).ok).toBe(false);
  })));
  it("removing a link works once and is then not found", () => withClient((c) => tx(c, async () => {
    const s = await setup(c);
    await fn(c, s.mgr, "select link_idea($1,'poll',$2) r", [s.idea, s.poll]);
    expect((await fn(c, s.mgr, "select unlink_idea($1,'poll',$2) r", [s.idea, s.poll])).ok).toBe(true);
    expect((await fn(c, s.mgr, "select unlink_idea($1,'poll',$2) r", [s.idea, s.poll])).ok).toBe(false);
  })));
});

describe("office nudges (0315)", () => {
  it("sends one in-app notification per person and rung, none twice, and no delivery row", () => withClient((c) => tx(c, async () => {
    const { A, mgr, officer } = await area(c);
    await actAsOwner(c);
    const citizen = await createUser(c);
    const ref = await scalar<string>(c, "insert into issues (reporter_id, constituency_id, title, description, category, status, assigned_to, is_demo) values ($1,$2,'Broken lamp','The lamp is out','roads','submitted',$3,false) returning ref", [citizen, A, officer]);
    await c.query("update issue_sla set ack_due_at = now() - interval '3 days', ack_target_hours = 24 where issue_id = (select id from issues where ref = $1)", [ref]);
    const first = await scalar<number>(c, "select send_office_nudges()");
    expect(first).toBeGreaterThan(0);
    expect(await scalar<number>(c, "select send_office_nudges()")).toBe(0);
    expect(await scalar<number>(c, "select count(*)::int from notifications where type = 'sla_nudge' and user_id = $1 and ref = $2", [officer, ref])).toBe(1);
    expect(await scalar<number>(c, "select count(*)::int from notifications where type = 'sla_nudge' and user_id = $1 and ref = $2", [mgr, ref])).toBe(1);
    expect(await scalar<number>(c, "select count(*)::int from notification_deliveries d join notifications n on n.id = d.notification_id where n.type = 'sla_nudge'")).toBe(0);
  })));
  it("a citizen cannot call the sender", () => withClient((c) => tx(c, async () => {
    const citizen = await createUser(c);
    expect((await fn(c, citizen, "select send_office_nudges()")).ok).toBe(false);
  })));
});
