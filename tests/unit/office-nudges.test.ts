import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { HANDLERS } from "@/lib/jobs";
import { kindOf, noticeHref } from "@/lib/notifications-api";

const sql = readFileSync("supabase/migrations/0315_office_nudges.sql", "utf8");

describe("nudge sender (migration 0315)", () => {
  it("is in-app only: it writes notifications and never a delivery row, email or push", () => {
    const code = sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
    expect(code).toMatch(/insert into notifications/);
    expect(code).not.toMatch(/notification_deliveries|notify_user|push_subscriptions|email/i);
  });
  it("only the service role may call it, and a second run cannot send twice", () => {
    expect(sql).toMatch(/revoke all on function send_office_nudges\(integer\) from public, anon, authenticated;/);
    expect(sql).toMatch(/grant execute on function send_office_nudges\(integer\) to service_role;/);
    expect(sql).toMatch(/on conflict \(user_id, dedupe_key\) where dedupe_key is not null do nothing/);
  });
  it("skips sample reports and reports whose clock is paused", () => {
    expect(sql).toMatch(/not coalesce\(i\.is_demo, false\)/);
    expect(sql).toMatch(/issue_sla_pauses/);
  });
  it("puts no report text in the notification", () => {
    expect(sql).not.toMatch(/i\.title|i\.description|i\.body/);
  });
});

describe("the nudge in the app", () => {
  it("the daily job runs the sender, and an old database without it is skipped, not an error", async () => {
    const rpc = vi.fn(async (fn: string) => (fn === "send_office_nudges" ? { data: null, error: { code: "PGRST202" } } : { data: 0, error: null }));
    const r = (await HANDLERS.poll_maintenance({ rpc } as never, {} as never)) as Record<string, unknown>;
    expect(rpc).toHaveBeenCalledWith("send_office_nudges");
    expect(r.office_nudges).toBe(0);
  });
  it("a real error from the sender is not hidden", async () => {
    const rpc = vi.fn(async (fn: string) => (fn === "send_office_nudges" ? { data: null, error: { code: "XX000", message: "boom" } } : { data: 0, error: null }));
    await expect(HANDLERS.poll_maintenance({ rpc } as never, {} as never)).rejects.toBeTruthy();
  });
  it("the notification opens the office queue", () => {
    expect(noticeHref({ type: "sla_nudge", ref: "JK-1" })).toBe("/office");
    expect(kindOf("sla_nudge")).toBe("status");
  });
});
