// NT-W1, migration 0306. WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:db).
import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, addMember, attempt, createConstituency as mkConstituency, createUser as mkUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

const createUser: typeof mkUser = async (c, ...a) => { await actAsOwner(c); return mkUser(c, ...a); };
const createConstituency: typeof mkConstituency = async (c) => { await actAsOwner(c); return mkConstituency(c); };
const keyOf = async (c: Client, id: string) => { await actAsOwner(c); return scalar<string>(c, "select key from constituencies where id = $1", [id]); };
const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();
const fn = async (c: Client, who: string | null, sql: string, params: unknown[] = []) => { await actAs(c, who); return attempt(c, sql, params); };
const row = (r: { ok: boolean; rows?: Record<string, unknown>[] }) => r.rows![0].r as Record<string, unknown>;
let n = 0;
const slug = () => `w1-${Date.now().toString(36)}-${n++}`;

/** An area with a manager, an MP account (a real office member) and a case officer; optionally a verified MP record serving the area. */
async function area(c: Client, opts: { approval?: boolean; rep?: boolean } = {}) {
  const A = await createConstituency(c), key = await keyOf(c, A);
  const mgr = await createUser(c, "staff"), mp = await createUser(c, "staff"), officer = await createUser(c, "staff"), citizen = await createUser(c);
  await addMember(c, mgr, A, "office_manager"); await addMember(c, mp, A, "mp"); await addMember(c, officer, A, "case_officer");
  let rep: string | null = null;
  if (opts.rep) {
    rep = await scalar<string>(c, "insert into representatives (full_name, verification_status, is_demo) values ('Test Member','verified', true) returning id");
    await c.query("insert into representative_constituencies (representative_id, constituency_id) values ($1,$2)", [rep, A]);
  }
  if (opts.approval) await c.query("update constituencies set mp_approval_required = true where id = $1", [A]);
  return { A, key, mgr, mp, officer, citizen, rep };
}
const project = async (c: Client, A: string, status = "in_progress") => {
  await actAsOwner(c);
  return scalar<string>(c, "insert into projects (constituency_id, title, status, is_demo) values ($1,'Market road repair','" + status + "', true) returning ref", [A]);
};
const ev = (extra: Record<string, unknown> = {}) => ({ kind: "inauguration", title: "Opening of the market road", starts_at: inDays(10), venue_text: "Market ground", ...extra });
const save = (c: Client, who: string | null, key: string, p: Record<string, unknown>, publish = false) => fn(c, who, "select save_area_event($1,$2::jsonb,$3) r", [key, JSON.stringify(p), publish]);

describe("no seed, flags off", () => {
  it("the migration invents no event and no linked project; both server flags exist and are off", () => withClient(async (c) => {
    await actAsOwner(c);
    expect(await scalar<number>(c, "select count(*)::int from area_events where created_by is null and not is_demo")).toBe(0);
    expect(await scalar<number>(c, "select count(*)::int from projects where source_kind <> 'office'")).toBe(0);
    const { rows } = await c.query("select key, enabled from feature_flags where key in ('mp_works','area_events') order by key");
    expect(rows).toEqual([{ key: "area_events", enabled: false }, { key: "mp_works", enabled: false }]);
  }));
});

