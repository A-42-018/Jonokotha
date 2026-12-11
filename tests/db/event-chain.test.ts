import { describe, expect, it } from "vitest";
import { Client } from "pg";
import { verifyChain } from "../../scripts/lib/chain-verify.mjs";
import { actAs, actAsOwner, addMember, attempt, createConstituency, createIssue, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

// WP 10: migrations 0099 (hash chain), 0100 (daily fingerprint), 0101 (who opened). Needs Docker and a local Supabase: NOT run in the session that wrote this file.

const chainOf = async (c: Client, issue: string) =>
  (await c.query("select chain_seq, prev_hash, row_hash, event_type from issue_events where issue_id=$1 order by chain_seq nulls first", [issue])).rows as { chain_seq: number | null; prev_hash: string | null; row_hash: string | null; event_type: string }[];

describe("case events are hash-chained (migration 0099)", () => {
  it("every new event links to the one before it, starting from the case's start marker", () => withClient((c) => tx(c, async () => {
    const A = await createConstituency(c), owner = await createUser(c), admin = await createUser(c, "admin");
    const officer = await createUser(c, "staff");
    await addMember(c, officer, A, "case_officer");
    const i = await createIssue(c, A, owner, officer);                // "in_progress" needs a responsible person (0008)
    await c.query("select transition_issue($1, 'acknowledged')", [i.id]);
    await c.query("select transition_issue($1, 'in_progress')", [i.id]);
    const rows = await chainOf(c, i.id);
    expect(rows.map((r) => r.chain_seq)).toEqual([1, 2, 3]);
    expect(rows[0].prev_hash).toBe(`genesis:${i.id}`);
    expect(rows[1].prev_hash).toBe(rows[0].row_hash);
    expect(rows[2].prev_hash).toBe(rows[1].row_hash);
    await actAs(c, admin);
    expect(await scalar(c, "select verify_issue_chain($1)", [i.id])).toMatchObject({ ok: true, checked: 3, before_chain_start: 0 });
  })));

  it("rows written before the chain existed stay unchained and are reported as before chain start", () => withClient((c) => tx(c, async () => {
    const A = await createConstituency(c), owner = await createUser(c), admin = await createUser(c, "admin");
    await c.query("alter table issue_events disable trigger issue_events_zz_chain");
    const i = await createIssue(c, A, owner);                     // its 'submitted' event is written without the chain, like an old row
    await c.query("alter table issue_events enable trigger issue_events_zz_chain");
    await c.query("select transition_issue($1, 'acknowledged')", [i.id]);
    const rows = await chainOf(c, i.id);
    expect(rows.map((r) => r.chain_seq)).toEqual([null, 1]);
    await actAs(c, admin);
    expect(await scalar(c, "select verify_issue_chain($1)", [i.id])).toMatchObject({ ok: true, checked: 1, before_chain_start: 1 });
  })));

  it("a row changed behind the database's back (triggers off, as an owner could) is found", () => withClient((c) => tx(c, async () => {
    const A = await createConstituency(c), owner = await createUser(c), admin = await createUser(c, "admin");
    const officer = await createUser(c, "staff");
    await addMember(c, officer, A, "case_officer");
    const i = await createIssue(c, A, owner, officer);                // "in_progress" needs a responsible person (0008)
    await c.query("select transition_issue($1, 'acknowledged')", [i.id]);
    await c.query("select transition_issue($1, 'in_progress')", [i.id]);
    await c.query("alter table issue_events disable trigger issue_events_no_update");
    await c.query("update issue_events set to_status='resolved' where issue_id=$1 and chain_seq=2", [i.id]);
    await actAs(c, admin);
    expect(await scalar(c, "select verify_issue_chain($1)", [i.id])).toMatchObject({ ok: false, broken_at: 2 });
  })));

  it("nothing else about the history changed: updates and deletes of events are still refused", () => withClient((c) => tx(c, async () => {
    const A = await createConstituency(c), owner = await createUser(c);
    const i = await createIssue(c, A, owner);
    expect(await attempt(c, "update issue_events set row_hash='x' where issue_id=$1", [i.id])).toMatchObject({ ok: false, code: "23000" });
    expect(await attempt(c, "delete from issue_events where issue_id=$1", [i.id])).toMatchObject({ ok: false, code: "23000" });
    for (const role of ["anon", "authenticated", "service_role"]) {
      await c.query(`set local role ${role}`);
      expect((await attempt(c, "update issue_chain_heads set head_hash='x'")).ok, role).toBe(false);
      expect((await attempt(c, "delete from issue_chain_heads")).ok, role).toBe(false);
      await c.query("reset role");
    }
  })));

  it("the export is for administrators only, carries hashes and no text, and the offline checker accepts it", () => withClient((c) => tx(c, async () => {
    const A = await createConstituency(c), owner = await createUser(c), staff = await createUser(c, "staff"), admin = await createUser(c, "admin");
    await addMember(c, staff, A, "office_manager");
    const i = await createIssue(c, A, owner);
    await c.query("select transition_issue($1, 'acknowledged')", [i.id]);
    await c.query("select add_issue_note($1, 'secret internal words', false)", [i.id]).catch(() => undefined);
    await actAs(c, staff);
    expect(await attempt(c, "select * from export_issue_chain($1)", [i.id])).toMatchObject({ ok: false, code: "42501" });
    await actAs(c, admin);
    const r = await c.query("select * from export_issue_chain($1)", [i.id]);
    expect(r.rowCount).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(r.rows)).not.toContain("secret internal words");
    const exp = { events: r.rows, fingerprints: [] };
    expect(verifyChain(exp).problems).toEqual([]);
    expect(await scalar<number>(c, "select count(*)::int from audit_logs where action='audit.chain_export' and resource_id=$1", [i.id])).toBe(1);
    r.rows[0].to_status = "rejected";
    expect(verifyChain(exp).ok).toBe(false);
  })));
});

