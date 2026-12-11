import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import type { Ctx } from "@/lib/api";
import {
  areaEventsIcs, buildIcs, EVENT_KINDS, getMpWorks, icsEscape, icsFold, listAreaEvents, officeCreateEvent, officeEditEvent, officeEventStatus, updateProjectLinks, WORK_KINDS,
} from "@/lib/mp-works";
import { getProject, listProjects } from "@/lib/reps-projects";
import { EVENT_KINDS as CLIENT_EVENT_KINDS, WORK_KINDS as CLIENT_WORK_KINDS } from "@/lib/mp-works-api";

type Call = [string, unknown];
/** A fake client. rpc answers from a table; `from(...)` returns a chain that records every filter and resolves to `rows`. */
function ctx(o: { rpc?: Record<string, unknown>; err?: Record<string, { code: string; details?: string; message?: string }>; params?: Record<string, string>; body?: unknown; query?: string; rows?: unknown[] } = {}) {
  const calls: Call[] = [];
  const chain = (table: string) => {
    const rec: Call[] = [];
    const proxy: Record<string, unknown> = new Proxy({}, {
      get: (_t, name: string) => {
        if (name === "then") return (res: (v: unknown) => void) => res({ data: o.rows ?? [], error: null });
        return (...args: unknown[]) => { rec.push([name, args]); calls.push([`${table}.${name}`, args]); return proxy; };
      },
    });
    return proxy;
  };
  const sb = {
    rpc: async (fn: string, args: unknown) => { calls.push([fn, args]); if (o.err?.[fn]) return { data: null, error: o.err[fn] }; return { data: o.rpc && fn in o.rpc ? o.rpc[fn] : {}, error: null }; },
    from: (t: string) => ({ select: (...a: unknown[]) => { calls.push([`${t}.select`, a]); return chain(t); } }),
  };
  const c = { sb, url: new URL(`http://x.test/api/v1/x${o.query ?? ""}`), params: o.params ?? {}, actor: { id: "me", role: "staff", aal: "aal1", offices: [] }, body: o.body } as unknown as Ctx;
  return { c, calls };
}
const when = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const NEW = { constituency: "dhaka-1", kind: "inauguration", title: "Opening of the market road", starts_at: when(10) };

describe("kind lists", () => {
  test("the browser lists equal the server lists", () => {
    expect([...CLIENT_EVENT_KINDS]).toEqual([...EVENT_KINDS]);
    expect([...CLIENT_WORK_KINDS]).toEqual([...WORK_KINDS]);
  });
  test("both equal the check constraints of migration 0306 (so a new kind cannot be added in one place only)", () => {
    const sql = readFileSync(join(__dirname, "../../supabase/migrations/0306_mp_works.sql"), "utf8");
    const list = (re: RegExp) => [...(sql.match(re)?.[1] ?? "").matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
    expect(list(/kind text not null check \(kind in \(([^)]*)\)\)/)).toEqual([...EVENT_KINDS]);
    expect(list(/work_kind in\s*\(([^)]*)\)\)/)).toEqual([...WORK_KINDS]);
  });
});

describe("iCalendar text (RFC 5545)", () => {
  test("backslash, semicolon, comma and every kind of line break are escaped", () => {
    expect(icsEscape("a\\b;c,d\ne\r\nf\rg")).toBe("a\\\\b\\;c\\,d\\ne\\nf\\ng");
  });
  test("a short line is left alone; a long one is folded at 75 octets with CRLF and one space, never inside a multi-byte character", () => {
    expect(icsFold("SUMMARY:short")).toBe("SUMMARY:short");
    const line = "SUMMARY:" + "বাজার সড়ক উদ্বোধন ".repeat(12);
    const folded = icsFold(line);
    const parts = folded.split("\r\n");
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(new TextEncoder().encode(p).length).toBeLessThanOrEqual(75);
    expect(parts.slice(1).every((p) => p.startsWith(" "))).toBe(true);
    expect(parts[0] + parts.slice(1).map((p) => p.slice(1)).join("")).toBe(line);   // unfolding gives the original back
    expect(folded).not.toContain("�");
  });
  test("a calendar has CRLF endings, UTC times, an escaped summary, a place and the cancelled status", () => {
    const ics = buildIcs([
      { ref: "EV-2027-1", title: "Public hearing, drain; budget", description: "Line one\nLine two", starts_at: "2027-01-15T04:30:00.000Z", ends_at: "2027-01-15T06:00:00Z", venue_text: "Union hall", status: "published", updated_at: "2027-01-01T00:00:00Z" },
      { ref: "EV-2027-2", title: "Camp", description: null, starts_at: "2027-02-01T03:00:00Z", ends_at: null, venue_text: null, status: "cancelled", cancel_reason: "Rain", source_url: "https://example.org/n" },
    ], new Date("2027-01-02T00:00:00Z"));
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    expect(ics).toContain("UID:EV-2027-1@jonokotha");
    expect(ics).toContain("DTSTART:20270115T043000Z");
    expect(ics).toContain("DTEND:20270115T060000Z");
    expect(ics).toContain("SUMMARY:Public hearing\\, drain\\; budget");
    expect(ics).toContain("DESCRIPTION:Line one\\nLine two");
    expect(ics).toContain("LOCATION:Union hall");
    expect(ics).toContain("STATUS:CONFIRMED");
    expect(ics).toContain("STATUS:CANCELLED");
    expect(ics).toContain("Cancelled: Rain");
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics.match(/END:VEVENT/g)).toHaveLength(2);
  });
  test("an empty list is still a valid calendar", () => {
    expect(buildIcs([])).toBe("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Jonokotha//Area events//EN\r\nCALSCALE:GREGORIAN\r\nMETHOD:PUBLISH\r\nEND:VCALENDAR\r\n");
  });
});