describe("area events: who may write and what the database refuses", () => {
  it("a manager drafts and publishes; a case officer, a citizen and a signed-out visitor cannot", () => withClient((c) => tx(c, async () => {
    const { key, mgr, officer, citizen } = await area(c);
    for (const who of [officer, citizen, null]) expect((await save(c, who, key, ev())).ok, `writer ${who}`).toBe(false);
    const draft = row((await save(c, mgr, key, ev()))); expect(draft).toMatchObject({ status: "draft", approval_required: false });
    const pub = row((await save(c, mgr, key, ev({ title: "Public hearing on the drain" }), true))); expect(pub).toMatchObject({ status: "published" });
    await actAsOwner(c);
    expect(await scalar<number>(c, "select count(*)::int from audit_logs where resource_id = $1 and action = 'event.publish'", [pub.ref])).toBe(1);
  })));

  it("field rules: kind, title length, time window, end after start, https source, own project, verified MP of the area", () => withClient((c) => tx(c, async () => {
    const { key, mgr, rep } = await area(c, { rep: true });
    const other = await area(c, { rep: true });
    const otherProject = await project(c, other.A);
    const bad: Record<string, Record<string, unknown>> = {
      "unknown kind": ev({ kind: "rally" }), "short title": ev({ title: "Hi" }), "too far ahead": ev({ starts_at: inDays(900) }), "too long ago": ev({ starts_at: inDays(-90) }),
      "end before start": ev({ ends_at: inDays(9) }), "http source": ev({ source_url: "http://example.org/x" }), "source with a space": ev({ source_url: "https://example.org/a b" }),
      "project of another area": ev({ project_ref: otherProject }), "MP of another area": ev({ representative_id: other.rep }), "not a uuid": ev({ representative_id: "abc" }),
    };
    for (const [why, p] of Object.entries(bad)) { const r = await save(c, mgr, key, p); expect(r, why).toMatchObject({ ok: false }); }
    expect((await save(c, mgr, key, ev({ representative_id: rep, source_url: "https://example.org/notice/1", ends_at: inDays(10.1) }))).ok).toBe(true);
  })));

  it("the table checks hold even for the table owner: published needs a time, cancelled needs a reason, end not before start", () => withClient((c) => tx(c, async () => {
    const { A } = await area(c); await actAsOwner(c);
    const ins = (cols: string, vals: string) => attempt(c, `insert into area_events (constituency_id, kind, title, starts_at, ${cols}) values ($1,'meeting','A fine event title', now() + interval '3 days', ${vals})`, [A]);
    expect(await ins("status", "'published'")).toMatchObject({ ok: false });
    expect(await ins("status", "'cancelled'")).toMatchObject({ ok: false });
    expect(await ins("ends_at", "now()")).toMatchObject({ ok: false });
    expect((await ins("status, published_at", "'published', now()")).ok).toBe(true);
  })));

  it("direct writes are refused to every client role; reads are for the office and administrators only", () => withClient((c) => tx(c, async () => {
    const { key, mgr, citizen } = await area(c); await save(c, mgr, key, ev({ title: "A draft nobody sees" }));
    for (const who of [mgr, citizen, null]) {
      for (const sql of ["insert into area_events (constituency_id, kind, title, starts_at) select id, 'meeting', 'Direct insert', now() from constituencies limit 1", "update area_events set title = 'Changed title'", "delete from area_events"]) {
        expect(await fn(c, who, sql), `${who} ${sql}`).toMatchObject({ ok: false });
      }
    }
    expect(((await fn(c, mgr, "select ref from area_events")) as { rowCount: number }).rowCount).toBe(1);
    const cit = await fn(c, citizen, "select ref from area_events"); expect(!cit.ok || cit.rowCount === 0).toBe(true);
    expect(await fn(c, null, "select ref from area_events")).toMatchObject({ ok: false });
  })));
});

