import { describe, expect, it } from "vitest";
import { canOpen, doorFor, homeRoles, inviteTokenFrom, landingUrl, resolveLanding, type Who } from "@/lib/landing";

const citizen: Who = { platformRole: "citizen", offices: [] };
const manager: Who = { platformRole: "staff", offices: ["office_manager"] };
const officer: Who = { platformRole: "staff", offices: ["case_officer"] };
const mp: Who = { platformRole: "staff", offices: ["mp"] };
const liaison: Who = { platformRole: "staff", offices: ["agency_liaison"] };
const moderator: Who = { platformRole: "moderator", offices: [] };
const admin: Who = { platformRole: "admin", offices: [] };

describe("landing after sign-in", () => {
  it("sends each role to its own home", () => {
    const go = (w: Who) => resolveLanding(w);
    expect(go(citizen)).toEqual({ kind: "go", to: "/me" });
    expect(go(manager)).toEqual({ kind: "go", to: "/office" });
    expect(go(officer)).toEqual({ kind: "go", to: "/office/mine" });
    expect(go(mp)).toEqual({ kind: "go", to: "/office" });
    expect(go(liaison)).toEqual({ kind: "go", to: "/office/agency" });
    expect(go(moderator)).toEqual({ kind: "go", to: "/admin/moderation" });
    expect(go(admin)).toEqual({ kind: "go", to: "/admin" });
  });

  it("offers a choice only to a person with more than one distinct home", () => {
    const both: Who = { platformRole: "staff", offices: ["mp", "office_manager"] };
    expect(resolveLanding(both)).toEqual({ kind: "go", to: "/office" }); // same home, one choice
    const two: Who = { platformRole: "staff", offices: ["case_officer", "agency_liaison"] };
    expect(resolveLanding(two)).toEqual({ kind: "choose", options: [{ role: "case_officer", to: "/office/mine" }, { role: "agency_liaison", to: "/office/agency" }] });
    const adminOffice: Who = { platformRole: "admin", offices: ["office_manager"] };
    expect(resolveLanding(adminOffice)).toMatchObject({ kind: "choose", options: [{ role: "admin" }, { role: "office_manager" }] });
  });

  it("honours a chosen role only when the account holds it", () => {
    const two: Who = { platformRole: "staff", offices: ["case_officer", "agency_liaison"] };
    expect(resolveLanding(two, null, "agency_liaison")).toEqual({ kind: "go", to: "/office/agency" });
    expect(resolveLanding(two, null, "admin")).toMatchObject({ kind: "choose" });
    expect(resolveLanding(citizen, null, "admin")).toEqual({ kind: "go", to: "/me" });
    expect(resolveLanding(moderator, null, "mp")).toEqual({ kind: "go", to: "/admin/moderation" });
  });

  it("keeps ?next= when the role can open it", () => {
    expect(resolveLanding(manager, "/office/staff")).toEqual({ kind: "go", to: "/office/staff" });
    expect(resolveLanding(admin, "/admin/audit?x=1")).toEqual({ kind: "go", to: "/admin/audit?x=1" });
    expect(resolveLanding(moderator, "/admin/moderation")).toEqual({ kind: "go", to: "/admin/moderation" });
    expect(resolveLanding(citizen, "/ideas")).toEqual({ kind: "go", to: "/ideas" });
    expect(resolveLanding(citizen, "/report")).toEqual({ kind: "go", to: "/report" }); // back to the report draft after "sign in to send"
    expect(resolveLanding(manager, "/report")).toEqual({ kind: "go", to: "/report" });
    expect(resolveLanding(citizen, "/reset-password")).toEqual({ kind: "go", to: "/reset-password" });
  });

  it("never sends a role to a page it cannot open", () => {
    expect(resolveLanding(citizen, "/office")).toEqual({ kind: "go", to: "/me" });
    expect(resolveLanding(citizen, "/admin")).toEqual({ kind: "go", to: "/me" });
    expect(resolveLanding(manager, "/admin")).toEqual({ kind: "go", to: "/office" });
    expect(resolveLanding(moderator, "/office")).toEqual({ kind: "go", to: "/admin/moderation" }); // the empty /office of the tester report
    expect(resolveLanding(moderator, "/admin/gov")).toEqual({ kind: "go", to: "/admin/moderation" });
    expect(resolveLanding({ platformRole: "staff", offices: [] }, "/office")).toEqual({ kind: "go", to: "/me" });
    expect(canOpen(admin, "/office")).toBe(true);
  });

  it("ignores unsafe or pointless destinations", () => {
    for (const bad of ["//evil.example", "https://evil.example", "/\\evil", "", null, undefined, "/login", "/login?next=/office", "/auth/landing", "/"]) {
      expect(resolveLanding(manager, bad)).toEqual({ kind: "go", to: "/office" });
    }
  });

  it("lists working roles from the database facts, highest first", () => {
    expect(homeRoles(citizen)).toEqual([]);
    expect(homeRoles({ platformRole: "staff", offices: ["case_officer", "mp"] })).toEqual(["mp", "case_officer"]);
    // An office membership on a citizen or moderator account gives no office home.
    expect(homeRoles({ platformRole: "citizen", offices: ["mp"] })).toEqual([]);
    expect(homeRoles({ platformRole: "moderator", offices: ["mp"] })).toEqual(["moderator"]);
  });

  it("builds the address the forms use", () => {
    expect(landingUrl()).toBe("/auth/landing");
    expect(landingUrl("/report")).toBe("/auth/landing?next=%2Freport"); // "sign in to send" returns to the draft
    expect(landingUrl("//x.y")).toBe("/auth/landing");
    expect(landingUrl("/office/staff")).toBe("/auth/landing?next=%2Foffice%2Fstaff");
  });
});

describe("login doors", () => {
  it("opens the door a deep link points at, else the one asked for, else the citizen door", () => {
    expect(doorFor(undefined, "")).toBe("citizen");
    expect(doorFor(undefined, "/office/staff")).toBe("office");
    expect(doorFor(undefined, "/admin")).toBe("platform");
    expect(doorFor(undefined, "/administrator")).toBe("citizen");
    expect(doorFor("platform", "/office")).toBe("platform");
    expect(doorFor("owner", "/admin")).toBe("platform"); // an unknown door name is ignored
    expect(doorFor(["office"], "")).toBe("citizen");
  });
  it("finds the 48-character invitation code in a pasted link or code", () => {
    const tok = "ab12".repeat(12);
    expect(inviteTokenFrom(tok)).toBe(tok);
    expect(inviteTokenFrom(` https://jonokotha.example/invite?token=${tok.toUpperCase()}\n`)).toBe(tok);
    expect(inviteTokenFrom(`/join/${tok}`)).toBe(tok);
    expect(inviteTokenFrom(`${tok}0`)).toBeNull(); // 49 characters is not a code
    expect(inviteTokenFrom("hello")).toBeNull();
    expect(inviteTokenFrom("")).toBeNull();
  });
});