describe("concurrency on the hot write path (migration 0099)", () => {
  it("parallel writers on ONE case all succeed with distinct numbers and an unbroken chain", async () => {
    const setup = new Client({ connectionString: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres" });
    await setup.connect();
    let issueId = "";
    try {
      const A = await createConstituency(setup), owner = await createUser(setup);
      issueId = (await createIssue(setup, A, owner)).id;                 // committed (autocommit) so other connections see it
      const N = 12;
      await Promise.all(Array.from({ length: N }, (_, n) => withClient(async (w) => {
        await w.query("begin");
        await w.query("insert into issue_events (issue_id, event_type, to_status, metadata) values ($1, 'note', null, $2)", [issueId, JSON.stringify({ n })]);
        await w.query("select pg_sleep(0.03)");                           // hold the transaction open so the writers really overlap
        await w.query("commit");
      })));
      const rows = await chainOf(setup, issueId);
      expect(rows.map((r) => r.chain_seq)).toEqual(Array.from({ length: N + 1 }, (_, k) => k + 1));
      expect(await scalar<number>(setup, `select count(*)::int from (select e as ev, e.issue_id, e.prev_hash, e.row_hash, lag(e.row_hash) over (order by e.chain_seq) as p from issue_events e where e.issue_id=$1) x
        where x.row_hash is distinct from chain_row_hash(x.prev_hash, x.ev) or x.prev_hash is distinct from coalesce(x.p, 'genesis:' || x.issue_id::text)`, [issueId])).toBe(0);
    } finally {
      if (issueId) await setup.query("delete from issues where id=$1", [issueId]).catch(() => undefined);
      await setup.end();
    }
  }, 30_000);

  it("a writer on another case, and a brand-new report, never wait for an open writer; a second writer on the SAME case does", async () => {
    const url = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
    const s = new Client({ connectionString: url }), holder = new Client({ connectionString: url }), other = new Client({ connectionString: url }), same = new Client({ connectionString: url });
    await Promise.all([s.connect(), holder.connect(), other.connect(), same.connect()]);
    let a = "", b = "";
    try {
      const A = await createConstituency(s), owner = await createUser(s);
      a = (await createIssue(s, A, owner)).id; b = (await createIssue(s, A, owner)).id;
      await holder.query("begin");
      await holder.query("insert into issue_events (issue_id, event_type) values ($1, 'note')", [a]);   // holds case A's lock until commit
      await other.query("set lock_timeout = '400ms'");
      await other.query("insert into issue_events (issue_id, event_type) values ($1, 'note')", [b]);      // other case: immediate
      const c2 = await createIssue(other, A, owner); await other.query("delete from issues where id=$1", [c2.id]);   // a new report: immediate
      await same.query("set lock_timeout = '400ms'");
      await expect(same.query("insert into issue_events (issue_id, event_type) values ($1, 'note')", [a])).rejects.toMatchObject({ code: "55P03" });
      await holder.query("commit");
      await same.query("insert into issue_events (issue_id, event_type) values ($1, 'note')", [a]);       // after the commit it goes through
      expect((await chainOf(s, a)).map((r) => r.chain_seq)).toEqual([1, 2, 3]);
    } finally {
      await holder.query("rollback").catch(() => undefined);
      for (const id of [a, b]) if (id) await s.query("delete from issues where id=$1", [id]).catch(() => undefined);
      await Promise.all([s.end(), holder.end(), other.end(), same.end()]);
    }
  }, 30_000);
});

describe("daily fingerprint (migration 0100)", () => {
  it("is public to read, written only by the service role, append-only, and refuses an unfinished day", () => withClient((c) => tx(c, async () => {
    await c.query("set local role service_role");
    expect(await attempt(c, "select record_chain_fingerprint(current_date + 1)")).toMatchObject({ ok: false, code: "JK003" });
    const ok = await attempt(c, "select (record_chain_fingerprint(date '2020-01-01')).fingerprint as f") as unknown as { ok: true; rows: { f: string }[] };
    expect(ok).toMatchObject({ ok: true });
    const first = ok.rows[0].f;
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(await scalar(c, "select (record_chain_fingerprint(date '2020-01-01')).fingerprint")).toBe(first);   // the same day twice: the same row
    await c.query("reset role");
    expect(await attempt(c, "update chain_fingerprints set case_count = 1")).toMatchObject({ ok: false, code: "23000" });
    expect(await attempt(c, "delete from chain_fingerprints")).toMatchObject({ ok: false, code: "23000" });
    for (const role of ["anon", "authenticated"]) {
      await c.query(`set local role ${role}`);
      expect((await attempt(c, "select record_chain_fingerprint(date '2020-01-02')")).ok, role).toBe(false);
      expect((await attempt(c, "insert into chain_fingerprints (day, cutoff_at, case_count, event_count, heads_digest, prev_fingerprint, fingerprint) values (current_date - 3, now(), 0, 0, 'x', 'x', 'x')")).ok, role).toBe(false);
      expect(await scalar<number>(c, "select count(*)::int from chain_fingerprints where day = date '2020-01-01'"), role).toBe(1);   // readable by everyone
      await c.query("reset role");
    }
  })));

  it("a later day folds in the one before it", () => withClient((c) => tx(c, async () => {
    const a = await scalar<string>(c, "select (record_chain_fingerprint(date '2020-02-01')).fingerprint");
    expect(await scalar<string>(c, "select (record_chain_fingerprint(date '2020-02-02')).prev_fingerprint")).toBe(a);
  })));
});

describe("who opened my report (migration 0101)", () => {
  it("the citizen sees roles, counts and days only; nobody else sees it; the reporter's own opens and quick repeats do not count", () => withClient((c) => tx(c, async () => {
    const A = await createConstituency(c), owner = await createUser(c), other = await createUser(c), officer = await createUser(c, "staff"), mgr = await createUser(c, "staff");
    await addMember(c, officer, A, "case_officer"); await addMember(c, mgr, A, "office_manager");
    const i = await createIssue(c, A, owner, officer);   // a case officer sees only the cases assigned to them
    await actAs(c, officer); await c.query("select record_case_open($1)", [i.ref]); await c.query("select record_case_open($1)", [i.ref]);   // repeat within ten minutes: once
    await actAs(c, mgr); await c.query("select record_case_open($1)", [i.ref]);
    await actAs(c, owner); await c.query("select record_case_open($1)", [i.ref]);                                                        // not counted
    const mine = await scalar<{ since: string; roles: { role: string; opens: number }[] }>(c, "select issue_openers($1)", [i.ref]);
    expect(mine.roles.map((r) => `${r.role}:${r.opens}`).sort()).toEqual(["case_officer:1", "office_manager:1"]);
    const text = JSON.stringify(mine);
    for (const secret of [officer, mgr, owner]) expect(text).not.toContain(secret);
    expect(Object.keys(mine.roles[0]).sort()).toEqual(["first_on", "last_on", "opens", "role"]);
    await actAs(c, other);
    expect(await scalar(c, "select issue_openers($1)", [i.ref])).toBeNull();
    await actAs(c, null);
    expect((await attempt(c, "select issue_openers($1)", [i.ref])).ok).toBe(false);
    expect((await attempt(c, "select count(*) from issue_opens")).ok).toBe(false);
    await actAs(c, owner);
    expect(await scalar<number>(c, "select count(*)::int from issue_opens")).toBe(0);   // the table itself is closed to the citizen (admin policy only)
    await actAsOwner(c);
    expect(await scalar<number>(c, "select count(*)::int from issue_opens where issue_id=$1", [i.id])).toBe(2);
  })));

  it("staff outside the case's scope leave no trace and see nothing", () => withClient((c) => tx(c, async () => {
    const A = await createConstituency(c), B = await createConstituency(c), owner = await createUser(c), outsider = await createUser(c, "staff");
    await addMember(c, outsider, B, "case_officer");
    const i = await createIssue(c, A, owner);
    await actAs(c, outsider); await c.query("select record_case_open($1)", [i.ref]);
    await actAsOwner(c);
    expect(await scalar<number>(c, "select count(*)::int from issue_opens where issue_id=$1", [i.id])).toBe(0);
  })));
});