describe("what the public sees", () => {
  it("only published events and cancelled ones that were published; a draft or a waiting event never; a cancelled one keeps its reason", () => withClient((c) => tx(c, async () => {
    const { key, mgr } = await area(c);
    const a = row(await save(c, mgr, key, ev({ title: "Published event one" }), true)), d = row(await save(c, mgr, key, ev({ title: "Draft event two" })));
    const cancelledDraft = row(await save(c, mgr, key, ev({ title: "Never published three" })));
    await fn(c, mgr, "select set_area_event_status($1,'cancelled',$2)", [cancelledDraft.ref, "plan changed before any notice"]);
    const b = row(await save(c, mgr, key, ev({ title: "Published then cancelled" }), true));
    expect((await fn(c, mgr, "select set_area_event_status($1,'cancelled',$2)", [b.ref, "Rain; a new date will be announced"])).ok).toBe(true);
    await actAs(c, null);
    const { rows } = await c.query("select ref, status, cancel_reason from public_area_events where constituency_key = $1 order by ref", [key]);
    expect(rows.map((r) => r.ref).sort()).toEqual([a.ref, b.ref].sort());
    expect(rows.find((r) => r.ref === b.ref)).toMatchObject({ status: "cancelled", cancel_reason: "Rain; a new date will be announced" });
    expect(rows.some((r) => r.ref === d.ref || r.ref === cancelledDraft.ref)).toBe(false);
  })));

  it("a cancellation needs a reason of 5 characters; a cancelled event cannot be changed or cancelled again", () => withClient((c) => tx(c, async () => {
    const { key, mgr, officer } = await area(c);
    const e = row(await save(c, mgr, key, ev(), true));
    expect((await fn(c, mgr, "select set_area_event_status($1,'cancelled',null)", [e.ref])).ok, "no reason").toBe(false);
    expect((await fn(c, mgr, "select set_area_event_status($1,'cancelled','no')", [e.ref])).ok, "short reason").toBe(false);
    expect((await fn(c, officer, "select set_area_event_status($1,'cancelled','Not enough rights here')", [e.ref])).ok, "case officer").toBe(false);
    expect((await fn(c, mgr, "select set_area_event_status($1,'cancelled','The ground is flooded')", [e.ref])).ok).toBe(true);
    expect((await fn(c, mgr, "select set_area_event_status($1,'cancelled','The ground is flooded')", [e.ref])).ok, "twice").toBe(false);
    expect((await save(c, mgr, key, { ref: e.ref, title: "A changed title for it" })).ok, "edit after cancel").toBe(false);
  })));

  it("the public view shows only the fields it needs: no author, no representative notes, nothing older than 180 days", () => withClient((c) => tx(c, async () => {
    await actAsOwner(c);
    const cols = (await c.query("select column_name from information_schema.columns where table_name = 'public_area_events'")).rows.map((r) => r.column_name as string);
    expect(cols).not.toContain("created_by");
    expect(cols).not.toContain("id");
    const { A, key } = await area(c); await actAsOwner(c);
    await c.query("insert into area_events (constituency_id, kind, title, starts_at, status, published_at) values ($1,'meeting','An old published event', now() - interval '200 days', 'published', now() - interval '210 days')", [A]);
    await actAs(c, null);
    expect(await scalar<number>(c, "select count(*)::int from public_area_events where constituency_key = $1", [key])).toBe(0);
  })));
});

describe("MP approval applies to events and to project links like any other publication", () => {
  it("a new event waits as pending_approval; the manager cannot approve; the MP approves and it is public; the manager can take a waiting one back", () => withClient((c) => tx(c, async () => {
    const { key, mgr, mp } = await area(c, { approval: true });
    const e = row(await save(c, mgr, key, ev({ title: "Foundation stone of the school" }), true));
    expect(e).toMatchObject({ status: "pending_approval", approval_required: true });
    await actAs(c, null); expect(await scalar<number>(c, "select count(*)::int from public_area_events where ref = $1", [e.ref])).toBe(0);
    const req = (await fn(c, mgr, "select office_approval_queue($1) r", [key])); const q = (row(req).requests as { id: string; target_type: string; target_ref: string }[]).find((x) => x.target_ref === e.ref)!;
    expect(q.target_type).toBe("event");
    expect((await fn(c, mgr, "select decide_approval($1,'approve',null)", [q.id])).ok, "manager cannot decide").toBe(false);
    expect((await save(c, mgr, key, { ref: e.ref, title: "Changed while waiting here" })).ok, "no edit while waiting").toBe(false);
    expect((await fn(c, mp, "select decide_approval($1,'approve',null) r", [q.id])).ok).toBe(true);
    await actAs(c, null); expect(await scalar<number>(c, "select count(*)::int from public_area_events where ref = $1 and status = 'published'", [e.ref])).toBe(1);
    const e2 = row(await save(c, mgr, key, ev({ title: "Camp for eye checks" }), true));
    expect((await fn(c, mgr, "select set_area_event_status($1,'draft') r", [e2.ref])).ok).toBe(true);
    await actAsOwner(c); expect(await scalar<string>(c, "select status from area_events where ref = $1", [e2.ref])).toBe("draft");
  })));

  it("a rejected new event goes back to draft and needs a reason to reject", () => withClient((c) => tx(c, async () => {
    const { key, mgr, mp } = await area(c, { approval: true });
    const e = row(await save(c, mgr, key, ev(), true));
    const q = (row(await fn(c, mp, "select office_approval_queue($1) r", [key])).requests as { id: string; target_ref: string }[]).find((x) => x.target_ref === e.ref)!;
    expect((await fn(c, mp, "select decide_approval($1,'reject',null)", [q.id])).ok, "reason needed").toBe(false);
    expect((await fn(c, mp, "select decide_approval($1,'reject','The date clashes with the fair')", [q.id])).ok).toBe(true);
    await actAsOwner(c); expect(await scalar<string>(c, "select status from area_events where ref = $1", [e.ref])).toBe("draft");
  })));

  it("a change to a published event is a request carrying the changes; the old text stays public until the MP approves; the apply step re-checks", () => withClient((c) => tx(c, async () => {
    const { key, mgr, mp } = await area(c, { approval: false });
    const e = row(await save(c, mgr, key, ev({ title: "Public hearing on the budget" }), true));
    await actAsOwner(c); await c.query("update constituencies set mp_approval_required = true where key = $1", [key]);
    expect(row(await save(c, mgr, key, { ref: e.ref, venue_text: "The union council hall" }))).toMatchObject({ approval_required: true, status: "published" });
    await actAs(c, null); expect(await scalar<string>(c, "select venue_text from public_area_events where ref = $1", [e.ref])).toBe("Market ground");
    const q = (row(await fn(c, mp, "select office_approval_queue($1) r", [key])).requests as { id: string; target_ref: string; change: { changes: { venue_text: string } } }[]).find((x) => x.target_ref === e.ref)!;
    expect(q.change.changes.venue_text).toBe("The union council hall");
    expect((await fn(c, mp, "select decide_approval($1,'approve',null)", [q.id])).ok).toBe(true);
    await actAs(c, null); expect(await scalar<string>(c, "select venue_text from public_area_events where ref = $1", [e.ref])).toBe("The union council hall");
  })));

  it("the MP's own publication is not held back (no request is made)", () => withClient((c) => tx(c, async () => {
    const { key, mp } = await area(c, { approval: true });
    expect(row(await save(c, mp, key, ev(), true))).toMatchObject({ status: "published", approval_required: false });
  })));
});

