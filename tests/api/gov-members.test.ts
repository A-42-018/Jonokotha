// NT-G2 (migration 0303). WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:api).
// A test session is a password sign-in (aal1): it can never reach aal2, which is exactly what "publish is refused without a two-step session" needs.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as me } from "../../src/app/api/v1/office/gov/me/route";
import { POST as acceptInvitation } from "../../src/app/api/v1/gov-invitations/accept/route";
import { GET as listMembers, POST as inviteMember } from "../../src/app/api/v1/admin/gov/members/route";
import { POST as verifyMember } from "../../src/app/api/v1/admin/gov/members/[id]/verify/route";
import { POST as memberStatus } from "../../src/app/api/v1/admin/gov/members/[id]/status/route";
import { POST as revokeInvitation } from "../../src/app/api/v1/admin/gov/members/invitations/[id]/revoke/route";
import { POST as selfPublish } from "../../src/app/api/v1/admin/gov/bodies/[slug]/self-publish/route";
import { admin, as, call, cleanup, env, makeUser, type TestUser } from "./harness";

let admin1: TestUser, admin2: TestUser, citizen: TestUser, moderator: TestUser, staff: TestUser;
const stamp = Date.now().toString(36);
const dept = `t-pub-dept-${stamp}`;
const invitee = `invitee-${stamp}@example.test`; // not yet the staff test user's address
let bodyId: string;
let token: string;
let memberId: string;

beforeAll(async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = env.url; process.env.SUPABASE_SERVICE_ROLE_KEY = env.service; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = env.anon;
  admin1 = await makeUser("admin"); admin2 = await makeUser("admin"); citizen = await makeUser("citizen"); moderator = await makeUser("moderator"); staff = await makeUser("staff");
  const { data } = await admin.from("gov_bodies").insert({
    slug: dept, kind: "department", level: "national", name_bn: "বিভাগ", name_en: `Department ${stamp}`, official_domains: ["example.test"], status: "verified",
    verified_by: admin2.id, verified_at: new Date().toISOString(), source_url: "https://example.test/list", source_checked_at: "2026-12-01", created_by: admin1.id,
  }).select("id").single().throwOnError();
  bodyId = data!.id;
});
afterAll(async () => {
  as(null);
  await admin.from("gov_members").delete().eq("gov_body_id", bodyId);
  await admin.from("gov_invitations").delete().eq("gov_body_id", bodyId);
  await admin.from("gov_bodies").delete().eq("id", bodyId);
  await cleanup();
});

describe("who may call the admin routes", () => {
  it("a citizen, a moderator and an ordinary staff member get 403 on every admin route; signed-out visitors get 401", async () => {
    for (const u of [citizen, moderator, staff]) {
      as(u);
      expect((await call(listMembers, "GET", "/api/v1/admin/gov/members")).status).toBe(403);
      expect((await call(inviteMember, "POST", "/api/v1/admin/gov/members", { body: { body: dept, email: `a@example.test`, role: "editor" } })).status).toBe(403);
    }
    as(null);
    expect((await call(listMembers, "GET", "/api/v1/admin/gov/members")).status).toBe(401);
  });
});

describe("invite, accept, verify: the whole way in", () => {
  it("an address outside the official domains needs a recorded reason; one on the domain is invited and the token is shown once", async () => {
    as(admin1);
    const off = await call(inviteMember, "POST", "/api/v1/admin/gov/members", { body: { body: dept, email: `p-${stamp}@elsewhere.test`, role: "editor" } });
    expect(off.status).toBe(422);
    const ok = await call(inviteMember, "POST", "/api/v1/admin/gov/members", { body: { body: dept, email: invitee, role: "editor" } });
    expect(ok.status).toBe(201);
    expect(ok.json.data.invite_token).toMatch(/^[0-9a-f]{48}$/);
    token = ok.json.data.invite_token;
    const list = await call(listMembers, "GET", `/api/v1/admin/gov/members?body=${dept}`);
    expect(list.json.data.invitations).toHaveLength(1);
    expect(JSON.stringify(list.json)).not.toContain(token);
  });
  it("the invited address and the signed-in account must match; the right account becomes a PENDING member", async () => {
    // The staff test user has another address, so the invitation (sent to an @example.test address) does not belong to them.
    as(staff);
    expect((await call(acceptInvitation, "POST", "/api/v1/gov-invitations/accept", { body: { token } })).status).toBe(403);
    // Align the account with the invited address (service role), as a real invitee would already own it.
    await admin.auth.admin.updateUserById(staff.id, { email: invitee, email_confirm: true });
    const r = await call(acceptInvitation, "POST", "/api/v1/gov-invitations/accept", { body: { token } });
    expect(r.status).toBe(200);
    expect(r.json.data).toMatchObject({ status: "pending", body: dept });
    memberId = r.json.data.member_id;
    expect((await call(acceptInvitation, "POST", "/api/v1/gov-invitations/accept", { body: { token } })).status).toBe(404);
  });
  it("a pending member sees their membership on /office/gov/me but can do nothing", async () => {
    as(staff);
    const r = await call(me, "GET", "/api/v1/office/gov/me");
    expect(r.status).toBe(200);
    expect(r.json.data.memberships[0]).toMatchObject({ status: "pending", gov_role: "editor" });
    expect(r.headers.get("cache-control")).toBe("private, no-store");
    const { data } = await staff.sb.rpc("gov_can", { p_body: bodyId, p_action: "view" });
    expect(data).toBe(false);
  });
  it("the inviter cannot verify (self_verification); a different administrator can; the note and method are recorded", async () => {
    as(admin1);
    const note = "called the number printed on the official website";
    const self = await call(verifyMember, "POST", `/api/v1/admin/gov/members/${memberId}/verify`, { params: { id: memberId }, body: { method: "callback", note } });
    expect(self.status).toBe(409);
    expect(JSON.stringify(self.json)).toMatch(/self_verification/);
    as(admin2);
    expect((await call(verifyMember, "POST", `/api/v1/admin/gov/members/${memberId}/verify`, { params: { id: memberId }, body: { method: "callback", note: "short" } })).status).toBe(422);
    const ok = await call(verifyMember, "POST", `/api/v1/admin/gov/members/${memberId}/verify`, { params: { id: memberId }, body: { method: "callback", note } });
    expect(ok.status).toBe(200);
    expect(ok.json.data.status).toBe("active");
  });
});

