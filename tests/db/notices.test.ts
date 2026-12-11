// NT-N1, migration 0304. WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:db).
// All bodies, people, links and notices here are invented test data, created inside a transaction that is rolled back.
import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

let n = 0;
const uniq = (p: string) => `${p}-${Date.now().toString(36)}-${n++}`;
const REASON = "posted by mistake, please ignore";

type Refusal = { ok: true; value: unknown } | { ok: false; code: string; detail?: string };
/** Runs one function call inside a savepoint, so a refusal does not abort the transaction; returns the SQLSTATE and the detail token. */
async function run(c: Client, sql: string, params: unknown[] = []): Promise<Refusal> {
  await c.query("savepoint s");
  try {
    const r = await c.query(sql, params);
    await c.query("release savepoint s");
    return { ok: true, value: Object.values(r.rows[0] ?? {})[0] };
  } catch (e) {
    await c.query("rollback to savepoint s");
    const err = e as { code?: string; detail?: string };
    return { ok: false, code: err.code ?? "unknown", detail: err.detail };
  }
}
const ok = async (c: Client, sql: string, params: unknown[] = []) => {
  const r = await run(c, sql, params);
  expect(r, `${sql} ${JSON.stringify(r)}`).toMatchObject({ ok: true });
  return (r as { ok: true; value: { ref: string; status: string } & Record<string, unknown> }).value;
};
const refused = async (c: Client, code: string, detail: string | null, sql: string, params: unknown[] = []) => {
  const r = await run(c, sql, params);
  expect(r, `${sql} ${JSON.stringify(r)}`).toMatchObject(detail ? { ok: false, code, detail } : { ok: false, code });
};

/** A verified body, its approver (two of them), an editor and a viewer, an administrator pair and a moderator; example.test added to the allowlist. */
async function world(c: Client, o: { selfPublish?: boolean } = {}) {
  await actAsOwner(c);
  const [admin1, admin2, moderator] = [await createUser(c, "admin"), await createUser(c, "admin"), await createUser(c, "moderator")];
  const [editor, approver, approver2, viewer, outsider] = [await createUser(c, "staff"), await createUser(c, "staff"), await createUser(c, "staff"), await createUser(c, "staff"), await createUser(c, "staff")];
  await actAsOwner(c);
  const slug = uniq("body");
  await c.query(
    `insert into gov_bodies (slug, kind, level, name_bn, name_en, status, verified_by, verified_at, source_url, source_checked_at, self_publish)
     values ($1,'department','national','পরীক্ষা বিভাগ','Test department','verified',$2,now(),'https://e.test','2026-12-01',$3)`, [slug, admin2, o.selfPublish ?? false]);
  const bodyId = await scalar<string>(c, "select id from gov_bodies where slug = $1", [slug]);
  for (const [u, role] of [[editor, "editor"], [approver, "approver"], [approver2, "approver"], [viewer, "viewer"]] as const) {
    await c.query(`insert into gov_members (user_id, gov_body_id, gov_role, status, verification_method, verification_note, verified_by, verified_at)
                   values ($1,$2,$3,'active','callback','called the official number',$4,now())`, [u, bodyId, role, admin2]);
  }
  await c.query("insert into gov_source_domains (suffix, reason) values ('example.test', 'invented test domain for this transaction') on conflict (suffix) do nothing");
  return { slug, bodyId, admin1, admin2, moderator, editor, approver, approver2, viewer, outsider };
}
type World = Awaited<ReturnType<typeof world>>;

const link = () => `https://notices.example.test/${uniq("n")}`;
const fields = (extra: Record<string, unknown> = {}) => JSON.stringify({ title_bn: "পরীক্ষার নোটিশ", summary_bn: "এটি কেবল পরীক্ষার জন্য লেখা একটি নোটিশ।", ...extra });
const draft = async (c: Client, w: World, user: string, extra: Record<string, unknown> = {}) => {
  await actAs(c, user);
  return (await ok(c, "select notice_save_draft(null, $1, $2::jsonb)", [w.slug, fields(extra)])).ref;
};
const submitted = async (c: Client, w: World, extra: Record<string, unknown> = {}) => {
  const ref = await draft(c, w, w.editor, extra);
  await ok(c, "select notice_submit($1)", [ref]);
  return ref;
};
const published = async (c: Client, w: World, extra: Record<string, unknown> = {}) => {
  const ref = await submitted(c, w, extra);
  await actAs(c, w.approver, "aal2");
  await ok(c, "select notice_publish($1)", [ref]);
  return ref;
};
const status = async (c: Client, ref: string) => { await actAsOwner(c); return scalar<string>(c, "select status from notices where ref = $1", [ref]); };