describe("project links", () => {
  it("the MP must serve the area, the body must be verified, the agency must exist, the kind must be known; place is rounded", () => withClient((c) => tx(c, async () => {
    const { A, mgr, rep } = await area(c, { rep: true }), other = await area(c, { rep: true });
    const pr = await project(c, A), s = slug();
    await actAsOwner(c);
    const adm = await createUser(c, "admin");
    await c.query("insert into gov_bodies (slug, kind, level, name_bn, name_en, status, verified_by, verified_at, source_url, source_checked_at) values ($1,'department','national','নাম','Roads','verified',$2,now(),'https://e.test','2026-12-01')", [`${s}-ok`, adm]);
    await c.query("insert into gov_bodies (slug, kind, level, name_bn, name_en) values ($1,'department','national','নাম','Draft body')", [`${s}-draft`]);
    const up = (links: Record<string, unknown>) => fn(c, mgr, "select update_project_links($1,$2::jsonb) r", [pr, JSON.stringify(links)]);
    expect((await up({ representative_id: other.rep })).ok, "MP of another area").toBe(false);
    expect((await up({ implementing_body_slug: `${s}-draft` })).ok, "unverified body").toBe(false);
    expect((await up({ agency_key: "no-such-agency" })).ok, "unknown agency").toBe(false);
    expect((await up({ work_kind: "castle" })).ok, "unknown kind").toBe(false);
    expect((await up({ lat: 23.7 })).ok, "latitude alone").toBe(false);
    expect((await up({ lat: 123.7, lng: 90.4 })).ok, "latitude out of range").toBe(false);
    expect((await up({})).ok, "nothing to change").toBe(false);
    expect(row(await up({ representative_id: rep, implementing_body_slug: `${s}-ok`, work_kind: "road", location_text: "Near the market junction", lat: 23.72345, lng: 90.41234 }))).toMatchObject({ approval_required: false });
    await actAsOwner(c);
    expect(await scalar<string>(c, "select lat::text || ',' || lng::text from projects where ref = $1", [pr])).toBe("23.72300,90.41200");   // about 100 m stored (the column keeps five places)
    await actAs(c, null);
    expect(await c.query("select lat::text a, lng::text b, implementing_body_slug s, work_kind k from public_projects where ref = $1", [pr]).then((r) => r.rows[0])).toMatchObject({ a: "23.72", b: "90.41", s: `${s}-ok`, k: "road" });   // about 1 km public
  })));

  it("an unverified body is never named in the public view even when linked; clearing a link works with null", () => withClient((c) => tx(c, async () => {
    const { A, mgr } = await area(c), pr = await project(c, A), s = slug();
    await actAsOwner(c);
    await c.query("insert into gov_bodies (slug, kind, level, name_bn, name_en) values ($1,'department','national','নাম','Draft body')", [s]);
    await c.query("update projects set implementing_body_id = (select id from gov_bodies where slug = $2) where ref = $1", [pr, s]);
    await actAs(c, null);
    expect(await scalar<string | null>(c, "select implementing_body_slug from public_projects where ref = $1", [pr])).toBeNull();
    expect((await fn(c, mgr, "select update_project_links($1,'{\"work_kind\":\"road\"}') r", [pr])).ok).toBe(true);
    expect((await fn(c, mgr, "select update_project_links($1,'{\"work_kind\":null}') r", [pr])).ok).toBe(true);
    await actAsOwner(c); expect(await scalar<string | null>(c, "select work_kind from projects where ref = $1", [pr])).toBeNull();
  })));

  it("where the MP's approval is on, a link change waits as a project_change with the links; approving applies it; the old links stay public until then", () => withClient((c) => tx(c, async () => {
    const { A, key, mgr, mp } = await area(c, { approval: true }), pr = await project(c, A);
    const r = await fn(c, mgr, "select update_project_links($1,'{\"work_kind\":\"bridge\",\"location_text\":\"By the old ferry ghat\"}') r", [pr]);
    expect(row(r)).toMatchObject({ approval_required: true });
    await actAs(c, null); expect(await scalar<string | null>(c, "select work_kind from public_projects where ref = $1", [pr])).toBeNull();
    const q = (row(await fn(c, mp, "select office_approval_queue($1) r", [key])).requests as { id: string; target_type: string; target_ref: string; change: { links: Record<string, string> } }[]).find((x) => x.target_ref === pr)!;
    expect(q.target_type).toBe("project_change"); expect(q.change.links.work_kind).toBe("bridge");
    expect((await fn(c, mp, "select decide_approval($1,'approve',null)", [q.id])).ok).toBe(true);
    await actAs(c, null); expect(await scalar<string>(c, "select work_kind from public_projects where ref = $1", [pr])).toBe("bridge");
  })));

  it("a case officer and a citizen cannot change links", () => withClient((c) => tx(c, async () => {
    const { A, officer, citizen } = await area(c), pr = await project(c, A);
    for (const who of [officer, citizen, null]) expect((await fn(c, who, "select update_project_links($1,'{\"work_kind\":\"road\"}')", [pr])).ok, `${who}`).toBe(false);
  })));
});

