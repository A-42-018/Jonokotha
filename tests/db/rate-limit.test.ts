import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { actAs, actAsOwner, attempt, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

/** SEC-1: the shared per-address limit (0148). */
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const take = "select consume_ip_rate_limit($1, $2, 2, 3600)";
type Answer = { allowed: boolean; retry_after: number };

describe("shared rate limit (0148)", () => {
  it("lets through up to the limit, then refuses, counting each address and scope apart", () => withClient((c) => tx(c, async () => {
    await c.query("set local role service_role");
    const a = hash("one"), b = hash("two");
    const ask = async (scope: string, key: string) => (await scalar<Answer>(c, take, [scope, key])).allowed;
    expect([await ask("api", a), await ask("api", a), await ask("api", a)]).toEqual([true, true, false]);
    expect(await ask("api", b)).toBe(true);
    expect(await ask("mcp", a)).toBe(true);
    const last = await scalar<Answer>(c, take, ["api", a]);
    expect(last.retry_after).toBeGreaterThan(0);
    expect(last.retry_after).toBeLessThanOrEqual(3600);
  })));

  it("cannot be called or read by visitors or signed-in people, and refuses a plain address", () => withClient((c) => tx(c, async () => {
    const citizen = await createUser(c);
    for (const who of [null, citizen]) {
      await actAs(c, who);
      expect((await attempt(c, take, ["api", hash("x")])).ok).toBe(false);
      expect((await attempt(c, "select * from ip_rate_limits")).ok).toBe(false);
    }
    await actAsOwner(c);
    await c.query("set local role service_role");
    expect((await attempt(c, take, ["api", "203.0.113.7"])).ok).toBe(false);
  })));
});