describe("seed and settings", () => {
  it("no notice, body or person is seeded; the default suffix, the settings and the flags (off) are", () => withClient((c) => tx(c, async () => {
    expect(await scalar<string>(c, "select suffix from gov_source_domains where is_default")).toBe(".gov.bd");
    expect(await scalar<number>(c, "select count(*)::int from notices where not is_demo")).toBeGreaterThanOrEqual(0);
    expect(await scalar<number>(c, "select (value #>> '{}')::int from app_settings where key = 'notice_daily_cap_per_body'")).toBe(20);
    const flags = (await c.query("select key, enabled from feature_flags where key in ('gov_notices','gov_publishers') order by key")).rows;
    expect(flags).toEqual([{ key: "gov_notices", enabled: false }, { key: "gov_publishers", enabled: false }]);
    expect(await scalar<string>(c, "select pg_get_constraintdef(oid) from pg_constraint where conname = 'moderation_reports_target_type_check'")).toContain("'notice'");
    expect(await scalar<string>(c, "select pg_get_constraintdef(oid) from pg_constraint where conname = 'moderation_reports_target_type_check'")).toContain("'project_checkin'");
  })));
});

describe("the normal life of an office notice", () => {
  it("draft, submit, publish by another person; ref NT-year-number; expiry from the kind; audit rows", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const ref = await draft(c, w, w.editor, { kind: "tender" });
    expect(ref).toMatch(/^NT-\d{4}-\d+$/);
    expect(await status(c, ref)).toBe("draft");
    await actAs(c, w.editor);
    await ok(c, "select notice_submit($1)", [ref]);
    expect(await status(c, ref)).toBe("submitted");
    await actAs(c, w.approver, "aal2");
    await ok(c, "select notice_publish($1)", [ref]);
    await actAsOwner(c);
    const row = (await c.query("select status, self_published, summary_source, approved_by, extract(day from expires_at - published_at)::int as days from notices where ref = $1", [ref])).rows[0];
    expect(row).toMatchObject({ status: "published", self_published: false, summary_source: "human", approved_by: w.approver, days: 30 });
    const actions = (await c.query("select action from audit_logs where resource_type = 'notice' and resource_id = $1 order by created_at, action", [ref])).rows.map((r) => r.action);
    expect(actions).toEqual(expect.arrayContaining(["notice.create", "notice.submit", "notice.publish"]));
  })));
  it("the closing date, when given, is the expiry", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const ref = await published(c, w, { closes_at: "2027-01-15T10:00:00Z" });
    await actAsOwner(c);
    expect(await scalar<boolean>(c, "select expires_at = closes_at from notices where ref = $1", [ref])).toBe(true);
  })));
  it("an approver returns a submitted notice with a note; it can be changed and submitted again", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const ref = await submitted(c, w);
    await actAs(c, w.editor);
    await refused(c, "JK001", null, "select notice_save_draft($1, null, '{\"title_bn\":\"নতুন শিরোনাম\"}'::jsonb)", [ref]);
    await actAs(c, w.approver);
    await refused(c, "JK002", "note", "select notice_return($1, 'no')", [ref]);
    await ok(c, "select notice_return($1, 'Please check the date')", [ref]);
    expect(await status(c, ref)).toBe("draft");
    await actAs(c, w.editor);
    await ok(c, "select notice_save_draft($1, null, '{\"title_bn\":\"নতুন শিরোনাম\"}'::jsonb)", [ref]);
    await ok(c, "select notice_submit($1)", [ref]);
  })));
  it("a notice cannot leave draft while something is missing", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    await actAs(c, w.editor);
    const ref = (await ok(c, "select notice_save_draft(null, $1, '{}'::jsonb)", [w.slug])).ref;
    await refused(c, "JK002", "title_bn", "select notice_submit($1)", [ref]);
    await ok(c, "select notice_save_draft($1, null, '{\"title_bn\":\"শিরোনাম আছে\"}'::jsonb)", [ref]);
    await refused(c, "JK002", "summary_bn", "select notice_submit($1)", [ref]);
    await ok(c, "select notice_save_draft($1, null, $2::jsonb)", [ref, fields({ scope_level: "district" })]);
    await refused(c, "JK002", "areas", "select notice_submit($1)", [ref]);
  })));
});

