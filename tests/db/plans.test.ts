import { describe, expect, it } from "vitest";
import { actAs, actAsOwner, addMember, attempt, createConstituency, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

/** BM-2: plans and entitlements (0140 to 0142). Needs the local database (Docker); not run where there is none. */
async function seed(c: Parameters<typeof createUser>[0]) {
  const area = await createConstituency(c);
  const key = await scalar<string>(c, "select key from constituencies where id = $1", [area]);
  const admin = await createUser(c, "admin"), manager = await createUser(c, "staff"), outsider = await createUser(c, "staff"), citizen = await createUser(c);
  await addMember(c, manager, area, "office_manager");
  return { area, key, admin, manager, outsider, citizen };
}
const has = (c: Parameters<typeof createUser>[0], area: string, feature: string) => scalar<boolean>(c, "select office_has_feature($1, $2)", [area, feature]);
const SET = "select set_office_subscription($1, $2, $3, current_date - 1, null, 0, $4, null)";

describe("office plans (0140 to 0142)", () => {
  it("limits nothing until a plan is assigned, then follows the plan and its status", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    expect(await has(c, w.area, "surveys")).toBe(true);
    await actAs(c, w.admin, "aal2");
    expect((await attempt(c, SET, [w.key, "union", "active", []])).ok).toBe(true);
    await actAsOwner(c);
    expect(await has(c, w.area, "surveys"), "union has no paid module").toBe(false);
    expect(await has(c, w.area, "area_events"), "a feature in no plan stays free").toBe(true);
    await actAs(c, w.admin, "aal2");
    await attempt(c, SET, [w.key, "municipal", "trial", ["helper"]]);
    await actAsOwner(c);
    expect(await has(c, w.area, "surveys")).toBe(true);
    expect(await has(c, w.area, "participatory_budgeting")).toBe(false);
    expect(await has(c, w.area, "helper"), "add-on").toBe(true);
    await actAs(c, w.admin, "aal2");
    await attempt(c, SET, [w.key, "municipal", "paused", ["helper"]]);
    await actAsOwner(c);
    expect(await has(c, w.area, "surveys")).toBe(false);
    expect(await has(c, w.area, "helper")).toBe(false);
  })));

  it("refuses starting a paid item outside the plan, but never touches sample data", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    await actAs(c, w.admin, "aal2");
    await attempt(c, SET, [w.key, "union", "active", []]);
    await actAsOwner(c);
    const refused = await attempt(c, "insert into surveys (constituency_id, title) values ($1, 'A test survey')", [w.area]);
    expect(refused).toEqual({ ok: false, code: "JK003" });
    expect((await attempt(c, "insert into surveys (constituency_id, title, is_demo) values ($1, 'A sample survey', true)", [w.area])).ok).toBe(true);
    await actAs(c, w.admin, "aal2");
    await attempt(c, "select remove_office_subscription($1)", [w.key]);
    await actAsOwner(c);
    expect((await attempt(c, "insert into surveys (constituency_id, title) values ($1, 'A test survey')", [w.area])).ok).toBe(true);
  })));

  it("only an administrator assigns plans; an office reads only its own; changes are audited", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    for (const who of [w.manager, w.citizen]) {
      await actAs(c, who);
      expect((await attempt(c, SET, [w.key, "city", "active", []])).ok).toBe(false);
      expect((await attempt(c, "select list_office_subscriptions()")).ok).toBe(false);
      expect((await attempt(c, "select * from office_subscriptions")).ok, "no direct read").toBe(false);
    }
    await actAs(c, w.admin, "aal2");
    expect((await attempt(c, SET, [w.key, "municipal", "active", []])).ok).toBe(true);
    await actAs(c, w.manager);
    const mine = await scalar<{ assigned: boolean; plan: string; features: string[]; note?: string }>(c, "select my_office_plan($1)", [w.key]);
    expect(mine).toMatchObject({ assigned: true, plan: "municipal", features: ["commitments", "consultations", "priority_ranking", "surveys"] });
    expect(mine).not.toHaveProperty("note");
    await actAs(c, w.outsider);
    expect((await attempt(c, "select my_office_plan($1)", [w.key])).ok).toBe(false);
    await actAsOwner(c);
    expect(await scalar<number>(c, "select count(*)::int from audit_logs where action = 'subscription.set' and resource_id = $1", [w.key])).toBe(1);
  })));

  it("anyone can read the price list, nobody but the owner can change it", () => withClient((c) => tx(c, async () => {
    await actAs(c, null);
    expect((await attempt(c, "select key from plans")).ok).toBe(true);
    expect((await attempt(c, "update plans set price_bdt = 0")).ok).toBe(false);
  })));
});
