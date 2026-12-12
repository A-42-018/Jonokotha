import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, addMember, attempt, createConstituency, createIssue, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

const HASH = "a".repeat(64);
const row = (issueId: string, level = "high", emergency = false) => ({ issue_id: issueId, content_hash: HASH, level, reason: "নমুনা কারণ", facts: {}, emergency });
const BEGIN = "select begin_ai_priority_run($1, $2)";
const FINISH = "select finish_ai_priority_run($1, 'test-model', 'v1', $2::jsonb)";
const DECIDE = "select decide_ai_priority($1, $2, $3)";

async function world(c: Client) {
  const A = await createConstituency(c), B = await createConstituency(c);
  const keyA = await scalar<string>(c, "select key from constituencies where id=$1", [A]);
  const keyB = await scalar<string>(c, "select key from constituencies where id=$1", [B]);
  const owner = await createUser(c);
  const manager = await createUser(c, "staff"), officer = await createUser(c, "staff"), mp = await createUser(c, "staff"), other = await createUser(c, "staff");
  await addMember(c, manager, A, "office_manager");
  await addMember(c, officer, A, "case_officer");
  await addMember(c, mp, A, "mp");
  await addMember(c, other, B, "office_manager");
  const mine = await createIssue(c, A, owner, officer), unassigned = await createIssue(c, A, owner), elsewhere = await createIssue(c, B, owner);
  return { A, B, keyA, keyB, owner, manager, officer, mp, other, mine, unassigned, elsewhere };
}
const begin = async (c: Client, key: string, n: number) => scalar<string>(c, BEGIN, [key, n]);