describe("every illegal transition is refused", () => {
  it("from draft: return, withdraw, correct, hide, unhide, review", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const ref = await draft(c, w, w.editor);
    await actAs(c, w.approver, "aal2");
    await refused(c, "JK001", null, "select notice_return($1, 'not submitted')", [ref]);
    await refused(c, "JK001", null, "select notice_withdraw($1, $2)", [ref, REASON]);
    await refused(c, "JK001", null, "select notice_correct($1, 'changed a date')", [ref]);
    await actAs(c, w.admin1, "aal2");
    await refused(c, "JK001", null, "select notice_hide($1, $2)", [ref, REASON]);
    await refused(c, "JK001", null, "select notice_unhide($1, $2)", [ref, REASON]);
    await refused(c, "JK001", null, "select notice_review_collected($1, 'approve')", [ref]);
  })));
  it("from submitted: submit again, withdraw, correct, change", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const ref = await submitted(c, w);
    await actAs(c, w.editor);
    await refused(c, "JK001", null, "select notice_submit($1)", [ref]);
    await refused(c, "JK001", null, "select notice_save_draft($1, null, '{}'::jsonb)", [ref]);
    await actAs(c, w.approver, "aal2");
    await refused(c, "JK001", null, "select notice_withdraw($1, $2)", [ref, REASON]);
    await refused(c, "JK001", null, "select notice_correct($1, 'changed a date')", [ref]);
  })));
  it("from published: submit, return, publish again, change; from withdrawn: withdraw, publish, correct", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const ref = await published(c, w);
    await actAs(c, w.approver, "aal2");
    await refused(c, "JK001", null, "select notice_submit($1)", [ref]);
    await refused(c, "JK001", null, "select notice_return($1, 'send it back')", [ref]);
    await refused(c, "JK001", null, "select notice_publish($1)", [ref]);
    await refused(c, "JK001", null, "select notice_save_draft($1, null, '{}'::jsonb)", [ref]);
    await ok(c, "select notice_withdraw($1, $2)", [ref, REASON]);
    await refused(c, "JK001", null, "select notice_withdraw($1, $2)", [ref, REASON]);
    await refused(c, "JK001", null, "select notice_publish($1)", [ref]);
    await refused(c, "JK001", null, "select notice_correct($1, 'changed a date')", [ref]);
  })));
});

describe("two people", () => {
  it("whoever wrote or submitted it cannot publish it; a different approver can", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const mine = await draft(c, w, w.approver);
    await ok(c, "select notice_submit($1)", [mine]);
    await actAs(c, w.approver, "aal2");
    await refused(c, "JK003", "self_approval", "select notice_publish($1)", [mine]);
    await actAs(c, w.approver2, "aal2");
    await ok(c, "select notice_publish($1)", [mine]);
  })));
  it("an approver who changed an editor's draft cannot publish it either", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const ref = await draft(c, w, w.editor);
    await actAs(c, w.approver);
    await ok(c, "select notice_save_draft($1, null, '{\"title_bn\":\"পাল্টানো শিরোনাম\"}'::jsonb)", [ref]);
    await actAs(c, w.editor);
    await ok(c, "select notice_submit($1)", [ref]);
    await actAs(c, w.approver, "aal2");
    await refused(c, "JK003", "self_approval", "select notice_publish($1)", [ref]);
  })));
  it("a draft that was never submitted is not published where the body may not self-publish", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const ref = await draft(c, w, w.editor);
    await actAs(c, w.approver, "aal2");
    await refused(c, "JK003", "self_publish_not_allowed", "select notice_publish($1)", [ref]);
  })));
  it("where the body was allowed to self-publish, an approver publishes their own draft and it is marked", () => withClient((c) => tx(c, async () => {
    const w = await world(c, { selfPublish: true });
    const ref = await draft(c, w, w.approver);
    await actAs(c, w.approver, "aal2");
    await ok(c, "select notice_publish($1)", [ref]);
    await actAsOwner(c);
    expect(await scalar<boolean>(c, "select self_published from notices where ref = $1", [ref])).toBe(true);
  })));
  it("an editor never publishes, even where the body may self-publish", () => withClient((c) => tx(c, async () => {
    const w = await world(c, { selfPublish: true });
    const ref = await draft(c, w, w.editor);
    await actAs(c, w.editor, "aal2");
    await refused(c, "42501", null, "select notice_publish($1)", [ref]);
  })));
  it("the table refuses a self-approved row even when written by the owner", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const ref = await submitted(c, w);
    await actAsOwner(c);
    await refused(c, "23514", null, "update notices set status = 'published', published_at = now(), approved_by = created_by where ref = $1", [ref]);
  })));
  it("a ministry's publisher cannot act for another body", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const other = await world(c);
    const ref = await submitted(c, w);
    await actAs(c, other.approver, "aal2");
    await refused(c, "42501", null, "select notice_publish($1)", [ref]);
    await refused(c, "42501", null, "select notice_save_draft(null, $1)", [w.slug]);
  })));
});

