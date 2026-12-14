import { describe, expect, it } from "vitest";
import { actAs, actAsOwner, attempt, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

/** BM-4: "request a pilot" (0145). */
const send = "select submit_pilot_request($1, 'union', 'Sample area', 'Test Person', $2, 'hello', 'en', $3)";

describe("pilot requests (0145)", () => {
  it("needs consent, stops a fourth request in a day from one contact, and keeps contact details out of the audit log", () => withClient((c) => tx(c, async () => {
    await c.query("set local role service_role");
    expect(await attempt(c, send, ["Org", "a@example.test", false])).toEqual({ ok: false, code: "JK002" });
    for (let i = 0; i < 3; i++) expect((await attempt(c, send, ["Org", "a@example.test", true])).ok).toBe(true);
    expect(await attempt(c, send, ["Org", "A@Example.test", true])).toEqual({ ok: false, code: "JK003" });
    await actAsOwner(c);
    expect(await scalar<number>(c, "select count(*)::int from audit_logs where created_at >= now() and to_jsonb(audit_logs)::text ilike '%example.test%'")).toBe(0);
  })));

  it("only the server can submit, and only an administrator can read, change or delete", () => withClient((c) => tx(c, async () => {
    const citizen = await createUser(c), staff = await createUser(c, "staff"), admin = await createUser(c, "admin");
    await c.query("set local role service_role");
    await c.query(send, ["Org", "b@example.test", true]);
    for (const who of [null, citizen, staff]) {
      await actAs(c, who);
      for (const sql of [send.replace("$1", "'Org'").replace("$2", "'c@example.test'").replace("$3", "true"), "select list_pilot_requests()", "select * from pilot_requests"]) {
        expect((await attempt(c, sql)).ok).toBe(false);
      }
    }
    await actAs(c, admin, "aal2");
    const rows = await scalar<{ id: string; contact: string }[]>(c, "select list_pilot_requests()");
    const mine = rows.find((r) => r.contact === "b@example.test")!;
    expect((await attempt(c, "select set_pilot_request_status($1, 'contacted')", [mine.id])).ok).toBe(true);
    expect((await attempt(c, "select delete_pilot_request($1)", [mine.id])).ok).toBe(true);
    expect((await attempt(c, "select delete_pilot_request($1)", [mine.id])).ok).toBe(false);
  })));
});
