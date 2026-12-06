import { describe, expect, it } from "vitest";
import { actAs, actAsOwner, addMember, attempt, createConstituency, createIssue, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

/** WP 9: office operations (0104 views and batch audit, 0105 step checklist). Needs the local database (Docker); not run where there is none. */
async function seed(c: Parameters<typeof createUser>[0]) {
  const area = await createConstituency(c);
  const key = await scalar<string>(c, "select key from constituencies where id = $1", [area]);
  const manager = await createUser(c, "staff"), officer = await createUser(c, "staff"), citizen = await createUser(c), outsider = await createUser(c, "staff");
  await addMember(c, manager, area, "office_manager");
  await addMember(c, officer, area, "case_officer");
  return { area, key, manager, officer, citizen, outsider };
}

describe("coverage gap (0104)", () => {
  it("never returns a count under 5, and refuses people outside the office", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    for (let i = 0; i < 6; i++) { const x = await createIssue(c, w.area, w.citizen); await c.query("update issues set lat = 23.80, lng = 90.40 where id = $1", [x.id]); }
    for (let i = 0; i < 3; i++) { const x = await createIssue(c, w.area, w.citizen); await c.query("update issues set lat = 23.85, lng = 90.45 where id = $1", [x.id]); }
    await actAs(c, w.manager);
    const g = JSON.parse(JSON.stringify(await scalar(c, "select office_coverage_gap($1, 90, 1000)", [w.key]))) as { cells: { level: string; count: number | null }[] };
    expect(g.cells.some((x) => x.level === "ok" && x.count === 6)).toBe(true);
    expect(g.cells.some((x) => x.level === "few" && x.count === null)).toBe(true);
    expect(g.cells.every((x) => x.count === null || x.count >= 5)).toBe(true);
    await actAs(c, w.outsider);
    expect((await attempt(c, "select office_coverage_gap($1, 90, 1000)", [w.key])).ok, "outside the office").toBe(false);
    await actAs(c, w.citizen);
    expect((await attempt(c, "select office_coverage_gap($1, 90, 1000)", [w.key])).ok, "citizen").toBe(false);
  })));
});

describe("reported again after repair (0104)", () => {
  it("flags an open report near a case resolved earlier, and nothing else", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    const old = await createIssue(c, w.area, w.citizen), fresh = await createIssue(c, w.area, w.citizen), far = await createIssue(c, w.area, w.citizen);
    await c.query("update issues set lat = 23.8000, lng = 90.4000 where id = $1", [old.id]);
    await c.query("update issues set lat = 23.8005, lng = 90.4000 where id = $1", [fresh.id]);
    await c.query("update issues set lat = 23.9000, lng = 90.4000 where id = $1", [far.id]);
    await c.query("select set_config('app.in_transition','on',true)");
    await c.query("update issues set status = 'resolved', resolved_at = now() - interval '10 days', created_at = now() - interval '40 days' where id = $1", [old.id]);
    await actAs(c, w.manager);
    const r = JSON.parse(JSON.stringify(await scalar(c, "select office_reported_again($1)", [w.key]))) as { items: { ref: string; earlier_ref: string }[] };
    expect(r.items.map((i) => i.ref)).toEqual([fresh.ref]);
    expect(r.items[0].earlier_ref).toBe(old.ref);
    await actAs(c, w.outsider);
    expect((await attempt(c, "select office_reported_again($1)", [w.key])).ok).toBe(false);
  })));
});

describe("nudge ladder (0104)", () => {
  it("only lists cases past their target; nothing is written", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    const late = await createIssue(c, w.area, w.citizen), fine = await createIssue(c, w.area, w.citizen);
    await c.query("update issue_sla set ack_due_at = now() - interval '5 days', ack_target_hours = 24 where issue_id = $1", [late.id]);
    await actAs(c, w.manager);
    const r = JSON.parse(JSON.stringify(await scalar(c, "select office_nudge_ladder($1)", [w.key]))) as { items: { ref: string; rung: number }[] };
    expect(r.items.map((i) => i.ref)).toContain(late.ref);
    expect(r.items.map((i) => i.ref)).not.toContain(fine.ref);
    expect(r.items.find((i) => i.ref === late.ref)?.rung).toBe(3);
  })));
});

describe("batch audit (0104)", () => {
  it("is for office staff, for the two batch actions, with matching counts", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    await actAs(c, w.citizen);
    expect((await attempt(c, "select office_batch_audit('acknowledge', array['A-1'], 1, 0)")).ok, "citizen").toBe(false);
    await actAs(c, w.manager);
    expect((await attempt(c, "select office_batch_audit('acknowledge', array['A-1','A-2'], 1, 1)")).ok).toBe(true);
    expect((await attempt(c, "select office_batch_audit('resolve', array['A-1'], 1, 0)")).ok, "not a batch action").toBe(false);
    expect((await attempt(c, "select office_batch_audit('acknowledge', array['A-1'], 5, 0)")).ok, "counts must match").toBe(false);
    await actAsOwner(c);
    expect(await scalar(c, "select count(*)::int from audit_logs where action = 'office.batch'")).toBeGreaterThanOrEqual(1);
  })));
});

describe("step checklist (0105)", () => {
  it("office staff add, tick and remove; others cannot read or write; every change is audited", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    const x = await createIssue(c, w.area, w.citizen);
    await actAs(c, w.citizen);
    expect((await attempt(c, "select issue_step_add($1,'Ask the road office',null,null)", [x.id])).ok, "citizen").toBe(false);
    await actAs(c, w.outsider);
    expect((await attempt(c, "select issue_step_add($1,'Ask the road office',null,null)", [x.id])).ok, "other office").toBe(false);
    await actAs(c, w.manager);
    const added = await attempt(c, "select issue_step_add($1,'Ask the road office',null,'Road office') as r", [x.id]);
    expect(added.ok).toBe(true);
    const id = (added.ok ? (added.rows[0].r as { id: string }).id : "");
    expect((await attempt(c, "select issue_step_add($1,'ab',null,null)", [x.id])).ok, "title too short").toBe(false);
    expect((await attempt(c, "insert into issue_steps (issue_id, position, title) values ($1, 9, 'direct write')", [x.id])).ok, "no direct write").toBe(false);
    expect((await attempt(c, "select issue_step_set($1, true, null)", [id])).ok).toBe(true);
    expect((await attempt(c, "select issue_step_remove($1)", [id])).ok, "a ticked step cannot be removed").toBe(false);
    expect((await attempt(c, "select issue_step_set($1, false, null)", [id])).ok).toBe(true);
    expect((await attempt(c, "select issue_step_remove($1)", [id])).ok).toBe(true);
    await actAs(c, w.citizen);
    expect((await attempt(c, "select 1 from issue_steps")).ok && (await attempt(c, "select 1 from issue_steps")).rowCount === 0, "citizen sees none").toBe(true);
    await actAsOwner(c);
    expect(await scalar(c, "select count(*)::int from audit_logs where action like 'issue_step.%'")).toBe(4);
  })));
});