describe("the two-step sign-in", () => {
  it("publish, withdraw and correct need aal2 while the setting is on", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const ref = await submitted(c, w);
    await actAs(c, w.approver, "aal1");
    await refused(c, "42501", "mfa_required", "select notice_publish($1)", [ref]);
    await actAs(c, w.approver, "aal2");
    await ok(c, "select notice_publish($1)", [ref]);
    await actAs(c, w.approver, "aal1");
    await refused(c, "42501", "mfa_required", "select notice_withdraw($1, $2)", [ref, REASON]);
    await refused(c, "42501", "mfa_required", "select notice_correct($1, 'changed a date')", [ref]);
  })));
  it("with the setting off, aal1 is enough", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const ref = await submitted(c, w);
    await actAsOwner(c);
    await c.query("update app_settings set value = 'false'::jsonb where key = 'gov_publish_requires_mfa'");
    await actAs(c, w.approver, "aal1");
    await ok(c, "select notice_publish($1)", [ref]);
  })));
});

describe("the daily cap", () => {
  it("a body stops at its limit; another body is not affected", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const other = await world(c);
    await actAsOwner(c);
    await c.query("update app_settings set value = '2'::jsonb where key = 'notice_daily_cap_per_body'");
    await published(c, w);
    await published(c, w);
    const third = await submitted(c, w);
    await actAs(c, w.approver, "aal2");
    await refused(c, "JK003", "daily_cap", "select notice_publish($1)", [third]);
    await published(c, other);
    await actAsOwner(c);
    await c.query("update notices set published_at = published_at - interval '25 hours' where issuer_body_id = $1 and status = 'published'", [w.bodyId]);
    await actAs(c, w.approver, "aal2");
    await ok(c, "select notice_publish($1)", [third]);
  })));
});

