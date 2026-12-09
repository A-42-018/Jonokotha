import { describe, expect, test } from "vitest";
import type { Ctx } from "@/lib/api";
import { acceptGovInvitation, adminInviteMember, adminListMembers, adminRevokeInvitation, adminSetMemberStatus, adminSetSelfPublish, adminVerifyMember, govMe, requireGovAction } from "@/lib/gov-members";

type Call = [string, unknown];
/** A fake client: rpc answers from a table of results (a function result may throw a database-style error). */
function ctx(o: { rpc?: Record<string, unknown>; err?: Record<string, { code: string; details?: string; message?: string }>; params?: Record<string, string>; role?: string; body?: unknown; query?: string; gov?: Ctx["actor"] extends infer A ? (A extends { gov?: infer G } ? G : never) : never; aal?: "aal1" | "aal2" }) {
  const calls: Call[] = [];
  const sb = { rpc: async (fn: string, args: unknown) => { calls.push([fn, args]); if (o.err?.[fn]) return { data: null, error: o.err[fn] }; return { data: o.rpc?.[fn] ?? {}, error: null }; } };
  const c = { sb, url: new URL(`http://x.test/api/v1/x${o.query ?? ""}`), params: o.params ?? {}, actor: { id: "me", role: o.role ?? "citizen", aal: o.aal ?? "aal1", offices: [], gov: o.gov }, body: o.body } as unknown as Ctx;
  return { c, calls };
}
const ID = "6f1b1c1e-8a3a-4a43-9d7c-2a4b9f0c1111";
const TOKEN = "a".repeat(48);

describe("administrator-only routes", () => {
  test("every admin function refuses a non-administrator before touching the database", async () => {
    for (const role of ["citizen", "staff", "moderator"]) {
      const { c, calls } = ctx({ role, params: { id: ID, slug: "x" }, body: {} });
      for (const f of [adminListMembers, adminInviteMember, adminRevokeInvitation, adminVerifyMember, adminSetMemberStatus, adminSetSelfPublish]) await expect(f(c)).rejects.toMatchObject({ code: "forbidden" });
      expect(calls).toEqual([]);
    }
  });
});

describe("invite", () => {
  const ok = { body: "m-fisheries", email: "officer@fisheries.example.test", role: "editor" };
  test("passes the fields to gov_invite and returns the token once, never stored in the answer's data shape elsewhere", async () => {
    const { c, calls } = ctx({ role: "admin", body: ok, rpc: { gov_invite: { id: ID, token: TOKEN, expires_at: "2026-12-30T00:00:00Z" } } });
    const r = await adminInviteMember(c);
    expect(r.status).toBe(201);
    expect(calls[0]).toEqual(["gov_invite", { p_body: "m-fisheries", p_email: ok.email, p_role: "editor", p_exception_reason: null }]);
    expect((r.data as { invite_token: string }).invite_token).toBe(TOKEN);
    expect(r.headers?.["Cache-Control"]).toBe("private, no-store");
  });
  test("an unknown role, a bad address, a short exception reason or an extra field is a 422", async () => {
    for (const body of [{ ...ok, role: "owner" }, { ...ok, email: "nope" }, { ...ok, exception_reason: "short" }, { ...ok, status: "active" }]) {
      await expect(adminInviteMember(ctx({ role: "admin", body }).c)).rejects.toMatchObject({ code: "validation_failed" });
    }
  });
  test("a database refusal for an address outside the official domains becomes a 422 on the reason field", async () => {
    const { c } = ctx({ role: "admin", body: ok, err: { gov_invite: { code: "JK002", details: "email_exception_reason", message: "record the reason" } } });
    await expect(adminInviteMember(c)).rejects.toMatchObject({ code: "validation_failed", fieldErrors: { email_exception_reason: "required_or_invalid" } });
  });
});

