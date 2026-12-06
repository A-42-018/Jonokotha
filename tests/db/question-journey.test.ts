import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, attempt, createConstituency, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

/** WP 3: answer check (0130), "I also ask this" (0131), "ask about this" (0132). Needs the local database (Docker); not run where there is none. */
/** Rows a statement returns for the current role; 0 when the role may not read it at all. */
async function seen(c: Client, sql: string) { const r = await attempt(c, sql); return r.ok ? r.rowCount : 0; }

async function seed(c: Client) {
  const area = await createConstituency(c);
  const key = await scalar<string>(c, "select key from constituencies where id = $1", [area]);
  const asker = await createUser(c), other = await createUser(c), third = await createUser(c);
  for (const u of [asker, other, third]) await c.query("update auth.users set email_confirmed_at = now() where id = $1", [u]); // verified accounts
  const q = async (vis: "public" | "private", status = "open") => (await c.query("insert into questions (asker_id, constituency_id, visibility, title, body, status) values ($1,$2,$3,'A title here','A body of the question',$4) returning id, ref", [asker, area, vis, status])).rows[0] as { id: string; ref: string };
  return { area, key, asker, other, third, q };
}

describe("answer check (0130)", () => {
  it("only the asker, only after the office wrote back; the answer can be changed; others cannot read it", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    const pub = await w.q("private");
    await actAs(c, w.asker);
    expect((await attempt(c, "select set_question_answer_check($1,'yes')", [pub.ref])).ok, "no reply yet").toBe(false);
    await actAsOwner(c);
    await c.query("insert into question_messages (question_id, author_kind, body) values ($1,'office','We have fixed the road')", [pub.id]);
    await actAs(c, w.other);
    expect((await attempt(c, "select set_question_answer_check($1,'yes')", [pub.ref])).ok, "not the asker").toBe(false);
    await actAs(c, w.asker);
    expect((await attempt(c, "select set_question_answer_check($1,'no')", [pub.ref])).ok).toBe(true);
    expect((await attempt(c, "select set_question_answer_check($1,'yes')", [pub.ref])).ok, "change").toBe(true);
    expect((await attempt(c, "select set_question_answer_check($1,'maybe')", [pub.ref])).ok, "bad value").toBe(false);
    expect(await scalar(c, "select my_question_answer_check($1)", [pub.ref])).toBe("yes");
    await actAs(c, w.other);
    expect(await seen(c, "select 1 from question_answer_checks"), "others cannot read").toBe(0);
    expect((await attempt(c, "insert into question_answer_checks (question_id, constituency_id, answer) values ($1,$2,'yes')", [pub.id, w.area])).ok, "no direct write").toBe(false);
  })));

  it("the public total is hidden under 10 answers and shows the counts at 10", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    for (let i = 0; i < 10; i++) {
      const x = await w.q("private");
      await c.query("insert into question_answer_checks (question_id, constituency_id, answer) values ($1,$2,$3)", [x.id, w.area, i < 9 ? "yes" : "no"]);
      await actAs(c, null);
      const r = (await c.query("select shown, replies, yes_count from public_answer_check_summary where constituency_key = $1", [w.key])).rows[0];
      if (i < 9) expect(r).toEqual({ shown: false, replies: null, yes_count: null }); else expect(r).toEqual({ shown: true, replies: 10, yes_count: 9 });
      await actAsOwner(c);
    }
  })));
});

describe("I also ask this (0131)", () => {
  it("joins once, not your own, not private; the count is hidden under 5 and nobody sees who joined", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    const pub = await w.q("public"), priv = await w.q("private");
    await actAs(c, w.asker);
    expect((await attempt(c, "select set_question_support($1,true)", [pub.ref])).ok, "own question").toBe(false);
    await actAs(c, w.other);
    expect((await attempt(c, "select set_question_support($1,true)", [priv.ref])).ok, "private question").toBe(false);
    expect((await attempt(c, "select set_question_support($1,true)", [pub.ref])).ok).toBe(true);
    expect((await attempt(c, "select set_question_support($1,true)", [pub.ref])).ok, "twice is the same").toBe(true);
    expect(await scalar(c, "select count(*)::int from question_supports")).toBe(1);
    await actAs(c, null);
    expect((await c.query("select support_count, has_supporters from public_question_supports where question_ref = $1", [pub.ref])).rows[0]).toEqual({ support_count: null, has_supporters: true });
    expect((await attempt(c, "select 1 from question_supports")).ok, "anon cannot read").toBe(false);
    await actAs(c, w.third);
    expect(await seen(c, "select 1 from question_supports"), "others cannot see who joined").toBe(0);
    await actAs(c, w.other);
    expect((await attempt(c, "select set_question_support($1,false)", [pub.ref])).ok).toBe(true);
    expect(await scalar(c, "select count(*)::int from question_supports")).toBe(0);
  })));
});

describe("ask about this (0132)", () => {
  it("accepts a public project of the same area, refuses anything else, and lists only public questions", () => withClient((c) => tx(c, async () => {
    const w = await seed(c);
    const proj = (await c.query("insert into projects (constituency_id, title, status) values ($1,'A project title','planned') returning ref", [w.area])).rows[0].ref as string;
    const otherArea = await createConstituency(c);
    const otherKey = await scalar<string>(c, "select key from constituencies where id = $1", [otherArea]);
    await actAs(c, w.asker);
    const ok = await attempt(c, "select ask_question_about($1,'public','About the project','Please tell us when it ends','project',$2) as r", [w.key, proj]);
    expect(ok.ok).toBe(true);
    expect((await attempt(c, "select ask_question_about($1,'public','About the project','Please tell us when it ends','project',$2)", [otherKey, proj])).ok, "other area").toBe(false);
    expect((await attempt(c, "select ask_question_about($1,'private','About a thing','Please tell us when it ends','issue','X-1')", [w.key])).ok, "bad kind").toBe(false);
    expect((await attempt(c, "select ask_question_about($1,'private','About the project','Please tell us when it ends','project','NO-SUCH-1')", [w.key])).ok, "unknown item").toBe(false);
    await actAsOwner(c);
    await c.query("update questions set status = 'open' where about_ref = $1", [proj]);
    await actAs(c, null);
    expect((await c.query("select question_ref from public_question_about where about_kind = 'project' and about_ref = $1", [proj])).rowCount).toBe(1);
  })));
});