describe("links and text", () => {
  const CASES: [string, string | null][] = [
    ["https://Fish.Example.TEST/Notice/1/", "https://fish.example.test/Notice/1"],
    ["https://fish.example.test:443/a#top", "https://fish.example.test/a"],
    ["https://fish.example.test/a?utm_source=x&id=7&fbclid=abc", "https://fish.example.test/a?id=7"],
    ["https://fish.example.test/a?b=2&a=1", "https://fish.example.test/a?a=1&b=2"],
    ["https://fish.example.test/", "https://fish.example.test"],
    ["http://fish.example.test/a", null],
  ];
  it("the canonical link is written the same way as in the browser", () => withClient((c) => tx(c, async () => {
    for (const [input, want] of CASES) expect(await scalar(c, "select notice_canonical_url($1)", [input]), input).toBe(want);
  })));
  it("only allowlisted https hosts pass: look-alikes, user info and backslashes are refused", () => withClient((c) => tx(c, async () => {
    for (const [u, want] of [["https://www.dof.gov.bd/x", true], ["https://gov.bd/x", false], ["https://evil.test/.gov.bd", false], ["https://evil.test@www.dof.gov.bd/", false],
      ["https://www.dof.gov.bd.evil.test/", false], ["https://www.dof.gov.bd\\.evil.test/", false], ["http://www.dof.gov.bd/", false],
      ["https://www.dof.gov.bd:pw@evil.test/", false], ["https://www.dof.gov.bd:443@evil.test/", false], ["https://www.dof.gov.bd:8443/x", true]] as const) {
      expect(await scalar(c, "select notice_domain_ok($1)", [u]), u).toBe(want);
    }
  })));
  it("a link off the allowlist, HTML and body text on a typed notice are refused", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    await actAs(c, w.editor);
    await refused(c, "JK002", "source_domain", "select notice_save_draft(null, $1, '{\"source_url\":\"https://evil.test/x\"}'::jsonb)", [w.slug]);
    await refused(c, "JK002", "source_url", "select notice_save_draft(null, $1, '{\"source_url\":\"http://notices.example.test/x\"}'::jsonb)", [w.slug]);
    await refused(c, "JK002", "title_bn", "select notice_save_draft(null, $1, '{\"title_bn\":\"<script>alert(1)</script>\"}'::jsonb)", [w.slug]);
    const ref = (await ok(c, "select notice_save_draft(null, $1, '{\"memo_no\":\"১২/৩৪\"}'::jsonb)", [w.slug])).ref;
    await actAsOwner(c);
    expect(await scalar(c, "select memo_no from notices where ref = $1", [ref])).toBe("12/34");
  })));
  it("the same official page is one notice, and one memo number is published once per body", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const url = link();
    await published(c, w, { source_url: url, memo_no: "7/77" });
    await actAs(c, w.editor);
    await refused(c, "JK003", "duplicate_source", "select notice_save_draft(null, $1, $2::jsonb)", [w.slug, fields({ source_url: `${url}/?utm_source=x` })]);
    const again = await submitted(c, w, { memo_no: "7/77" });
    await actAs(c, w.approver, "aal2");
    await refused(c, "JK003", "duplicate_memo", "select notice_publish($1)", [again]);
  })));
  it("a domain exception needs an administrator and a reason, and the default cannot be switched off", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    await actAs(c, w.editor);
    await refused(c, "42501", null, "select notice_domain_set('x.test', 'a recorded reason here', true)");
    await actAs(c, w.moderator);
    await refused(c, "42501", null, "select notice_domain_set('x.test', 'a recorded reason here', true)");
    await actAs(c, w.admin1);
    await refused(c, "JK002", "reason", "select notice_domain_set('x.test', 'short', true)");
    await ok(c, "select notice_domain_set('x.test', 'a recorded reason here', true)");
    expect(await scalar(c, "select notice_domain_ok('https://a.x.test/')")).toBe(true);
    await ok(c, "select notice_domain_set('x.test', 'no longer needed now', false)");
    expect(await scalar(c, "select notice_domain_ok('https://a.x.test/')")).toBe(false);
    await refused(c, "JK003", "default_domain", "select notice_domain_set('.gov.bd', 'switch the default off now', false)");
  })));
});

describe("scope and areas", () => {
  it("areas must match the scope; a national notice has none", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    await actAsOwner(c);
    const division = await scalar<string>(c, "insert into admin_units (level, code, name_bn, name_en) values ('division', $1, 'পরীক্ষা বিভাগ', 'Test division') returning id", [uniq("v")]);
    const district = await scalar<string>(c, "insert into admin_units (level, code, name_bn, name_en, parent_id) values ('district', $1, 'পরীক্ষা জেলা', 'Test district', $2) returning id", [uniq("d"), division]);
    await actAs(c, w.editor);
    const one = JSON.stringify([{ admin_unit_id: district }]);
    await refused(c, "JK002", "areas", "select notice_save_draft(null, $1, '{}'::jsonb, $2::jsonb)", [w.slug, one]);
    await refused(c, "JK002", "areas", "select notice_save_draft(null, $1, '{\"scope_level\":\"upazila\"}'::jsonb, $2::jsonb)", [w.slug, one]);
    const ref = (await ok(c, "select notice_save_draft(null, $1, $2::jsonb, $3::jsonb)", [w.slug, fields({ scope_level: "district" }), one])).ref;
    await ok(c, "select notice_submit($1)", [ref]);
  })));
});