describe("accept", () => {
  test("needs the 48-character token and answers without caching", async () => {
    await expect(acceptGovInvitation(ctx({ body: { token: "short" } }).c)).rejects.toMatchObject({ code: "validation_failed" });
    const { c, calls } = ctx({ body: { token: TOKEN }, rpc: { gov_accept_invitation: { status: "pending" } } });
    const r = await acceptGovInvitation(c);
    expect(calls[0]).toEqual(["gov_accept_invitation", { p_token: TOKEN }]);
    expect(r.headers?.["Cache-Control"]).toBe("private, no-store");
  });
  test("a wrong address is the database's 403, an unknown token its 404", async () => {
    await expect(acceptGovInvitation(ctx({ body: { token: TOKEN }, err: { gov_accept_invitation: { code: "42501" } } }).c)).rejects.toMatchObject({ code: "forbidden" });
    await expect(acceptGovInvitation(ctx({ body: { token: TOKEN }, err: { gov_accept_invitation: { code: "JK404" } } }).c)).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("verify, status, self-publish: the two-person rules are the database's", () => {
  test("verify needs a note of at least 10 characters; the refusal for the same person comes through as self_verification", async () => {
    const a = ctx({ role: "admin", params: { id: ID }, body: { method: "callback", note: "short" } });
    await expect(adminVerifyMember(a.c)).rejects.toMatchObject({ code: "validation_failed" });
    const b = ctx({ role: "admin", params: { id: ID }, body: { method: "callback", note: "called the number on the official site" }, err: { gov_member_verify: { code: "JK003", details: "self_verification" } } });
    await expect(adminVerifyMember(b.c)).rejects.toMatchObject({ code: "rule_not_met", fieldErrors: { _: "self_verification" } });
    expect(b.calls[0][1]).toMatchObject({ p_member: ID, p_method: "callback" });
  });
  test("a countersign call may leave the method out", async () => {
    const { c, calls } = ctx({ role: "admin", params: { id: ID }, body: { note: "second look at the letter" } });
    await adminVerifyMember(c);
    expect(calls[0][1]).toMatchObject({ p_method: null });
  });
  test("status needs a reason; a bad member id is a 404", async () => {
    await expect(adminSetMemberStatus(ctx({ role: "admin", params: { id: ID }, body: { status: "suspended", reason: "x" } }).c)).rejects.toMatchObject({ code: "validation_failed" });
    await expect(adminSetMemberStatus(ctx({ role: "admin", params: { id: "nope" }, body: { status: "removed", reason: "left the office" } }).c)).rejects.toMatchObject({ code: "not_found" });
    const { c, calls } = ctx({ role: "admin", params: { id: ID }, body: { status: "removed", reason: "left the office" } });
    await adminSetMemberStatus(c);
    expect(calls[0]).toEqual(["gov_member_set_status", { p_member: ID, p_status: "removed", p_reason: "left the office" }]);
  });
  test("switching self-publish on needs a reason", async () => {
    await expect(adminSetSelfPublish(ctx({ role: "admin", params: { slug: "m-a" }, body: { value: true } }).c)).rejects.toMatchObject({ code: "validation_failed" });
    const off = ctx({ role: "admin", params: { slug: "m-a" }, body: { value: false } });
    await adminSetSelfPublish(off.c);
    expect(off.calls[0]).toEqual(["gov_body_set_self_publish", { p_slug: "m-a", p_value: false, p_reason: null }]);
    await expect(adminSetSelfPublish(ctx({ role: "admin", params: { slug: "Bad Slug" }, body: { value: false } }).c)).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("govMe", () => {
  test("returns the memberships, the second-step state and is never cached", async () => {
    const { c } = ctx({ aal: "aal1", rpc: { gov_my_memberships: [{ member_id: ID, status: "pending" }], gov_mfa_ok: false } });
    const r = await govMe(c);
    expect(r.data).toEqual({ memberships: [{ member_id: ID, status: "pending" }], mfa_ok: false, aal: "aal1" });
    expect(r.headers?.["Cache-Control"]).toBe("private, no-store");
  });
});

describe("requireGovAction (used by the notice routes)", () => {
  const gov = [{ bodyId: "b1", bodySlug: "a", govRole: "approver" as const }];
  test("publish without a two-step session is a 403 with mfa_required", async () => {
    const { c } = ctx({ role: "staff", gov, aal: "aal1", rpc: { gov_can_explain: "mfa_required" } });
    await expect(requireGovAction(c, "b1", "publish")).rejects.toMatchObject({ code: "forbidden", fieldErrors: { _: "mfa_required" } });
  });
  test("publish with the second step is allowed when the database says ok", async () => {
    const { c, calls } = ctx({ role: "staff", gov, aal: "aal2", rpc: { gov_can_explain: "ok" } });
    await expect(requireGovAction(c, "b1", "publish")).resolves.toBeUndefined();
    expect(calls[0]).toEqual(["gov_can_explain", { p_body: "b1", p_action: "publish" }]);
  });
  test("another body or a missing role is refused without asking the database", async () => {
    const { c, calls } = ctx({ role: "staff", gov, rpc: { gov_can_explain: "ok" } });
    await expect(requireGovAction(c, "other", "draft")).rejects.toMatchObject({ fieldErrors: { _: "no_permission" } });
    expect(calls).toEqual([]);
  });
  test("the database has the last word", async () => {
    const { c } = ctx({ role: "staff", gov, rpc: { gov_can_explain: "no_permission" } });
    await expect(requireGovAction(c, "b1", "view")).rejects.toMatchObject({ code: "forbidden", fieldErrors: { _: "no_permission" } });
  });
});