describe("public reads", () => {
  test("works: a malformed id or an unknown MP is a 404 and the answer is cacheable", async () => {
    await expect(getMpWorks(ctx({ params: { id: "nope" } }).c)).rejects.toMatchObject({ code: "not_found" });
    await expect(getMpWorks(ctx({ params: { id: "6f1b1c1e-8a3a-4a43-9d7c-2a4b9f0c1111" }, rpc: { public_mp_works: null } }).c)).rejects.toMatchObject({ code: "not_found" });
    const { c, calls } = ctx({ params: { id: "6f1b1c1e-8a3a-4a43-9d7c-2a4b9f0c1111" }, rpc: { public_mp_works: { ongoing: [] } } });
    const r = await getMpWorks(c);
    expect(calls[0]).toEqual(["public_mp_works", { p_rep: "6f1b1c1e-8a3a-4a43-9d7c-2a4b9f0c1111" }]);
    expect(r.headers?.["Cache-Control"]).toContain("max-age=60");
  });
  test("area events: the filters are applied and the draft columns are never selected", async () => {
    const { c, calls } = ctx({ query: "?constituency=dhaka-1&kind=camp&project=PR-2027-1&limit=5", rows: [{ ref: "EV-1", is_demo: true }] });
    const r = await listAreaEvents(c);
    const sel = calls.find(([n]) => n === "public_area_events.select")![1] as string[];
    expect(sel[0]).not.toMatch(/created_by|\bid\b/);
    const names = calls.map(([n]) => n);
    expect(names).toEqual(expect.arrayContaining(["public_area_events.eq", "public_area_events.gte", "public_area_events.limit"]));
    expect(calls.filter(([n]) => n === "public_area_events.eq").map(([, a]) => (a as string[])[0]).sort()).toEqual(["constituency_key", "kind", "project_ref"]);
    expect((r.data as { is_sample: boolean }[])[0].is_sample).toBe(true);
    expect((r.data as Record<string, unknown>[])[0]).not.toHaveProperty("is_demo");
  });
  test("area events: an unknown kind, a bad date or too large a limit is a 422", async () => {
    for (const query of ["?kind=rally", "?from=tomorrow", "?limit=500", "?constituency=Bad%20Key"]) await expect(listAreaEvents(ctx({ query }).c)).rejects.toMatchObject({ code: "validation_failed" });
  });
  test("calendar file: the raw body is text/calendar", async () => {
    const r = await areaEventsIcs(ctx({ rows: [{ ref: "EV-1", title: "A fine event", description: null, starts_at: "2027-01-15T04:30:00Z", ends_at: null, venue_text: null, status: "published" }] }).c);
    expect(r.raw?.contentType).toBe("text/calendar; charset=utf-8");
    expect(String(r.raw?.body)).toContain("UID:EV-1@jonokotha");
  });
});