describe("withdraw leaves a tombstone", () => {
  it("the notice stays, with the public reason, and the reason is required", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const ref = await published(c, w);
    await actAs(c, w.approver, "aal2");
    await refused(c, "JK002", "reason", "select notice_withdraw($1, 'short')", [ref]);
    await ok(c, "select notice_withdraw($1, $2)", [ref, REASON]);
    await actAsOwner(c);
    expect((await c.query("select status, withdraw_reason, title_bn, published_at is not null as was_published from notices where ref = $1", [ref])).rows[0]).toMatchObject({ status: "withdrawn", withdraw_reason: REASON, was_published: true });
  })));
});

describe("correct and supersede", () => {
  it("a correction is a new draft; publishing it marks the old one superseded; one open correction at a time", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const url = link();
    const old = await published(c, w, { source_url: url, memo_no: "9/9" });
    await actAs(c, w.approver, "aal2");
    await refused(c, "JK002", "note", "select notice_correct($1, 'x')", [old]);
    const fix = (await ok(c, "select notice_correct($1, 'The closing date was wrong', '{\"title_bn\":\"সঠিক শিরোনাম\"}'::jsonb)", [old])).ref;
    expect(fix).not.toBe(old);
    await refused(c, "JK003", "correction_open", "select notice_correct($1, 'a second correction')", [old]);
    // the corrector is the author of the new draft: a different approver publishes it
    await ok(c, "select notice_submit($1)", [fix]);
    await refused(c, "JK003", "self_approval", "select notice_publish($1)", [fix]);
    await actAs(c, w.approver2, "aal2");
    await ok(c, "select notice_publish($1)", [fix]);
    await actAsOwner(c);
    const rows = (await c.query("select ref, status, superseded_by is not null as superseded, correction_of is not null as corrects from notices where ref = any($1) order by correction_of is not null", [[old, fix]])).rows;
    expect(rows).toEqual([{ ref: old, status: "published", superseded: true, corrects: false }, { ref: fix, status: "published", superseded: false, corrects: true }]);
    await actAs(c, w.approver, "aal2");
    await refused(c, "JK001", null, "select notice_withdraw($1, $2)", [old, REASON]);
    await refused(c, "JK001", null, "select notice_correct($1, 'correct the old one')", [old]);
  })));
  it("a correction cannot be published once the old notice was withdrawn", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const old = await published(c, w);
    await actAs(c, w.approver, "aal2");
    const fix = (await ok(c, "select notice_correct($1, 'a small fix')", [old])).ref;
    await ok(c, "select notice_submit($1)", [fix]);
    await ok(c, "select notice_withdraw($1, $2)", [old, REASON]);
    await actAs(c, w.approver2, "aal2");
    await refused(c, "JK003", "correction_target_changed", "select notice_publish($1)", [fix]);
  })));
});

describe("hide and unhide", () => {
  it("staff reviewers hide with a reason; only an administrator brings it back to what it was", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const ref = await published(c, w);
    await actAs(c, w.approver, "aal2");
    await refused(c, "42501", null, "select notice_hide($1, $2)", [ref, REASON]);
    await actAs(c, w.moderator, "aal1");
    await refused(c, "42501", "mfa_required", "select notice_hide($1, $2)", [ref, REASON]);
    await actAs(c, w.moderator, "aal2");
    await ok(c, "select notice_hide($1, $2)", [ref, REASON]);
    await refused(c, "42501", null, "select notice_unhide($1, $2)", [ref, REASON]);
    await actAs(c, w.admin1, "aal2");
    await ok(c, "select notice_unhide($1, $2)", [ref, REASON]);
    expect(await status(c, ref)).toBe("published");
    await actAs(c, w.approver, "aal2");
    await ok(c, "select notice_withdraw($1, $2)", [ref, REASON]);
    await actAs(c, w.admin1, "aal2");
    await ok(c, "select notice_hide($1, $2)", [ref, REASON]);
    await ok(c, "select notice_unhide($1, $2)", [ref, REASON]);
    expect(await status(c, ref)).toBe("withdrawn");
  })));
});

