import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, attempt, createConstituency, createIssue, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

const PARTS = JSON.stringify([{ id: "danger", points: 0, max: 60 }, { id: "category", points: 12, max: 15 }]);
const SQL = "select record_triage_shadow($1, 'triage-rules@v1', 47, 80, $2, $3, $4::jsonb)";
const rec = (id: string, level: string | null = "high", withheld = false): unknown[] => [id, level, withheld, PARTS];

/** Puts cases straight into a closing status: past the status guard of 0008, as the other database tests do. */
async function setStatus(c: Client, status: "resolved" | "closed", ids: string[]) {
  await c.query("select set_config('app.in_transition','on',true)");
  await c.query("update issues set status=$1::issue_status where id = any($2)", [status, ids]);
  await c.query("select set_config('app.in_transition','',true)");
}

describe("shadow mode (migrations 0102 and 0103)", () => {
  it("only an administrator can record, and only for a closed case", () => withClient((c) => tx(c, async () => {
    const A = await createConstituency(c), owner = await createUser(c), admin = await createUser(c, "admin"), staff = await createUser(c, "staff");
    const open = await createIssue(c, A, owner), closed = await createIssue(c, A, owner);
    await setStatus(c, "resolved", [closed.id]);
    await actAs(c, staff);
    expect(await attempt(c, SQL, rec(closed.id))).toMatchObject({ ok: false, code: "42501" });
    await actAs(c, admin);
    expect(await attempt(c, SQL, rec(open.id))).toMatchObject({ ok: false, code: "JK003" });
    expect(await attempt(c, SQL, rec(closed.id))).toMatchObject({ ok: true });
    expect(await attempt(c, SQL, rec(closed.id, null, false))).toMatchObject({ ok: false, code: "JK002" }); // level and withheld must agree
  })));

  it("never changes the case: the issue row, its events and its audit trail stay as they were", () => withClient((c) => tx(c, async () => {
    const A = await createConstituency(c), owner = await createUser(c), admin = await createUser(c, "admin");
    const i = await createIssue(c, A, owner);
    await setStatus(c, "closed", [i.id]);
    const snap = async () => JSON.stringify([
      (await c.query("select to_jsonb(i) - 'updated_at' as r from issues i where id=$1", [i.id])).rows[0],
      await scalar(c, "select count(*)::int from issue_events where issue_id=$1", [i.id]),
      await scalar(c, "select count(*)::int from audit_logs where resource_type='issue' and resource_id=$1 and action <> 'triage_shadow.record'", [i.id]),
      await scalar(c, "select count(*)::int from notifications"),
    ]);
    const before = await snap();
    await actAs(c, admin);
    expect(await attempt(c, SQL, rec(i.id))).toMatchObject({ ok: true });
    await actAsOwner(c);
    expect(await snap()).toBe(before);
    expect(await scalar<number>(c, "select count(*)::int from audit_logs where action='triage_shadow.record' and resource_id=$1", [i.id])).toBe(1);
  })));

  it("takes the office's decision from the audit log, not from the caller", () => withClient((c) => tx(c, async () => {
    const A = await createConstituency(c), owner = await createUser(c), admin = await createUser(c, "admin");
    const decided = await createIssue(c, A, owner), untouched = await createIssue(c, A, owner);
    await setStatus(c, "resolved", [decided.id, untouched.id]);
    await actAs(c, admin);
    await c.query("update issues set priority='urgent' where id=$1", [decided.id]); // a person sets it by hand: audited with actor_kind user
    await c.query(SQL, rec(decided.id, "high"));
    await c.query(SQL, rec(untouched.id, "high"));
    await actAsOwner(c);
    expect(await scalar<string>(c, "select office_priority from triage_shadow where issue_id=$1", [decided.id])).toBe("urgent");
    expect(await scalar<string | null>(c, "select office_priority from triage_shadow where issue_id=$1", [untouched.id])).toBeNull();
  })));

  it("the table is closed to every API role except an administrator's read, and has no direct write path", () => withClient((c) => tx(c, async () => {
    const A = await createConstituency(c), owner = await createUser(c), admin = await createUser(c, "admin"), staff = await createUser(c, "staff");
    const i = await createIssue(c, A, owner);
    await setStatus(c, "resolved", [i.id]);
    await actAs(c, admin);
    await c.query(SQL, rec(i.id));
    for (const sql of ["insert into triage_shadow (issue_id, rule_version, score, sure, level, withheld, issue_status) values (gen_random_uuid(), 'x', 1, 1, 'low', false, 'closed')", "update triage_shadow set score = 1", "delete from triage_shadow"]) {
      expect((await attempt(c, sql)).ok, sql).toBe(false);
    }
    expect(await scalar<number>(c, "select count(*)::int from triage_shadow")).toBe(1);
    await actAs(c, staff);
    expect(await scalar<number>(c, "select count(*)::int from triage_shadow")).toBe(0); // RLS: not an administrator
    await actAs(c, null);
    expect((await attempt(c, "select count(*) from triage_shadow")).ok).toBe(false);
  })));

  it("the summary hides percentages under ten compared cases and is admin only", () => withClient((c) => tx(c, async () => {
    const A = await createConstituency(c), owner = await createUser(c), admin = await createUser(c, "admin"), staff = await createUser(c, "staff");
    const i = await createIssue(c, A, owner);
    await setStatus(c, "resolved", [i.id]);
    await actAs(c, admin);
    await c.query("update issues set priority='high' where id=$1", [i.id]);
    await c.query(SQL, rec(i.id, "high"));
    const s = await scalar<Record<string, unknown>>(c, "select triage_shadow_summary()");
    expect(s).toMatchObject({ back_test: true, compared: 1, exact: 1, exact_pct: null, within_one_pct: null, min_compared: 10 });
    await actAs(c, staff);
    expect(await attempt(c, "select triage_shadow_summary()")).toMatchObject({ ok: false, code: "42501" });
    expect(await attempt(c, "select * from triage_shadow_differences(5)")).toMatchObject({ ok: false, code: "42501" });
    expect(await attempt(c, "select * from triage_shadow_pending(5)")).toMatchObject({ ok: false, code: "42501" });
  })));
});