describe("AI priority sort (migration 0317)", () => {
  it("only an assigner of that office may start a sort", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    for (const who of [w.officer, w.mp, w.other, w.owner]) {
      await actAs(c, who);
      expect(await attempt(c, BEGIN, [w.keyA, 2])).toMatchObject({ ok: false, code: "42501" });
    }
    await actAs(c, null);
    expect((await attempt(c, BEGIN, [w.keyA, 2])).ok).toBe(false);
    await actAs(c, w.manager);
    expect(await attempt(c, BEGIN, [w.keyA, 41])).toMatchObject({ ok: false, code: "JK002" });
    expect(await attempt(c, BEGIN, [w.keyA, 2])).toMatchObject({ ok: true });
    expect(await attempt(c, BEGIN, [w.keyA, 2])).toMatchObject({ ok: false, code: "JK003" }); // one at a time
  })));

  it("stops at 200 cases a day for one area, failed runs included", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    await actAs(c, w.manager);
    for (let i = 0; i < 5; i++) await c.query("select finish_ai_priority_run($1, null, null, '[]'::jsonb)", [await begin(c, w.keyA, 40)]);
    expect(await attempt(c, BEGIN, [w.keyA, 1])).toMatchObject({ ok: false, code: "JK003" });
    await actAs(c, w.other);
    expect(await attempt(c, BEGIN, [w.keyB, 1])).toMatchObject({ ok: true }); // the cap is per area
  })));

  it("stores all results or none, only for cases of that area, and only by the person who started the run", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    await actAs(c, w.manager);
    const run = await begin(c, w.keyA, 2);
    expect(await attempt(c, FINISH, [run, JSON.stringify([row(w.mine.id), row(w.elsewhere.id)])])).toMatchObject({ ok: false, code: "JK002" });
    expect(await attempt(c, FINISH, [run, JSON.stringify([row(w.mine.id), row(w.unassigned.id, "nonsense")])])).toMatchObject({ ok: false, code: "23514" });
    expect(await attempt(c, FINISH, [run, JSON.stringify([row(w.mine.id, "low", true)])])).toMatchObject({ ok: false, code: "23514" }); // an emergency is never lowered
    expect(await scalar<number>(c, "select count(*)::int from ai_priorities")).toBe(0);
    await actAs(c, w.other);
    expect(await attempt(c, FINISH, [run, "[]"])).toMatchObject({ ok: false, code: "42501" });
    await actAs(c, w.manager);
    expect(await attempt(c, FINISH, [run, JSON.stringify([row(w.mine.id), row(w.unassigned.id, "urgent", true)])])).toMatchObject({ ok: true });
    expect(await attempt(c, FINISH, [run, "[]"])).toMatchObject({ ok: false, code: "JK003" });
  })));

  it("never changes the case, and the audit log carries no report text or reason", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const snap = async () => JSON.stringify([
      (await c.query("select to_jsonb(i) as r from issues i where id=$1", [w.mine.id])).rows[0],
      await scalar(c, "select count(*)::int from issue_events where issue_id=$1", [w.mine.id]),
      await scalar(c, "select count(*)::int from notifications"),
    ]);
    const before = await snap();
    await actAs(c, w.manager);
    await c.query(FINISH, [await begin(c, w.keyA, 1), JSON.stringify([row(w.mine.id, "urgent")])]);
    await c.query(DECIDE, [w.mine.ref, "changed", "low"]);
    await actAsOwner(c);
    expect(await snap()).toBe(before);
    const logs = (await c.query("select action, actor_id, after_data::text as a from audit_logs where action like 'ai_priority.%' order by created_at, id")).rows;
    expect(logs.map((l) => l.action).sort()).toEqual(["ai_priority.begin", "ai_priority.changed", "ai_priority.sort"]);
    expect(logs.every((l) => l.actor_id === w.manager)).toBe(true);
    expect(logs.some((l) => l.a.includes("নমুনা"))).toBe(false);
  })));

  it("staff of the area read it; a case officer only their own cases; nobody writes the tables directly", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    await actAs(c, w.manager);
    await c.query(FINISH, [await begin(c, w.keyA, 2), JSON.stringify([row(w.mine.id), row(w.unassigned.id)])]);
    const count = () => scalar<number>(c, "select count(*)::int from ai_priorities");
    expect(await count()).toBe(2);
    for (const sql of ["update ai_priorities set level = 'low'", "delete from ai_priorities", "update ai_priority_runs set requested = 1",
      `insert into ai_priorities (issue_id, content_hash, level, reason, model, prompt_version) values ('${w.mine.id}', '${HASH}', 'low', 'x', 'm', 'v1')`]) {
      expect((await attempt(c, sql)).ok, sql).toBe(false);
    }
    await actAs(c, w.officer);
    expect(await count()).toBe(1);
    expect(await scalar<number>(c, "select count(*)::int from ai_priority_runs")).toBe(1);
    await actAs(c, w.mp);
    expect(await count()).toBe(2);
    for (const who of [w.other, w.owner]) {
      await actAs(c, who);
      expect(await count()).toBe(0);
      expect(await scalar<number>(c, "select count(*)::int from ai_priority_runs")).toBe(0);
    }
    await actAs(c, null);
    expect((await attempt(c, "select count(*) from ai_priorities")).ok).toBe(false);
  })));

  it("accept, change and ignore are limited to people who may update the case, and are audited each time", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    await actAs(c, w.manager);
    expect(await attempt(c, DECIDE, [w.mine.ref, "accepted", null])).toMatchObject({ ok: false, code: "JK404" }); // nothing to decide yet
    await c.query(FINISH, [await begin(c, w.keyA, 2), JSON.stringify([row(w.mine.id), row(w.unassigned.id)])]);
    for (const who of [w.mp, w.other, w.owner]) {
      await actAs(c, who);
      expect(await attempt(c, DECIDE, [w.mine.ref, "accepted", null])).toMatchObject({ ok: false, code: "42501" });
    }
    await actAs(c, w.officer);
    expect(await attempt(c, DECIDE, [w.unassigned.ref, "accepted", null])).toMatchObject({ ok: false, code: "42501" });
    expect(await attempt(c, DECIDE, [w.mine.ref, "changed", null])).toMatchObject({ ok: false, code: "JK002" });
    expect(await attempt(c, DECIDE, [w.mine.ref, "accepted", null])).toMatchObject({ ok: true });
    expect(await attempt(c, DECIDE, [w.mine.ref, "ignored", null])).toMatchObject({ ok: true }); // people may change their mind
    await actAsOwner(c);
    expect(await scalar<string>(c, "select decided_by from ai_priorities where issue_id=$1", [w.mine.id])).toBe(w.officer);
    expect(await scalar<number>(c, "select count(*)::int from audit_logs where action in ('ai_priority.accepted','ai_priority.ignored') and resource_id=$1", [w.mine.id])).toBe(2);
  })));

  it("a new result for a case replaces the old decision, and the switch is added off", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    await actAs(c, w.manager);
    await c.query(FINISH, [await begin(c, w.keyA, 1), JSON.stringify([row(w.mine.id)])]);
    await c.query(DECIDE, [w.mine.ref, "accepted", null]);
    await c.query(FINISH, [await begin(c, w.keyA, 1), JSON.stringify([row(w.mine.id, "low")])]);
    await actAsOwner(c);
    expect((await c.query("select level, decision, decided_by from ai_priorities where issue_id=$1", [w.mine.id])).rows[0]).toEqual({ level: "low", decision: "pending", decided_by: null });
    expect(await scalar<boolean>(c, "select enabled from feature_flags where key='ai_priority_sort'")).toBe(false);
  })));
});