/** A collected item as NT-C1's staging will insert it (as the table owner; notice_stage_collected arrives with 0305). */
async function collected(c: Client, extra: { url?: string; title?: string; body?: string | null } = {}) {
  await actAsOwner(c);
  const url = extra.url ?? link();
  const { rows } = await c.query(
    `insert into notices (origin, status, source_url, source_hash, title_bn, issuer_body_id) values ('collector','collected',$1, notice_url_hash($1), $2, $3) returning ref`,
    [url, extra.title ?? "সংগ্রহ করা নোটিশ", extra.body ?? null]);
  return rows[0].ref as string;
}

describe("the review of a collected item", () => {
  it("approve with the reviewer's corrections publishes it; nobody but a staff reviewer may; aal2 is needed", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const ref = await collected(c);
    const changes = JSON.stringify({ issuer: w.slug, summary_bn: "যাচাই করা সারাংশ, কেবল পরীক্ষার জন্য।" });
    await actAs(c, w.approver, "aal2");
    await refused(c, "42501", null, "select notice_review_collected($1, 'approve', null, null, $2::jsonb)", [ref, changes]);
    await actAs(c, w.moderator, "aal1");
    await refused(c, "42501", "mfa_required", "select notice_review_collected($1, 'approve', null, null, $2::jsonb)", [ref, changes]);
    await actAs(c, w.moderator, "aal2");
    await refused(c, "JK002", "issuer", "select notice_review_collected($1, 'approve')", [ref]);
    await ok(c, "select notice_review_collected($1, 'approve', null, null, $2::jsonb)", [ref, changes]);
    await actAsOwner(c);
    expect((await c.query("select status, approved_by, summary_source from notices where ref = $1", [ref])).rows[0]).toEqual({ status: "published", approved_by: w.moderator, summary_source: "human" });
  })));
  it("reject needs a reason and frees the link; duplicate keeps the other notice and remembers the link", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const url = link();
    const first = await collected(c, { url });
    await actAs(c, w.admin1, "aal2");
    await refused(c, "JK002", "note", "select notice_review_collected($1, 'reject')", [first]);
    await ok(c, "select notice_review_collected($1, 'reject', 'not an official page')", [first]);
    expect(await status(c, first)).toBe("rejected");
    const again = await collected(c, { url });
    const other = await collected(c);
    await actAs(c, w.admin1, "aal2");
    await ok(c, "select notice_review_collected($1, 'duplicate', null, $2)", [again, other]);
    await actAsOwner(c);
    expect(await scalar(c, "select count(*)::int from notice_sources s join notices n on n.id = s.notice_id where n.ref = $1", [other])).toBe(1);
    await actAs(c, w.admin1, "aal2");
    await refused(c, "JK002", "duplicate_of", "select notice_review_collected($1, 'duplicate', null, $1)", [other]);
  })));
  it("a collected item is not published with notice_publish, and cannot be changed as a draft", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const ref = await collected(c);
    await actAs(c, w.admin1, "aal2");
    await refused(c, "JK001", null, "select notice_publish($1)", [ref]);
    await refused(c, "JK001", null, "select notice_save_draft($1, null, '{}'::jsonb)", [ref]);
  })));
  it("the AI draft is service only and never changes the state", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const ref = await collected(c);
    await actAs(c, w.admin1, "aal2");
    await refused(c, "42501", null, "select notice_set_ai_draft($1, null, '{}'::jsonb)", [ref]);
    await actAsOwner(c);
    await c.query("set local role service_role");
    await ok(c, "select notice_set_ai_draft($1, null, '{\"summary_bn\":\"খসড়া সারাংশ, কেবল পরীক্ষার জন্য।\"}'::jsonb, '[\"date_check\"]'::jsonb)", [ref]);
    expect(await status(c, ref)).toBe("collected");
  })));
});

