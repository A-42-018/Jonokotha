// NT-W1 (migration 0306). WRITTEN WITHOUT DATABASE ACCESS: not run. Needs Docker and a local Supabase (npm run test:api).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as publicEvents } from "../../src/app/api/v1/area-events/route";
import { GET as eventsIcs } from "../../src/app/api/v1/area-events/ics/route";
import { GET as officeEvents, POST as createEvent } from "../../src/app/api/v1/office/area-events/route";
import { PATCH as editEvent, POST as eventStatus } from "../../src/app/api/v1/office/area-events/[id]/route";
import { POST as projectLinks } from "../../src/app/api/v1/office/projects/[ref]/links/route";
import { GET as mpWorks } from "../../src/app/api/v1/representatives/[id]/works/route";
import { clearFlagCache } from "../../src/lib/capabilities";
import { admin, as, call, cleanup, env, makeConstituency, makeUser, type TestUser } from "./harness";

let A: { id: string; key: string }, B: { id: string; key: string };
let citizen: TestUser, manager: TestUser, officer: TestUser, managerB: TestUser;
let repId: string, projectRef: string;
const FLAGS = ["mp_works", "area_events"];
const setFlags = async (enabled: boolean) => { await admin.from("feature_flags").update({ enabled }).in("key", FLAGS).throwOnError(); clearFlagCache(); };
const when = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const newEvent = (extra: Record<string, unknown> = {}) => ({ constituency: A.key, kind: "inauguration", title: "Opening of the market road", starts_at: when(10), venue_text: "Market ground", ...extra });

beforeAll(async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = env.url; process.env.SUPABASE_SERVICE_ROLE_KEY = env.service; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = env.anon;
  A = await makeConstituency(); B = await makeConstituency();
  citizen = await makeUser("citizen");
  manager = await makeUser("staff", { constituencyId: A.id, officeRole: "office_manager" });
  officer = await makeUser("staff", { constituencyId: A.id, officeRole: "case_officer" });
  managerB = await makeUser("staff", { constituencyId: B.id, officeRole: "office_manager" });
  const rep = await admin.from("representatives").insert({ full_name: "Api Test Member", verification_status: "verified", is_demo: true }).select("id").single().throwOnError();
  repId = rep.data!.id;
  await admin.from("representative_constituencies").insert({ representative_id: repId, constituency_id: A.id }).throwOnError();
  const pr = await admin.from("projects").insert({ constituency_id: A.id, title: "Market road repair", status: "in_progress", is_demo: true }).select("ref").single().throwOnError();
  projectRef = pr.data!.ref;
  await setFlags(false);
});
afterAll(async () => {
  as(null);
  await setFlags(false);
  await admin.from("approval_requests").delete().in("constituency_id", [A.id, B.id]);
  await admin.from("area_events").delete().in("constituency_id", [A.id, B.id]);
  await admin.from("projects").delete().eq("constituency_id", A.id);
  await admin.from("representative_constituencies").delete().eq("representative_id", repId);
  await admin.from("representatives").delete().eq("id", repId);
  await cleanup([A.id, B.id]);
});

describe("server flags", () => {
  it("every route answers 404 feature_disabled while its flag is off", async () => {
    as(null);
    for (const r of [await call(publicEvents, "GET", "/api/v1/area-events"), await call(eventsIcs, "GET", "/api/v1/area-events/ics"), await call(mpWorks, "GET", `/api/v1/representatives/${repId}/works`, { params: { id: repId } })]) {
      expect(r.status).toBe(404); expect(r.json.code).toBe("feature_disabled");
    }
    as(manager);
    expect((await call(officeEvents, "GET", `/api/v1/office/area-events?constituency=${A.key}`)).status).toBe(404);
    expect((await call(createEvent, "POST", "/api/v1/office/area-events", { body: newEvent() })).json.code).toBe("feature_disabled");
  });
});

