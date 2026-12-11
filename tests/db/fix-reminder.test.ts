import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, attempt, createConstituency, createIssue, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

/** P5-11: "Is it still fixed?" (0160). Needs the local database. */
async function solved(c: Client, area: string, daysAgo: number) {
  const reporter = await createUser(c);
  const issue = await createIssue(c, area, reporter);
  await c.query("select set_config('app.in_transition', 'on', true)"); // the test sets the end state directly
  await c.query("update issues set status = 'resolved', is_demo = false where id = $1", [issue.id]);
  await c.query("update issues set resolved_at = now() - make_interval(days => $2) where id = $1", [issue.id, daysAgo]);
  return { reporter, id: issue.id };
}
const asked = (c: Client, user: string) => scalar<number>(c, "select count(*)::int from notifications where user_id = $1 and dedupe_key like 'still:%'", [user]);

describe("fix reminder (0160)", () => {
  it("asks once, three weeks after a report is solved, and not too early or long after", () => withClient((c) => tx(c, async () => {
    const area = await createConstituency(c);
    const due = await solved(c, area, 25), early = await solved(c, area, 5), old = await solved(c, area, 90);
    await c.query("select send_fix_reminders()");
    await c.query("select send_fix_reminders()");
    expect(await asked(c, due.reporter)).toBe(1);
    expect(await asked(c, early.reporter)).toBe(0);
    expect(await asked(c, old.reporter)).toBe(0);
  })));

  it("leaves alone someone who already rated it badly, and sample reports", () => withClient((c) => tx(c, async () => {
    const area = await createConstituency(c);
    const unhappy = await solved(c, area, 25), happy = await solved(c, area, 25), sample = await solved(c, area, 25);
    await c.query("insert into issue_feedback (issue_id, user_id, rating) values ($1, $2, 1), ($3, $4, 5)", [unhappy.id, unhappy.reporter, happy.id, happy.reporter]);
    await c.query("update issues set is_demo = true where id = $1", [sample.id]);
    await c.query("select send_fix_reminders()");
    expect(await asked(c, unhappy.reporter)).toBe(0);
    expect(await asked(c, sample.reporter)).toBe(0);
    expect(await asked(c, happy.reporter)).toBe(1);
  })));

  it("can only be run by the server", () => withClient((c) => tx(c, async () => {
    await actAs(c, await createUser(c, "admin"), "aal2");
    expect((await attempt(c, "select send_fix_reminders()")).ok).toBe(false);
    await actAsOwner(c);
  })));
});