describe("office: create, change, cancel", () => {
  test("create passes the area, the cleaned fields and the publish flag, and answers 201 without caching", async () => {
    const { c, calls } = ctx({ body: { ...NEW, publish: true, venue_text: "Market ground" }, rpc: { save_area_event: { ref: "EV-1", status: "published", approval_required: false } } });
    const r = await officeCreateEvent(c);
    expect(r.status).toBe(201); expect(r.headers?.["Cache-Control"]).toBe("private, no-store");
    const [fn, args] = calls[0] as [string, { p_constituency: string; p: Record<string, unknown>; p_publish: boolean }];
    expect(fn).toBe("save_area_event"); expect(args.p_constituency).toBe("dhaka-1"); expect(args.p_publish).toBe(true);
    expect(args.p).toMatchObject({ kind: "inauguration", title: NEW.title, venue_text: "Market ground" }); expect(args.p).not.toHaveProperty("constituency");
  });
  test("an extra field (such as status), a short title, an http source, an end before the start or an unknown kind is a 422 and nothing reaches the database", async () => {
    const bad: Record<string, unknown>[] = [{ ...NEW, status: "published" }, { ...NEW, title: "Hi" }, { ...NEW, source_url: "http://example.org" }, { ...NEW, ends_at: when(9) }, { ...NEW, kind: "rally" }, { ...NEW, starts_at: "tomorrow" }, { ...NEW, constituency: "Bad Key" }];
    for (const body of bad) {
      const { c, calls } = ctx({ body });
      await expect(officeCreateEvent(c), JSON.stringify(body)).rejects.toMatchObject({ code: "validation_failed" });
      expect(calls).toEqual([]);
    }
  });
  test("a phone number or an email in the title, description or venue is removed before it is sent", async () => {
    const { c, calls } = ctx({ body: { ...NEW, title: "Hearing, call 01712345678", description: "write to a@b.example", venue_text: "Hall 01812345678" }, rpc: { save_area_event: {} } });
    await officeCreateEvent(c);
    const p = (calls[0][1] as { p: Record<string, string> }).p;
    expect(p.title).not.toContain("01712345678"); expect(p.description).not.toContain("a@b.example"); expect(p.venue_text).not.toContain("01812345678");
  });
  test("change: the reference from the path is put into the payload; only the fields given are sent", async () => {
    const { c, calls } = ctx({ params: { id: "EV-2027-5" }, body: { constituency: "dhaka-1", venue_text: "Union hall" }, rpc: { save_area_event: { ref: "EV-2027-5", status: "published", approval_required: true } } });
    const r = await officeEditEvent(c);
    expect(r.data).toMatchObject({ approval_required: true });
    expect(calls[0][1]).toEqual({ p_constituency: "dhaka-1", p: { venue_text: "Union hall", ref: "EV-2027-5" }, p_publish: false });
  });
  test("change: a reference with odd characters is a 404", async () => {
    await expect(officeEditEvent(ctx({ params: { id: "EV 1;drop" }, body: { constituency: "dhaka-1" } }).c)).rejects.toMatchObject({ code: "not_found" });
  });
  test("change: end before start in one body is a 422 on ends_at", async () => {
    await expect(officeEditEvent(ctx({ params: { id: "EV-1" }, body: { constituency: "dhaka-1", starts_at: when(10), ends_at: when(9) } }).c)).rejects.toMatchObject({ code: "validation_failed", fieldErrors: { ends_at: expect.any(String) } });
  });
  test("a database refusal of a cancelled or waiting event becomes a 409", async () => {
    const e = ctx({ params: { id: "EV-1" }, body: { constituency: "dhaka-1", title: "A changed title" }, err: { save_area_event: { code: "JK001", message: "a cancelled event cannot be changed" } } });
    await expect(officeEditEvent(e.c)).rejects.toMatchObject({ code: "invalid_transition" });
    const w = ctx({ params: { id: "EV-1" }, body: { constituency: "dhaka-1", title: "A changed title" }, err: { save_area_event: { code: "JK003", details: "approval_pending" } } });
    await expect(officeEditEvent(w.c)).rejects.toMatchObject({ code: "rule_not_met" });
  });
  test("cancelling needs a reason of 5 characters; going back to draft needs none; any other status is a 422", async () => {
    await expect(officeEventStatus(ctx({ params: { id: "EV-1" }, body: { status: "cancelled" } }).c)).rejects.toMatchObject({ code: "validation_failed" });
    await expect(officeEventStatus(ctx({ params: { id: "EV-1" }, body: { status: "cancelled", reason: "no" } }).c)).rejects.toMatchObject({ code: "validation_failed" });
    await expect(officeEventStatus(ctx({ params: { id: "EV-1" }, body: { status: "published" } }).c)).rejects.toMatchObject({ code: "validation_failed" });
    const a = ctx({ params: { id: "EV-1" }, body: { status: "cancelled", reason: "The ground is flooded" }, rpc: { set_area_event_status: { ref: "EV-1", status: "cancelled" } } });
    await officeEventStatus(a.c);
    expect(a.calls[0]).toEqual(["set_area_event_status", { p_ref: "EV-1", p_status: "cancelled", p_reason: "The ground is flooded" }]);
    const b = ctx({ params: { id: "EV-1" }, body: { status: "draft" }, rpc: { set_area_event_status: {} } });
    await officeEventStatus(b.c);
    expect(b.calls[0]).toEqual(["set_area_event_status", { p_ref: "EV-1", p_status: "draft", p_reason: null }]);
  });
});

