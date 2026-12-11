import { describe, expect, it } from "vitest";
import { actAs, actAsOwner, addMember, attempt, createConstituency, createIssue, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

/** BM-3: usage per office per month (0143, 0144). Needs the local database (Docker); not run where there is none. */
type Usage = { reports: number; ai: { runs: number; cost_usd: number; unpriced: number }; sms: { segments: number; cost_usd: number } };
type Statement = { plan: { price_bdt: number } | null; usage: Usage };

describe("office usage (0143 and 0144)", () => {
  it("counts an office's own reports, AI runs and messages, and leaves out sample data and other offices", () => withClient((c) => tx(c, async () => {
    const mine = await createConstituency(c), other = await createConstituency(c);
    const key = await scalar<string>(c, "select key from constituencies where id = $1", [mine]);
    const manager = await createUser(c, "staff"), citizen = await createUser(c);
    await addMember(c, manager, mine, "office_manager");
    const a = await createIssue(c, mine, citizen), elsewhere = await createIssue(c, other, citizen);
    const sample = await createIssue(c, mine, citizen);
    await c.query("update issues set is_demo = true where id = $1", [sample.id]);
    for (const [issue, cost] of [[a.id, "0.02"], [a.id, null], [elsewhere.id, "5"], [sample.id, "5"]]) {
      await c.query("insert into ai_runs (agent, status, issue_id, cost_usd) values ('intake', 'ok', $1, $2)", [issue, cost]);
    }
    await c.query("insert into channel_messages (channel, direction, status, segments, cost_usd, issue_ref) values ('sms', 'out', 'sent', 2, 0.01, $1), ('sms', 'out', 'failed', 5, 0.01, $1), ('sms', 'in', 'received', 1, null, $1)", [a.ref]);
    await actAs(c, manager);
    const s = await scalar<Statement>(c, "select office_statement($1, current_date)", [key]);
    expect(s.plan).toBeNull();
    expect(s.usage.reports).toBe(1);
    expect(s.usage.ai).toMatchObject({ runs: 2, unpriced: 1 });
    expect(Number(s.usage.ai.cost_usd)).toBe(0.02);
    expect(s.usage.sms.segments).toBe(2);
  })));

  it("only the office and administrators can read it, and the counting function cannot be called directly", () => withClient((c) => tx(c, async () => {
    const mine = await createConstituency(c);
    const key = await scalar<string>(c, "select key from constituencies where id = $1", [mine]);
    const outsider = await createUser(c, "staff"), citizen = await createUser(c), admin = await createUser(c, "admin");
    for (const who of [outsider, citizen]) {
      await actAs(c, who);
      expect((await attempt(c, "select office_statement($1, current_date)", [key])).ok).toBe(false);
      expect((await attempt(c, "select admin_office_usage(current_date)")).ok).toBe(false);
      expect((await attempt(c, "select office_usage($1, current_date)", [mine])).ok).toBe(false);
    }
    await actAs(c, admin, "aal2");
    expect((await attempt(c, "select admin_office_usage(current_date)")).ok).toBe(true);
    expect((await attempt(c, "select admin_office_usage(date '2020-01-01')")).ok).toBe(false);
    await actAsOwner(c);
  })));
});
