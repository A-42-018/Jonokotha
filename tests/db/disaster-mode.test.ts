import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, addMember, attempt, createConstituency, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

/** P5-7: flood and cyclone mode (0161). Needs the local database. */
async function office(c: Client) {
  const id = await createConstituency(c);
  const manager = await createUser(c, "staff");
  await addMember(c, manager, id, "office_manager");
  return { key: await scalar<string>(c, "select key from constituencies where id = $1", [id]), manager };
}
const shown = (c: Client, key: string) => scalar<number>(c, "select count(*)::int from public_disaster_modes where constituency_key = $1", [key]);
const ON = "select set_disaster_mode($1, $2, $3, $4)";

describe("flood and cyclone mode (0161)", () => {
  it("an office switches it on and off for its own area, with one open mode at a time", () => withClient((c) => tx(c, async () => {
    const o = await office(c);
    await actAs(c, o.manager);
    await c.query(ON, [o.key, "flood", "Shelter open at the school", 3]);
    await c.query(ON, [o.key, "cyclone", null, 7]);
    await actAs(c, null);
    expect(await scalar<string>(c, "select string_agg(kind, ',') from public_disaster_modes where constituency_key = $1", [o.key])).toBe("cyclone");
    await actAs(c, o.manager);
    await c.query("select end_disaster_mode($1)", [o.key]);
    expect(await shown(c, o.key)).toBe(0);
    await actAsOwner(c);
  })));

  it("turns itself off when the time is up", () => withClient((c) => tx(c, async () => {
    const o = await office(c);
    await actAs(c, o.manager);
    await c.query(ON, [o.key, "flood", null, 1]);
    await actAsOwner(c);
    await c.query("update disaster_modes set ends_at = now() - interval '1 minute'");
    expect(await shown(c, o.key)).toBe(0);
  })));

  it("refuses a citizen, another area's office, a signed-out caller and a mode without a sensible end", () => withClient((c) => tx(c, async () => {
    const o = await office(c), other = await office(c);
    for (const who of [await createUser(c), other.manager, null]) {
      await actAs(c, who);
      expect((await attempt(c, ON, [o.key, "flood", null, 3])).ok).toBe(false);
      await actAsOwner(c);
    }
    await actAs(c, o.manager);
    expect((await attempt(c, ON, [o.key, "flood", null, 15])).ok).toBe(false);
    expect((await attempt(c, ON, [o.key, "earthquake", null, 3])).ok).toBe(false);
    expect(await shown(c, o.key)).toBe(0);
    await actAsOwner(c);
  })));
});
