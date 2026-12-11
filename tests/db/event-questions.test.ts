import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, attempt, createConstituency, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

/** P5-9: questions for a meeting (0162). Needs the local database. */
async function meeting(c: Client, area: string, days: number, status = "published") {
  return scalar<string>(c, `insert into area_events (constituency_id, kind, title, starts_at, status, published_at)
    values ($1, 'meeting', 'Open meeting at the school', now() + make_interval(days => $2), $3, case when $3 = 'published' then now() end) returning ref`, [area, days, status]);
}
const ASK = "select ask_question_about($1, 'public', 'When will the road be repaired?', 'The road by the school has been broken for months.', 'event', $2) r";

describe("questions for a meeting (0162)", () => {
  it("takes a question for a coming meeting of the area and lists it there once it is public", () => withClient((c) => tx(c, async () => {
    const area = await createConstituency(c);
    const key = await scalar<string>(c, "select key from constituencies where id = $1", [area]);
    const ref = await meeting(c, area, 3);
    const asker = await createUser(c);
    await c.query("update auth.users set email_confirmed_at = now() where id = $1", [asker]);
    await actAs(c, asker);
    const r = await scalar<{ ref: string; about_kind: string }>(c, ASK, [key, ref]);
    expect(r.about_kind).toBe("event");
    await actAsOwner(c);
    await c.query("update questions set status = 'open' where ref = $1", [r.ref]);
    expect(await scalar<number>(c, "select count(*)::int from public_question_about where about_kind = 'event' and about_ref = $1", [ref])).toBe(1);
  })));

  it("refuses a meeting that is long past, far ahead, unpublished or in another area", () => withClient((c) => tx(c, async () => {
    const area = await createConstituency(c), elsewhere = await createConstituency(c);
    const key = await scalar<string>(c, "select key from constituencies where id = $1", [area]);
    const refs = [await meeting(c, area, -5), await meeting(c, area, 60), await meeting(c, area, 3, "draft"), await meeting(c, elsewhere, 3)];
    const asker = await createUser(c);
    await c.query("update auth.users set email_confirmed_at = now() where id = $1", [asker]);
    await actAs(c, asker);
    for (const ref of refs) expect(await attempt(c, ASK, [key, ref]), ref).toMatchObject({ ok: false, code: "JK002" });
    await actAsOwner(c);
  })));
});