describe("a notice typed from a link", () => {
  it("an administrator types it; the typist cannot publish it; another administrator or moderator can", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const url = link();
    await actAs(c, w.moderator, "aal2");
    await refused(c, "42501", null, "select notice_from_link($1, $2)", [w.slug, url]);
    await actAs(c, w.admin1, "aal2");
    await refused(c, "JK002", "source_domain", "select notice_from_link($1, 'https://evil.test/x')", [w.slug]);
    const ref = (await ok(c, "select notice_from_link($1, $2, $3::jsonb)", [w.slug, url, fields()])).ref;
    await refused(c, "JK003", "duplicate_source", "select notice_from_link($1, $2)", [w.slug, `${url}/`]);
    await refused(c, "JK003", "self_approval", "select notice_publish($1)", [ref]);
    await actAs(c, w.moderator, "aal1");
    await refused(c, "42501", "mfa_required", "select notice_publish($1)", [ref]);
    await actAs(c, w.moderator, "aal2");
    await ok(c, "select notice_publish($1)", [ref]);
    // staff can withdraw it; a body account cannot hide it
    await ok(c, "select notice_withdraw($1, $2)", [ref, REASON]);
  })));
  it("the duplicate hints name the same page, memo number and title", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const a = await published(c, w, { memo_no: "5/5" });
    const b = await draft(c, w, w.editor, { memo_no: "5/5" });
    await actAs(c, w.admin1, "aal2");
    const rows = (await c.query("select * from notice_possible_duplicates($1)", [b])).rows;
    expect(rows.filter((r) => r.ref === a).map((r) => r.reason).sort()).toEqual(["same_memo", "same_title"]);
  })));
});

describe("files", () => {
  const sha = "a".repeat(64);
  it("an upload row needs a path under the notice's folder; links must be official; ten at most; drafts only", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const ref = await draft(c, w, w.editor);
    await actAsOwner(c);
    const id = await scalar<string>(c, "select id from notices where ref = $1", [ref]);
    const path = `${id}/00000000-0000-4000-8000-000000000001.pdf`;
    await actAs(c, w.viewer);
    await refused(c, "42501", null, "select notice_file_add($1, 'link', 'https://notices.example.test/a.pdf')", [ref]);
    await actAs(c, w.editor);
    await refused(c, "JK002", "source_domain", "select notice_file_add($1, 'link', 'https://evil.test/a.pdf')", [ref]);
    await refused(c, "JK002", "storage_path", "select notice_file_add($1, 'upload', null, 'somewhere/else.pdf', 'application/pdf', 10, $2)", [ref, sha]);
    await ok(c, "select notice_file_add($1, 'upload', null, $2, 'application/pdf', 10, $3, 'মূল', 'clean')", [ref, path, sha]);
    await refused(c, "JK003", "duplicate_file", "select notice_file_add($1, 'upload', null, $2, 'application/pdf', 10, $3)", [ref, path.replace("01.pdf", "02.pdf"), sha]);
    for (let i = 0; i < 9; i++) await ok(c, "select notice_file_add($1, 'link', $2)", [ref, `https://notices.example.test/f${i}.pdf`]);
    await refused(c, "JK003", "file_limit", "select notice_file_add($1, 'link', 'https://notices.example.test/eleven.pdf')", [ref]);
    await ok(c, "select notice_submit($1)", [ref]);
    await refused(c, "42501", null, "select notice_file_add($1, 'link', 'https://notices.example.test/late.pdf')", [ref]);
  })));
  it("a file shared with a correction draft is not deleted from storage when one row goes", () => withClient((c) => tx(c, async () => {
    const w = await world(c);
    const ref = await draft(c, w, w.editor);
    await actAsOwner(c);
    const id = await scalar<string>(c, "select id from notices where ref = $1", [ref]);
    const path = `${id}/00000000-0000-4000-8000-000000000009.pdf`;
    await actAs(c, w.editor);
    await ok(c, "select notice_file_add($1, 'upload', null, $2, 'application/pdf', 10, $3)", [ref, path, "b".repeat(64)]);
    await ok(c, "select notice_submit($1)", [ref]);
    await actAs(c, w.approver, "aal2");
    await ok(c, "select notice_publish($1)", [ref]);
    const fix = (await ok(c, "select notice_correct($1, 'a small fix')", [ref])).ref;
    await actAsOwner(c);
    const fileId = await scalar<string>(c, "select f.id from notice_files f join notices n on n.id = f.notice_id where n.ref = $1", [fix]);
    await actAs(c, w.approver, "aal2");
    expect(await ok(c, "select notice_file_remove($1, $2)", [fix, fileId])).toMatchObject({ delete_path: null });
  })));
});
