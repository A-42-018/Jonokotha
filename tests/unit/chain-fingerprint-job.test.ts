import { describe, expect, it } from "vitest";
import { recordMissingFingerprints } from "@/lib/audit/chain";

// A fake client: `latest` is the newest recorded day (or null); rpc records which days were asked for.
function fake(latest: string | null) {
  const asked: string[] = [];
  const sb = {
    from: () => ({ select: () => ({ order: () => ({ limit: () => ({ maybeSingle: async () => ({ data: latest ? { day: latest } : null, error: null }) }) }) }) }),
    rpc: async (_n: string, a: { p_day: string }) => { asked.push(a.p_day); return { data: { day: a.p_day, case_count: 1, event_count: 2, fingerprint: "f" + a.p_day }, error: null }; },
  };
  return { sb: sb as never, asked };
}
const now = new Date("2026-12-12T03:52:00Z");

describe("fingerprint job", () => {
  it("records yesterday when nothing exists yet", async () => {
    const f = fake(null); const r = await recordMissingFingerprints(f.sb, now);
    expect(f.asked).toEqual(["2026-12-11"]); expect(r.skipped).toBe(0);
  });
  it("records only yesterday when up to date, which the database answers without writing", async () => {
    const f = fake("2026-12-11"); await recordMissingFingerprints(f.sb, now);
    expect(f.asked).toEqual(["2026-12-11"]);
  });
  it("fills the days missed while the host was off, oldest first", async () => {
    const f = fake("2026-12-07"); const r = await recordMissingFingerprints(f.sb, now);
    expect(f.asked).toEqual(["2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"]);
    expect(r.recorded).toHaveLength(4);
  });
  it("caps one call and reports what it left", async () => {
    const f = fake("2026-10-01"); const r = await recordMissingFingerprints(f.sb, now, 3);
    expect(f.asked).toEqual(["2026-12-09", "2026-12-10", "2026-12-11"]);
    expect(r.skipped).toBeGreaterThan(0);
  });
  it("stops and throws when the database refuses", async () => {
    const sb = { from: (fake(null).sb as unknown as { from: unknown }).from, rpc: async () => ({ data: null, error: { code: "JK003" } }) } as never;
    await expect(recordMissingFingerprints(sb, now)).rejects.toBeTruthy();
  });
});
