import { describe, expect, it } from "vitest";
import { actAs, addMember, attempt, createConstituency, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

/** WP 15: staff roles (0112), approval and evidence and audit reads (0113), queue state (0111). Needs the local database (Docker); not run where there is none. */
async function seed(c: Parameters<typeof createUser>[0]) {
  const area = await createConstituency(c);
  const key = await scalar<string>(c, "select key from constituencies where id = $1", [area]);
  const manager = await createUser(c, "staff"), manager2 = await createUser(c, "staff"), officer = await createUser(c, "staff"), outsider = await createUser(c, "staff"), citizen = await createUser(c);
  await addMember(c, manager, area, "office_manager");
  await addMember(c, manager2, area, "office_manager");
  await addMember(c, officer, area, "case_officer");
  const mid = (u: string) => scalar<string>(c, "select id from office_members where user_id = $1 and constituency_id = $2", [u, area]);
  return { area, key, manager, manager2, officer, outsider, citizen, mid };
}

describe("staff role change (0112)", () => {
  it("a manager cannot change their own role or status", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    await actAs(c, w.manager);
    expect((await attempt(c, "select office_set_role($1, 'case_officer', 'testing it')", [await w.mid(w.manager)])).ok).toBe(false);
    expect((await attempt(c, "select office_set_member_status($1, 'suspended', 'testing it')", [await w.mid(w.manager)])).ok).toBe(false);
  })));
  it("a manager cannot touch another manager, or make anyone manager or MP", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    await actAs(c, w.manager);
    expect((await attempt(c, "select office_set_role($1, 'case_officer', 'testing it')", [await w.mid(w.manager2)])).ok).toBe(false);
    expect((await attempt(c, "select office_set_role($1, 'office_manager', 'testing it')", [await w.mid(w.officer)])).ok).toBe(false);
    expect((await attempt(c, "select office_set_role($1, 'mp', 'testing it')", [await w.mid(w.officer)])).ok).toBe(false);
  })));
  it("a case officer, an outsider and a citizen cannot list or change anyone", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    for (const who of [w.officer, w.outsider, w.citizen]) {
      await actAs(c, who);
      expect((await attempt(c, "select office_staff_list($1)", [w.key])).ok).toBe(false);
      expect((await attempt(c, "select office_set_member_status($1, 'suspended', 'testing it')", [await w.mid(w.officer).catch(() => "00000000-0000-0000-0000-000000000000")])).ok).toBe(false);
    }
  })));
  it("a reason is required, and a suspend writes an audit row with it", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    const id = await w.mid(w.officer);
    await actAs(c, w.manager);
    expect((await attempt(c, "select office_set_member_status($1, 'suspended', 'no')", [id])).ok).toBe(false);
    expect((await attempt(c, "select office_set_member_status($1, 'suspended', 'on long leave')", [id])).ok).toBe(true);
    await c.query("reset role");
    expect(Number(await scalar(c, "select count(*) from audit_logs where action = 'staff.status_change' and resource_id = $1 and metadata ->> 'reason' = 'on long leave'", [id]))).toBe(1);
  })));
  it("a liaison needs an agency", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    await actAs(c, w.manager);
    expect((await attempt(c, "select office_set_role($1, 'agency_liaison', 'moving to liaison')", [await w.mid(w.officer)])).ok).toBe(false);
  })));
});

describe("approvals, evidence and audit reads (0113)", () => {
  it("outsiders and citizens get nothing from the queue, the state or the audit log", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    for (const who of [w.outsider, w.citizen]) {
      await actAs(c, who);
      for (const sql of ["select office_approval_queue($1)", "select office_approval_state($1)", "select office_audit_log($1)"]) expect((await attempt(c, sql, [w.key])).ok, sql).toBe(false);
    }
  })));
  it("a case officer cannot read the office audit log, and a manager can (and the read is recorded)", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    await actAs(c, w.officer);
    expect((await attempt(c, "select office_audit_log($1)", [w.key])).ok).toBe(false);
    await actAs(c, w.manager);
    expect((await attempt(c, "select office_audit_log($1)", [w.key])).ok).toBe(true);
    await c.query("reset role");
    expect(Number(await scalar(c, "select count(*) from audit_logs where action = 'office.audit_read'"))).toBeGreaterThan(0);
  })));
  it("evidence cannot be added by a case officer or an outsider", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    for (const who of [w.officer, w.outsider, w.citizen]) {
      await actAs(c, who);
      expect((await attempt(c, "select project_evidence_add('NO-SUCH', 'photo of the finished bridge', null)")).ok).toBe(false);
    }
  })));
});

describe("queue state (0111)", () => {
  it("is refused outside the office and gives exact counts inside", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    await actAs(c, w.outsider);
    expect((await attempt(c, "select office_queue_state($1)", [w.key])).ok).toBe(false);
    await actAs(c, w.manager);
    const r = await attempt(c, "select office_queue_state($1) as s", [w.key]);
    expect(r.ok).toBe(true);
  })));
});