describe("office: write, publish, change, cancel", () => {
  beforeAll(async () => { await setFlags(true); });
  let ref: string;

  it("signed-out visitors get 401; a citizen, a case officer and the manager of another area get 404, as on the other office routes", async () => {
    as(null); expect((await call(createEvent, "POST", "/api/v1/office/area-events", { body: newEvent() })).status).toBe(401);
    as(citizen); expect((await call(createEvent, "POST", "/api/v1/office/area-events", { body: newEvent() })).status).toBe(404);
    as(officer); expect((await call(createEvent, "POST", "/api/v1/office/area-events", { body: newEvent() })).status).toBe(404);
    as(managerB); expect((await call(createEvent, "POST", "/api/v1/office/area-events", { body: newEvent() })).status).toBe(404);
  });

  it("the manager creates a draft, then publishes it; a repeat with the same Idempotency-Key makes no second event", async () => {
    as(manager);
    const key = `idem-${Date.now()}`;
    const body = newEvent(); // the same bytes both times: newEvent() puts the current time in starts_at
    const a = await call(createEvent, "POST", "/api/v1/office/area-events", { body, headers: { "Idempotency-Key": key } });
    expect(a.status).toBe(201); expect(a.json.data).toMatchObject({ status: "draft", approval_required: false });
    ref = a.json.data.ref;
    const again = await call(createEvent, "POST", "/api/v1/office/area-events", { body, headers: { "Idempotency-Key": key } });
    expect(again.json.data.ref).toBe(ref);
    const pub = await call(editEvent, "PATCH", `/api/v1/office/area-events/${ref}`, { params: { id: ref }, body: { constituency: A.key, publish: true } });
    expect(pub.status).toBe(200); expect(pub.json.data.status).toBe("published");
    const list = await call(officeEvents, "GET", `/api/v1/office/area-events?constituency=${A.key}`);
    expect(list.status).toBe(200); expect(list.headers.get("cache-control")).toBe("private, no-store");
    expect(list.json.data.map((e: { ref: string }) => e.ref)).toContain(ref);
  });

  it("bad input is 422 with the field named: unknown field, short title, http source, end before start, unknown kind", async () => {
    as(manager);
    const cases: [string, Record<string, unknown>, string][] = [
      ["unknown field", newEvent({ status: "published" }), "_"], ["short title", newEvent({ title: "Hi" }), "title"], ["http source", newEvent({ source_url: "http://example.org/x" }), "source_url"],
      ["unknown kind", newEvent({ kind: "rally" }), "kind"], ["end before start", newEvent({ ends_at: when(9) }), "ends_at"],
    ];
    for (const [why, body, field] of cases) {
      const r = await call(createEvent, "POST", "/api/v1/office/area-events", { body });
      expect(r.status, why).toBe(422);
      expect(Object.keys(r.json.field_errors ?? {}), why).toContain(field);
    }
  });

  it("a note with a phone number is cleaned before it is stored", async () => {
    as(manager);
    const r = await call(createEvent, "POST", "/api/v1/office/area-events", { body: newEvent({ title: "Meeting; call 01712345678 for a seat" }) });
    expect(r.status).toBe(201);
    const { data } = await admin.from("area_events").select("title").eq("ref", r.json.data.ref).single();
    expect(data!.title).not.toContain("01712345678");
  });

  it("cancelling needs a public reason; the cancelled event stays in the public list with it", async () => {
    as(manager);
    expect((await call(eventStatus, "POST", `/api/v1/office/area-events/${ref}`, { params: { id: ref }, body: { status: "cancelled" } })).status).toBe(422);
    const r = await call(eventStatus, "POST", `/api/v1/office/area-events/${ref}`, { params: { id: ref }, body: { status: "cancelled", reason: "The ground is flooded" } });
    expect(r.status).toBe(200); expect(r.json.data.status).toBe("cancelled");
    as(null);
    const pub = await call(publicEvents, "GET", `/api/v1/area-events?constituency=${A.key}`);
    expect(pub.json.data.find((e: { ref: string }) => e.ref === ref)).toMatchObject({ status: "cancelled", cancel_reason: "The ground is flooded" });
    as(manager);
    expect((await call(editEvent, "PATCH", `/api/v1/office/area-events/${ref}`, { params: { id: ref }, body: { constituency: A.key, title: "A changed title for it" } })).status).toBe(409);
  });
});

