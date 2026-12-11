import { describe, expect, it } from "vitest";
import { govBodyFor } from "@/lib/gov-page";

const ms = [{ bodyId: "1", bodySlug: "a", govRole: "editor" as const }, { bodyId: "2", bodySlug: "b", govRole: "approver" as const }];
describe("govBodyFor", () => {
  it("is null without a membership", () => expect(govBodyFor([], "a")).toBeNull());
  it("picks the wanted body among the account's own", () => expect(govBodyFor(ms, "b")?.bodyId).toBe("2"));
  it("never takes a body the account does not belong to: an unknown slug falls back to the first", () => {
    expect(govBodyFor(ms, "someone-elses")?.bodyId).toBe("1");
    expect(govBodyFor(ms)?.bodyId).toBe("1");
  });
});