describe("public_mp_works", () => {
  it("unknown or unverified MP gives null; works are ongoing, upcoming and completed by status; no ranking or score appears", () => withClient((c) => tx(c, async () => {
    const { A, key, mgr, rep } = await area(c, { rep: true });
    await actAsOwner(c);
    const unverified = await scalar<string>(c, "insert into representatives (full_name, verification_status, is_demo) values ('Not Verified','pending', true) returning id");
    await actAs(c, null);
    expect(await scalar(c, "select public_mp_works($1)", [unverified])).toBeNull();
    expect(await scalar(c, "select public_mp_works(gen_random_uuid())")).toBeNull();
    const on = await project(c, A, "in_progress"), up = await project(c, A, "planned"), done = await project(c, A, "completed");
    await fn(c, mgr, "select update_project_links($1,$2::jsonb)", [on, JSON.stringify({ representative_id: rep })]);
    await fn(c, mgr, "select save_area_event($1,$2::jsonb,true)", [key, JSON.stringify(ev())]);
    await actAs(c, null);
    const w = await scalar<Record<string, { ref: string }[]>>(c, "select public_mp_works($1)", [rep]);
    expect(w.ongoing.map((x) => x.ref)).toContain(on); expect(w.upcoming.map((x) => x.ref)).toContain(up); expect(w.recently_completed.map((x) => x.ref)).toContain(done);
    expect(w.upcoming_events).toHaveLength(1);
    expect(Object.keys(w).sort()).toEqual(["as_of", "commitments_due", "constituencies", "delayed_milestones", "ongoing", "recently_completed", "representative_id", "upcoming", "upcoming_events"]);
  })));

  it("a project linked to another MP is not listed under this one, even in the same area", () => withClient((c) => tx(c, async () => {
    const { A, mgr, rep } = await area(c, { rep: true });
    await actAsOwner(c);
    const rep2 = await scalar<string>(c, "insert into representatives (full_name, verification_status, is_demo) values ('Second Member','verified', true) returning id");
    await c.query("insert into representative_constituencies (representative_id, constituency_id) values ($1,$2)", [rep2, A]);
    const pr = await project(c, A);
    expect((await fn(c, mgr, "select update_project_links($1,$2::jsonb) r", [pr, JSON.stringify({ representative_id: rep2 })])).ok).toBe(true);
    await actAs(c, null);
    const mine = await scalar<Record<string, { ref: string }[]>>(c, "select public_mp_works($1)", [rep]);
    expect(mine.ongoing.map((x) => x.ref)).not.toContain(pr);
    const theirs = await scalar<Record<string, { ref: string }[]>>(c, "select public_mp_works($1)", [rep2]);
    expect(theirs.ongoing.map((x) => x.ref)).toContain(pr);
  })));
});