describe("public: list, calendar file, works", () => {
  beforeAll(async () => { await setFlags(true); });
  let published: string;

  it("the list shows published events with caching headers and never a draft", async () => {
    as(manager);
    const d = await call(createEvent, "POST", "/api/v1/office/area-events", { body: newEvent({ title: "A draft nobody should see" }) });
    const p = await call(createEvent, "POST", "/api/v1/office/area-events", { body: newEvent({ title: "Public hearing on the drain, with a comma", description: "Line one\nLine two; with a semicolon", kind: "public_hearing" }) });
    await call(editEvent, "PATCH", `/api/v1/office/area-events/${p.json.data.ref}`, { params: { id: p.json.data.ref }, body: { constituency: A.key, publish: true } });
    published = p.json.data.ref;
    as(null);
    const r = await call(publicEvents, "GET", `/api/v1/area-events?constituency=${A.key}&kind=public_hearing`);
    expect(r.status).toBe(200); expect(r.headers.get("cache-control")).toContain("max-age=60");
    const refs = r.json.data.map((e: { ref: string }) => e.ref);
    expect(refs).toContain(published); expect(refs).not.toContain(d.json.data.ref);
    expect(r.json.data[0]).not.toHaveProperty("created_by");
    expect((await call(publicEvents, "GET", "/api/v1/area-events?kind=rally")).status).toBe(422);
    expect((await call(publicEvents, "GET", "/api/v1/area-events?from=tomorrow")).status).toBe(422);
  });

  it("the calendar file is text/calendar with CRLF lines, an escaped text and an event of its own", async () => {
    as(null);
    const res = await eventsIcs(new Request(`http://localhost/api/v1/area-events/ics?constituency=${A.key}`, { headers: { "x-forwarded-for": "10.9.9.9" } }));
    expect(res.status).toBe(200); expect(res.headers.get("content-type")).toContain("text/calendar");
    const text = await res.text();
    expect(text.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true); expect(text.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(text).toContain(`UID:${published}@jonokotha`);
    expect(text).toContain("drain\\, with a comma");
    expect(text).toContain("Line one\\nLine two\\; with a semicolon");
  });

  it("works: 200 for a verified MP with the fixed set of lists and no score; 404 for an unknown, unverified or malformed id", async () => {
    as(null);
    const r = await call(mpWorks, "GET", `/api/v1/representatives/${repId}/works`, { params: { id: repId } });
    expect(r.status).toBe(200);
    expect(Object.keys(r.json.data).sort()).toEqual(["as_of", "commitments_due", "constituencies", "delayed_milestones", "ongoing", "recently_completed", "representative_id", "upcoming", "upcoming_events"]);
    expect(r.json.data.ongoing.map((x: { ref: string }) => x.ref)).toContain(projectRef);
    for (const id of ["00000000-0000-4000-8000-000000000000", "not-a-uuid"]) expect((await call(mpWorks, "GET", `/api/v1/representatives/${id}/works`, { params: { id } })).status, id).toBe(404);
    const un = await admin.from("representatives").insert({ full_name: "Api Unverified", verification_status: "pending", is_demo: true }).select("id").single().throwOnError();
    expect((await call(mpWorks, "GET", `/api/v1/representatives/${un.data!.id}/works`, { params: { id: un.data!.id } })).status).toBe(404);
    await admin.from("representatives").delete().eq("id", un.data!.id);
  });
});

describe("project links", () => {
  it("the manager links the project to the MP and a kind; a case officer is refused; a latitude alone is 422; the public project then carries the links", async () => {
    as(officer);
    expect((await call(projectLinks, "POST", `/api/v1/office/projects/${projectRef}/links`, { params: { ref: projectRef }, body: { work_kind: "road" } })).status).toBe(404);
    as(manager);
    expect((await call(projectLinks, "POST", `/api/v1/office/projects/${projectRef}/links`, { params: { ref: projectRef }, body: { lat: 23.7 } })).status).toBe(422);
    expect((await call(projectLinks, "POST", `/api/v1/office/projects/${projectRef}/links`, { params: { ref: projectRef }, body: {} })).status).toBe(422);
    expect((await call(projectLinks, "POST", `/api/v1/office/projects/${projectRef}/links`, { params: { ref: projectRef }, body: { work_kind: "castle" } })).status).toBe(422);
    const ok = await call(projectLinks, "POST", `/api/v1/office/projects/${projectRef}/links`, { params: { ref: projectRef }, body: { representative_id: repId, work_kind: "road", location_text: "Near the market junction", lat: 23.72345, lng: 90.41234 } });
    expect(ok.status).toBe(200); expect(ok.json.data).toMatchObject({ ref: projectRef, approval_required: false });
    const { data } = await admin.from("public_projects").select("representative_id,work_kind,lat,lng").eq("ref", projectRef).single();
    expect(data).toMatchObject({ representative_id: repId, work_kind: "road", lat: 23.72, lng: 90.41 });
  });
});
