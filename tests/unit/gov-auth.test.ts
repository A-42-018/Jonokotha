import { describe, expect, it } from "vitest";
import { actorFromRows, GOV_ACTIONS, GOV_PERMISSIONS, GOV_ROLES, govCan, govCheck, mfaOk, mfaRequired, type Actor } from "@/lib/auth";

const B = "body-a", OTHER = "body-b";
const staff = (over: Partial<Actor> = {}): Actor => ({ id: "u1", role: "staff", aal: "aal1", offices: [], gov: [{ bodyId: B, bodySlug: "a", govRole: "approver" }], ...over });

describe("publisher permission matrix (mirror of gov_permissions, migration 0303)", () => {
  it("lists every role and only known actions", () => {
    expect(Object.keys(GOV_PERMISSIONS).sort()).toEqual([...GOV_ROLES].sort());
    for (const r of GOV_ROLES) for (const a of Object.keys(GOV_PERMISSIONS[r])) expect(GOV_ACTIONS).toContain(a);
  });
  it("viewers only read, editors draft and submit, approvers also return, publish, withdraw and correct", () => {
    expect(Object.keys(GOV_PERMISSIONS.viewer).sort()).toEqual(["view", "view_stats"]);
    expect(Object.keys(GOV_PERMISSIONS.editor).sort()).toEqual(["draft", "submit", "view", "view_stats"]);
    expect(Object.keys(GOV_PERMISSIONS.approver).sort()).toEqual(["correct", "draft", "return", "submit", "view", "view_stats", "withdraw", "publish"].sort());
  });
  it("publish, withdraw and correct need the second step; nothing else does", () => {
    for (const r of GOV_ROLES) for (const [a, rule] of Object.entries(GOV_PERMISSIONS[r])) expect(rule!.needsMfa).toBe(["publish", "withdraw", "correct"].includes(a));
  });
});

describe("govCheck()", () => {
  it("refuses signed-out users, citizens and moderators", () => {
    expect(govCheck(null, B, "view")).toBe("no_permission");
    expect(govCheck(staff({ role: "citizen" }), B, "view")).toBe("no_permission");
    expect(govCheck(staff({ role: "moderator" }), B, "view")).toBe("no_permission");
  });
  it("scopes a member to their own body, with no inheritance", () => {
    expect(govCheck(staff(), B, "draft")).toBe("ok");
    expect(govCheck(staff(), OTHER, "draft")).toBe("no_permission");
    expect(govCheck(staff({ gov: [] }), B, "view")).toBe("no_permission");
    expect(govCheck(staff({ gov: undefined }), B, "view")).toBe("no_permission");
  });
  it("holds back by role", () => {
    const ed = staff({ gov: [{ bodyId: B, bodySlug: "a", govRole: "editor" }] });
    expect(govCan(ed, B, "submit")).toBe(true);
    expect(govCan(ed, B, "publish")).toBe(false);
    const vw = staff({ gov: [{ bodyId: B, bodySlug: "a", govRole: "viewer" }] });
    expect(govCan(vw, B, "view")).toBe(true);
    expect(govCan(vw, B, "draft")).toBe(false);
  });
  it("asks for the second step on publish, withdraw and correct, and accepts an aal2 session", () => {
    for (const a of ["publish", "withdraw", "correct"] as const) {
      expect(govCheck(staff(), B, a)).toBe("mfa_required");
      expect(govCheck(staff({ aal: "aal2" }), B, a)).toBe("ok");
    }
    expect(govCheck(staff(), B, "return")).toBe("ok");
    expect(govCheck(staff(), B, "publish", false)).toBe("ok");
  });
  it("an administrator may look but never post as a body", () => {
    const adm = staff({ role: "admin", gov: undefined, aal: "aal2" });
    expect(govCheck(adm, B, "view")).toBe("ok");
    expect(govCheck(adm, B, "view_stats")).toBe("ok");
    for (const a of ["draft", "submit", "return", "publish", "withdraw", "correct"] as const) expect(govCheck(adm, B, a)).toBe("no_permission");
  });
});

describe("MFA for publishers", () => {
  it("an active publisher counts for the enforce_mfa rule; an ordinary staff member does not", () => {
    expect(mfaRequired(staff())).toBe(true);
    expect(mfaRequired(staff({ gov: [] }))).toBe(false);
    expect(mfaOk(staff(), true)).toBe(false);
    expect(mfaOk(staff({ aal: "aal2" }), true)).toBe(true);
    expect(mfaOk(staff(), false)).toBe(true);
  });
});

describe("actorFromRows() with publisher memberships", () => {
  const rows = (gov: unknown[], role = "staff") => ({ profile: { role, account_status: "active" }, members: [], gov: gov as never });
  it("keeps active memberships whose body could be read, with the slug", () => {
    const a = actorFromRows("u", "aal1", rows([{ gov_body_id: B, gov_role: "editor", gov_bodies: { slug: "a" } }]))!;
    expect(a.gov).toEqual([{ bodyId: B, bodySlug: "a", govRole: "editor" }]);
  });
  it("leaves out a row without a readable body, an unknown role, or a non-staff account", () => {
    expect(actorFromRows("u", "aal1", rows([{ gov_body_id: B, gov_role: "editor", gov_bodies: null }]))!.gov).toBeUndefined();
    expect(actorFromRows("u", "aal1", rows([{ gov_body_id: B, gov_role: "owner", gov_bodies: { slug: "a" } }]))!.gov).toBeUndefined();
    expect(actorFromRows("u", "aal1", rows([{ gov_body_id: B, gov_role: "editor", gov_bodies: { slug: "a" } }], "citizen"))!.gov).toBeUndefined();
  });
  it("still works for callers that pass no publisher rows", () => {
    expect(actorFromRows("u", "aal1", { profile: { role: "staff", account_status: "active" }, members: [] })!.gov).toBeUndefined();
  });
});