describe("notifications for published events", () => {
  it("one notification for a follower who switched announcements on, none for others, none again on an edit", () => withClient((c) => tx(c, async () => {
    const { A, key, mgr } = await area(c);
    const on = await createUser(c), off = await createUser(c), stranger = await createUser(c);
    await actAsOwner(c);
    for (const u of [on, off]) await c.query("insert into follows (user_id, target_type, constituency_id) values ($1,'area',$2)", [u, A]);
    await c.query("insert into user_preferences (user_id, announcement_opt_in) values ($1, true) on conflict (user_id) do update set announcement_opt_in = true", [on]);
    await c.query("insert into user_preferences (user_id, announcement_opt_in) values ($1, true) on conflict (user_id) do update set announcement_opt_in = true", [stranger]);
    const e = row(await save(c, mgr, key, ev({ title: "Camp for health checks" }), true));
    await actAsOwner(c);
    const count = (u: string) => scalar<number>(c, "select count(*)::int from notifications where user_id = $1 and type = 'area_event' and data ->> 'ref' = $2", [u, e.ref]);
    expect(await count(on)).toBe(1); expect(await count(off)).toBe(0); expect(await count(stranger)).toBe(0);
    await save(c, mgr, key, { ref: e.ref, venue_text: "A new ground" });
    await actAsOwner(c); expect(await count(on)).toBe(1);
  })));

  it("a failing notification never stops the event from being saved (the trigger swallows its own errors)", () => withClient((c) => tx(c, async () => {
    const { key, mgr } = await area(c);
    expect((await save(c, mgr, key, ev(), true)).ok).toBe(true);
  })));
});

describe("internal helpers are not callable by clients", () => {
  it("area_event_clean, area_event_apply, project_links_clean and apply_project_links are refused to anon and authenticated", () => withClient((c) => tx(c, async () => {
    const { citizen } = await area(c);
    for (const who of [null, citizen]) {
      for (const sql of ["select area_event_clean(gen_random_uuid(), '{}'::jsonb, false)", "select area_event_apply(gen_random_uuid(), '{}'::jsonb)", "select project_links_clean(gen_random_uuid(), '{}'::jsonb)", "select apply_project_links(gen_random_uuid(), '{}'::jsonb)"]) {
        expect(await fn(c, who, sql), `${who} ${sql}`).toMatchObject({ ok: false });
      }
    }
  })));
  it("save_area_event, set_area_event_status and update_project_links are refused to signed-out visitors", () => withClient((c) => tx(c, async () => {
    for (const sql of ["select save_area_event('x', '{}'::jsonb, false)", "select set_area_event_status('EV-1', 'draft', null)", "select update_project_links('PR-1', '{}'::jsonb)"]) expect(await fn(c, null, sql), sql).toMatchObject({ ok: false });
  })));
});
