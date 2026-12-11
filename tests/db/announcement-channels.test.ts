import { describe, expect, it } from "vitest";
import type { Client } from "pg";
import { actAs, actAsOwner, addMember, attempt, createConstituency, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

/** BM-6: announcements by SMS and WhatsApp (0147). Needs the local database. */
let phone = 0;
async function follower(c: Client, area: string, o: { sms?: boolean; optIn?: boolean; linked?: boolean } = {}) {
  const u = await createUser(c);
  await c.query("insert into follows (user_id, target_type, constituency_id) values ($1, 'area', $2)", [u, area]);
  await c.query(`insert into user_preferences (user_id, announcement_opt_in, channels) values ($1, $2, $3)
                 on conflict (user_id) do update set announcement_opt_in = excluded.announcement_opt_in, channels = excluded.channels`,
    [u, o.optIn ?? true, JSON.stringify({ in_app: true, sms: o.sms ?? true })]);
  if (o.linked ?? true) {
    await c.query("insert into channel_links (user_id, channel, address, address_hash, status) values ($1, 'sms', $2, $3, 'active')", [u, `+88017000${String(10000 + phone)}`, `hash-${phone++}`]);
  }
  return u;
}
async function office(c: Client) {
  const id = await createConstituency(c);
  await c.query("update constituencies set is_demo = false where id = $1", [id]);
  const manager = await createUser(c, "staff");
  await addMember(c, manager, id, "office_manager");
  return { id, key: await scalar<string>(c, "select key from constituencies where id = $1", [id]), manager };
}
const queued = (c: Client, user: string) => scalar<number>(c, "select count(*)::int from notification_deliveries where user_id = $1 and channel = 'sms'", [user]);
const SEND = "select save_announcement_channels($1, 'Water supply notice', 'The water supply will stop on Friday morning.', $2, $3) r";

describe("announcement channels (0147)", () => {
  it("sends by SMS only to followers who asked for announcements, switched SMS on and confirmed a number", () => withClient((c) => tx(c, async () => {
    const o = await office(c);
    const yes = await follower(c, o.id), noSms = await follower(c, o.id, { sms: false }), noOptIn = await follower(c, o.id, { optIn: false }), noNumber = await follower(c, o.id, { linked: false });
    await actAs(c, o.manager);
    const r = await scalar<{ ref: string; status: string; channels: string[] }>(c, SEND, [o.key, true, ["sms", "sms"]]);
    expect(r).toMatchObject({ status: "published", channels: ["sms"] });
    await actAsOwner(c);
    expect(await queued(c, yes)).toBe(1);
    for (const u of [noSms, noOptIn, noNumber]) expect(await queued(c, u)).toBe(0);
    expect(await scalar(c, "select data ->> 'headline' from notifications where user_id = $1", [yes])).toBe("Water supply notice");
  })));

  it("an announcement saved the old way, or with no channel chosen, sends no SMS; a draft sends when it is published", () => withClient((c) => tx(c, async () => {
    const o = await office(c);
    const u = await follower(c, o.id);
    await actAs(c, o.manager);
    await c.query("select save_announcement($1, 'Office hours', 'The office is open from nine to five.', true)", [o.key]);
    const draft = await scalar<{ ref: string }>(c, SEND, [o.key, false, ["sms"]]);
    await actAsOwner(c);
    expect(await queued(c, u)).toBe(0);
    await actAs(c, o.manager);
    await c.query("select set_announcement_status($1, 'published')", [draft.ref]);
    await c.query("select save_announcement($1, 'Office closed', 'The office is closed on the holiday.', true)", [o.key]);
    await actAsOwner(c);
    expect(await queued(c, u)).toBe(1);
  })));

  it("only someone who may publish for the office can use it, and only the two channels exist", () => withClient((c) => tx(c, async () => {
    const o = await office(c), elsewhere = await office(c);
    await actAs(c, elsewhere.manager);
    expect((await attempt(c, SEND, [o.key, true, ["sms"]])).ok).toBe(false);
    expect((await attempt(c, "select announcement_reach($1)", [o.key])).ok).toBe(false);
    await actAs(c, o.manager);
    expect((await attempt(c, SEND, [o.key, true, ["email"]])).ok).toBe(false);
  })));

  it("tells the office how many people SMS would reach only when it is five or more", () => withClient((c) => tx(c, async () => {
    const o = await office(c);
    for (let i = 0; i < 4; i++) await follower(c, o.id);
    await actAs(c, o.manager);
    expect(await scalar(c, "select announcement_reach($1)", [o.key])).toEqual({ sms: null, whatsapp: null });
    await actAsOwner(c);
    await follower(c, o.id);
    await actAs(c, o.manager);
    expect(await scalar(c, "select announcement_reach($1)", [o.key])).toEqual({ sms: 5, whatsapp: null });
  })));

  it("counts announcement and area-alert messages on the office's usage statement", () => withClient((c) => tx(c, async () => {
    const o = await office(c);
    await actAs(c, o.manager);
    const a = await scalar<{ ref: string }>(c, SEND, [o.key, true, ["sms"]]);
    await actAsOwner(c);
    await c.query("insert into channel_messages (channel, direction, status, segments, issue_ref) values ('sms', 'out', 'sent', 2, $1), ('sms', 'out', 'sent', 1, $2), ('sms', 'out', 'sent', 7, 'area:somewhere-else')", [a.ref, `area:${o.key}`]);
    await actAs(c, o.manager);
    const s = await scalar<{ usage: { sms: { segments: number } } }>(c, "select office_statement($1, current_date)", [o.key]);
    expect(s.usage.sms.segments).toBe(3);
  })));
});