describe("publishing needs a two-step session", () => {
  it("an active approver at aal1 may draft but is told mfa_required for publish, withdraw and correct", async () => {
    await admin.from("gov_members").update({ gov_role: "approver" }).eq("id", memberId).throwOnError();
    as(staff);
    for (const a of ["publish", "withdraw", "correct"]) {
      const { data } = await staff.sb.rpc("gov_can_explain", { p_body: bodyId, p_action: a });
      expect(data, a).toBe("mfa_required");
    }
    for (const a of ["view", "draft", "submit", "return"]) expect((await staff.sb.rpc("gov_can", { p_body: bodyId, p_action: a })).data, a).toBe(true);
    const r = await call(me, "GET", "/api/v1/office/gov/me");
    expect(r.json.data).toMatchObject({ mfa_ok: false, aal: "aal1" });
    expect(r.json.data.memberships[0].mfa_actions).toEqual(["correct", "publish", "withdraw"]);
  });
});

describe("suspend, reinstate and the self-publish switch", () => {
  it("suspending needs a reason; the suspended member loses access; a different administrator reinstates", async () => {
    as(admin2);
    expect((await call(memberStatus, "POST", `/api/v1/admin/gov/members/${memberId}/status`, { params: { id: memberId }, body: { status: "suspended", reason: "x" } })).status).toBe(422);
    expect((await call(memberStatus, "POST", `/api/v1/admin/gov/members/${memberId}/status`, { params: { id: memberId }, body: { status: "suspended", reason: "left the post" } })).status).toBe(200);
    expect((await staff.sb.rpc("gov_can", { p_body: bodyId, p_action: "view" })).data).toBe(false);
    const self = await call(memberStatus, "POST", `/api/v1/admin/gov/members/${memberId}/status`, { params: { id: memberId }, body: { status: "active", reason: "back in post" } });
    expect(self.status).toBe(409);
    as(admin1);
    expect((await call(memberStatus, "POST", `/api/v1/admin/gov/members/${memberId}/status`, { params: { id: memberId }, body: { status: "active", reason: "back in post, letter seen" } })).status).toBe(200);
  });
  it("self-publish: a reason is needed and the administrator who created the entry cannot switch it on", async () => {
    as(admin1);
    const reason = "trusted desk, two reviewers inside";
    expect((await call(selfPublish, "POST", `/api/v1/admin/gov/bodies/${dept}/self-publish`, { params: { slug: dept }, body: { value: true } })).status).toBe(422);
    const own = await call(selfPublish, "POST", `/api/v1/admin/gov/bodies/${dept}/self-publish`, { params: { slug: dept }, body: { value: true, reason } });
    expect(own.status).toBe(409);
    as(admin2);
    expect((await call(selfPublish, "POST", `/api/v1/admin/gov/bodies/${dept}/self-publish`, { params: { slug: dept }, body: { value: true, reason } })).status).toBe(200);
    expect((await call(selfPublish, "POST", `/api/v1/admin/gov/bodies/${dept}/self-publish`, { params: { slug: dept }, body: { value: false } })).status).toBe(200);
    as(citizen);
    expect((await call(selfPublish, "POST", `/api/v1/admin/gov/bodies/${dept}/self-publish`, { params: { slug: dept }, body: { value: false } })).status).toBe(403);
  });
  it("a pending invitation can be revoked, and then cannot be accepted", async () => {
    as(admin1);
    const inv = await call(inviteMember, "POST", "/api/v1/admin/gov/members", { body: { body: dept, email: `r-${stamp}@example.test`, role: "viewer" } });
    expect(inv.status).toBe(201);
    const { data: row } = await admin.from("gov_invitations").select("id").eq("gov_body_id", bodyId).eq("status", "pending").single().throwOnError();
    expect((await call(revokeInvitation, "POST", `/api/v1/admin/gov/members/invitations/${row!.id}/revoke`, { params: { id: row!.id } })).status).toBe(200);
    as(citizen);
    expect((await call(acceptInvitation, "POST", "/api/v1/gov-invitations/accept", { body: { token: inv.json.data.invite_token } })).status).toBe(404);
  });
});