describe("project links", () => {
  const REP = "6f1b1c1e-8a3a-4a43-9d7c-2a4b9f0c1111";
  test("the fields given are passed on, and a key set to null is kept so the link is cleared", async () => {
    const { c, calls } = ctx({ params: { ref: "PR-2027-1" }, body: { representative_id: REP, work_kind: "road", agency_key: null, lat: 23.7, lng: 90.4, location_text: "Near the market" }, rpc: { update_project_links: { ref: "PR-2027-1", approval_required: false } } });
    const r = await updateProjectLinks(c);
    expect(r.data).toMatchObject({ approval_required: false });
    expect(calls[0]).toEqual(["update_project_links", { p_ref: "PR-2027-1", p_links: { representative_id: REP, work_kind: "road", agency_key: null, lat: 23.7, lng: 90.4, location_text: "Near the market" } }]);
  });
  test("an empty body, a latitude without a longitude, an unknown kind, an out-of-range number or an unknown field is a 422 before the database", async () => {
    for (const body of [{}, { lat: 23.7 }, { lng: 90.4 }, { work_kind: "castle" }, { lat: 123, lng: 90 }, { lat: 23, lng: 190 }, { representative_id: "abc" }, { status: "completed" }, { implementing_body_slug: "Not A Slug" }]) {
      const { c, calls } = ctx({ params: { ref: "PR-1" }, body });
      await expect(updateProjectLinks(c), JSON.stringify(body)).rejects.toMatchObject({ code: "validation_failed" });
      expect(calls).toEqual([]);
    }
  });
  test("a phone number in the place description is removed", async () => {
    const { c, calls } = ctx({ params: { ref: "PR-1" }, body: { location_text: "Behind the shop, 01712345678" }, rpc: { update_project_links: {} } });
    await updateProjectLinks(c);
    expect((calls[0][1] as { p_links: { location_text: string } }).p_links.location_text).not.toContain("01712345678");
  });
  test("the database says the MP does not serve the area: a 422 on that field", async () => {
    const { c } = ctx({ params: { ref: "PR-1" }, body: { representative_id: REP }, err: { update_project_links: { code: "JK002", details: "representative_id", message: "representative" } } });
    await expect(updateProjectLinks(c)).rejects.toMatchObject({ code: "validation_failed", fieldErrors: { representative_id: "required_or_invalid" } });
  });
});

describe("public projects: the new columns and filters (code can ship before the migration)", () => {
  /** A fake whose first answer is a missing-column error (migration 0306 not applied yet) and whose second is the old shape. */
  function oldDb(query: string, params: Record<string, string> = {}) {
    const calls: [string, unknown[]][] = [];
    let n = 0;
    const chain = (): Record<string, unknown> => new Proxy({}, {
      get: (_t, name: string) => {
        if (name === "then") return (res: (v: unknown) => void) => res(++n === 1 ? { data: null, error: { code: "42703", message: "column does not exist" } } : { data: [{ ref: "PR-1", is_demo: false }], error: null });
        if (name === "maybeSingle") return () => Promise.resolve(++n === 1 ? { data: null, error: { code: "42703" } } : { data: { ref: "PR-1", is_demo: false }, error: null });
        return (...a: unknown[]) => { calls.push([name, a]); return chain(); };
      },
    });
    const sb = { from: () => ({ select: (...a: unknown[]) => { calls.push(["select", a]); return chain(); }, }) };
    return { c: { sb, url: new URL(`http://x.test/api/v1/projects${query}`), params, actor: null } as unknown as Ctx, calls };
  }
  test("the list asks for the link columns first and falls back to the old columns when they do not exist yet", async () => {
    const { c, calls } = oldDb("?constituency=dhaka-1");
    const r = await listProjects(c);
    const selects = calls.filter(([n]) => n === "select").map(([, a]) => String(a[0]));
    expect(selects).toHaveLength(2);
    expect(selects[0]).toContain("work_kind"); expect(selects[1]).not.toContain("work_kind");
    expect((r.data as { ref: string; is_sample: boolean }[])[0]).toMatchObject({ ref: "PR-1", is_sample: false });
  });
  test("a filter by MP, body or kind before the migration is an empty list, not a wrong one", async () => {
    const r = await listProjects(oldDb("?kind=road").c);
    expect(r.data).toEqual([]);
  });
  test("filters are checked: an unknown kind, phase or body is a 422", async () => {
    for (const q of ["?kind=castle", "?phase=soon", "?body=Not%20A%20Slug", "?representative=abc"]) await expect(listProjects(oldDb(q).c)).rejects.toMatchObject({ code: "validation_failed" });
  });
  test("one project falls back the same way", async () => {
    const r = await getProject(oldDb("", { ref: "PR-1" }).c);
    expect((r.data as { ref: string }).ref).toBe("PR-1");
  });
});
