import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ApprovalsPanel from "@/components/office/ws/ApprovalsPanel";
import EventsOffice from "@/components/office/ws/EventsOffice";
import ProjectsManager from "@/components/office/ws/ProjectsManager";
import { ToastProvider } from "@/components/ui/Toast";
import { dict } from "@/lib/i18n";
import {
  approvalChangeEntries, cancelNeedsReason, emptyEventForm, emptyLinkForm, eventBody, eventFormErrors, fromDhakaInput, linkBody, linkFormErrors, toDhakaInput,
  type OfficeEvent,
} from "@/lib/mp-works-api";

const t = dict.bn;
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
afterEach(() => { vi.unstubAllGlobals(); });

function stub(routes: Record<string, () => Response>) {
  const calls: { key: string; body?: unknown }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const path = String(url).replace("/api/v1", "").split("?")[0];
    const key = `${init?.method ?? "GET"} ${path}`;
    calls.push({ key, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const r = routes[key];
    return r ? r() : json(404, { code: "not_found" });
  }));
  return calls;
}

describe("Bangladesh time in the form", () => {
  it("a time typed in Bangladesh time is stored as the matching instant and shown back the same", () => {
    expect(fromDhakaInput("2027-01-15T10:30")).toBe("2027-01-15T04:30:00.000Z");
    expect(toDhakaInput("2027-01-15T04:30:00.000Z")).toBe("2027-01-15T10:30");
    expect(toDhakaInput(fromDhakaInput("2027-12-31T23:59"))).toBe("2027-12-31T23:59");
    expect(fromDhakaInput("2027-01-15T00:15")).toBe("2027-01-14T18:15:00.000Z");   // the previous UTC day
  });
  it("empty or malformed values are null or empty, never a wrong date", () => {
    expect(fromDhakaInput("")).toBeNull(); expect(fromDhakaInput("tomorrow")).toBeNull(); expect(fromDhakaInput("2027-13-40T10:00")).not.toBe("");
    expect(toDhakaInput(null)).toBe(""); expect(toDhakaInput("nonsense")).toBe("");
  });
});

describe("event form rules", () => {
  const ok = { ...emptyEventForm(), title: "Opening of the market road", starts_at: "2027-01-15T10:30" };
  it("asks for a name of 5 characters, a start time, an end after the start and an https source before anything is sent", () => {
    expect(eventFormErrors(ok)).toEqual({});
    expect(eventFormErrors({ ...ok, title: "Hi" })).toEqual({ title: true });
    expect(eventFormErrors({ ...ok, starts_at: "" })).toEqual({ starts_at: true });
    expect(eventFormErrors({ ...ok, ends_at: "2027-01-15T09:00" })).toEqual({ ends_at: true });
    expect(eventFormErrors({ ...ok, ends_at: "2027-01-15T12:00" })).toEqual({});
    expect(eventFormErrors({ ...ok, source_url: "http://example.org" })).toEqual({ source_url: true });
    expect(eventFormErrors({ ...ok, source_url: "https://example.org/n" })).toEqual({});
  });
  it("a new event leaves empty optional fields out; a change sends null for a cleared field so it really is cleared", () => {
    expect(eventBody(ok, "dhaka-1", false, false)).toEqual({ constituency: "dhaka-1", publish: false, kind: "meeting", title: "Opening of the market road", starts_at: "2027-01-15T04:30:00.000Z" });
    expect(eventBody({ ...ok, venue_text: "", ends_at: "" }, "dhaka-1", true, true)).toMatchObject({ publish: true, venue_text: null, ends_at: null, description: null, source_url: null, project_ref: null });
  });
  it("a cancellation needs 5 characters", () => { expect(cancelNeedsReason("no")).toBe(true); expect(cancelNeedsReason("  rains  ")).toBe(false); });
});

describe("link form rules", () => {
  it("latitude and longitude go together and stay in range", () => {
    expect(linkFormErrors(emptyLinkForm())).toEqual({});
    expect(linkFormErrors({ ...emptyLinkForm(), lat: "23.7" })).toEqual({ latlng: true });
    expect(linkFormErrors({ ...emptyLinkForm(), lat: "123", lng: "90" })).toEqual({ lat: true });
    expect(linkFormErrors({ ...emptyLinkForm(), lat: "23", lng: "abc" })).toEqual({ lng: true });
    expect(linkFormErrors({ ...emptyLinkForm(), lat: "23.7", lng: "90.4" })).toEqual({});
  });
  it("only changed fields are sent; a cleared field is null; unchanged coordinates are not resent", () => {
    const before = { ...emptyLinkForm(), work_kind: "road", location_text: "Near the market", lat: "23.72", lng: "90.41" };
    expect(linkBody(before, before)).toEqual({});
    expect(linkBody({ ...before, work_kind: "bridge" }, before)).toEqual({ work_kind: "bridge" });
    expect(linkBody({ ...before, location_text: "" }, before)).toEqual({ location_text: null });
    expect(linkBody({ ...before, lat: "", lng: "" }, before)).toEqual({ lat: null, lng: null });
    expect(linkBody({ ...before, lat: "23.8" }, before)).toEqual({ lat: 23.8, lng: 90.41 });
  });
});

describe("approval payloads", () => {
  it("an event request shows its changes, a link request its links, an older request its own fields; empty values show a dash", () => {
    expect(approvalChangeEntries({ changes: { venue_text: "Union hall", ends_at: null } })).toEqual([["venue_text", "Union hall"], ["ends_at", "—"]]);
    expect(approvalChangeEntries({ links: { work_kind: "road", lat: 23.7 } })).toEqual([["work_kind", "road"], ["lat", "23.7"]]);
    expect(approvalChangeEntries({ status: "completed" })).toEqual([["status", "completed"]]);
    expect(approvalChangeEntries(null)).toEqual([]);
    expect(approvalChangeEntries({})).toEqual([]);
  });
  it("the approval queue names the kind of request and every changed field in plain words", async () => {
    const req = { id: "r1", target_type: "event", target_ref: "EV-2027-1", status: "pending", requested_at: "2026-11-01T00:00:00Z", decided_at: null, decision_note: null, mine: false, title: "জনশুনানি", body: null, change: { changes: { venue_text: "ইউনিয়ন হল", kind: "meeting" } } };
    stub({ "GET /office/approval-state": () => json(200, { data: { required: true, mp_active: true, in_effect: true, can_decide: false, can_switch: false, pending: 1 } }), "GET /office/approval-queue": () => json(200, { data: { requests: [req] } }) });
    render(<ToastProvider><ApprovalsPanel constituency="c" /></ToastProvider>);
    expect(await screen.findByText(t.apType_event)).toBeInTheDocument();
    expect(screen.getByText(`${t.apF_venue_text}: ইউনিয়ন হল`)).toBeInTheDocument();
    expect(screen.getByText(`${t.apF_kind}: ${t.aeoKind_meeting}`)).toBeInTheDocument();
  });
});

const published: OfficeEvent = { ref: "EV-2027-1", kind: "public_hearing", title: "বাজেট নিয়ে জনশুনানি", description: null, starts_at: "2027-01-15T04:30:00Z", ends_at: null, venue_text: "ইউনিয়ন হল", source_url: null, status: "published", cancel_reason: null, project_ref: null, representative_id: null, published_at: "2026-12-01T00:00:00Z", is_sample: false };

describe("events screen", () => {
  it("lists events with their status, and says so when there are none", async () => {
    stub({ "GET /office/area-events": () => json(200, { data: [published, { ...published, ref: "EV-2027-2", title: "খসড়া অনুষ্ঠান", status: "draft" }] }) });
    render(<ToastProvider><EventsOffice constituency="c" /></ToastProvider>);
    expect(await screen.findByRole("heading", { name: "বাজেট নিয়ে জনশুনানি" })).toBeInTheDocument();
    expect(screen.getByText(t.aeoStatus_published)).toBeInTheDocument(); expect(screen.getByText(t.aeoStatus_draft)).toBeInTheDocument();
  });
  it("an empty list shows the empty message", async () => {
    stub({ "GET /office/area-events": () => json(200, { data: [] }) });
    render(<ToastProvider><EventsOffice constituency="c" /></ToastProvider>);
    expect(await screen.findByText(t.aeoNone)).toBeInTheDocument();
  });
  it("a form with a short name and no start time sends nothing and says what is missing; a good one posts the UTC time and the publish flag", async () => {
    const calls = stub({ "GET /office/area-events": () => json(200, { data: [] }), "POST /office/area-events": () => json(201, { data: { ref: "EV-9", status: "published", approval_required: false } }) });
    const u = userEvent.setup();
    render(<ToastProvider><EventsOffice constituency="dhaka-1" /></ToastProvider>);
    await u.click(await screen.findByRole("button", { name: t.aeoPublish }));
    expect(await screen.findByText(t.aeoNameShort)).toBeInTheDocument(); expect(screen.getByText(t.aeoStartsNeeded)).toBeInTheDocument();
    expect(calls.some((c) => c.key.startsWith("POST"))).toBe(false);
    await u.type(screen.getByLabelText(t.aeoName), "বাজার সড়কের উদ্বোধন");
    const starts = screen.getByLabelText(t.aeoStarts) as HTMLInputElement;
    await u.type(starts, "2027-01-15T10:30");
    await u.click(screen.getByRole("button", { name: t.aeoPublish }));
    await waitFor(() => expect(calls.find((c) => c.key === "POST /office/area-events")?.body).toMatchObject({ constituency: "dhaka-1", publish: true, kind: "meeting", title: "বাজার সড়কের উদ্বোধন", starts_at: "2027-01-15T04:30:00.000Z" }));
    expect(await screen.findByText(t.aeoPublished)).toBeInTheDocument();
  });
  it("where the MP's approval is on, the answer says the event waits", async () => {
    stub({ "GET /office/area-events": () => json(200, { data: [] }), "POST /office/area-events": () => json(201, { data: { ref: "EV-9", status: "pending_approval", approval_required: true } }) });
    const u = userEvent.setup();
    render(<ToastProvider><EventsOffice constituency="dhaka-1" /></ToastProvider>);
    await u.type(await screen.findByLabelText(t.aeoName), "বাজার সড়কের উদ্বোধন");
    await u.type(screen.getByLabelText(t.aeoStarts), "2027-01-15T10:30");
    await u.click(screen.getByRole("button", { name: t.aeoPublish }));
    expect(await screen.findByText(t.aeoSentToMp)).toBeInTheDocument();
  });
  it("cancelling a published event asks for a reason first, then posts it; a draft has no cancel button", async () => {
    const calls = stub({ "GET /office/area-events": () => json(200, { data: [published, { ...published, ref: "EV-2027-2", title: "খসড়া অনুষ্ঠান", status: "draft" }] }), "POST /office/area-events/EV-2027-1": () => json(200, { data: { ref: "EV-2027-1", status: "cancelled" } }) });
    const u = userEvent.setup();
    render(<ToastProvider><EventsOffice constituency="c" /></ToastProvider>);
    await screen.findByRole("heading", { name: "বাজেট নিয়ে জনশুনানি" });
    expect(screen.getAllByRole("button", { name: new RegExp(`^${t.aeoCancel}`) })).toHaveLength(1);
    await u.click(screen.getByRole("button", { name: new RegExp(`^${t.aeoCancel}`) }));
    await u.click(screen.getByRole("button", { name: t.aeoCancelSend }));
    expect(await screen.findByText(t.aeoCancelShort)).toBeInTheDocument();
    expect(calls.some((c) => c.key === "POST /office/area-events/EV-2027-1")).toBe(false);
    await u.type(screen.getByLabelText(t.aeoCancelWhy), "মাঠে পানি জমেছে");
    await u.click(screen.getByRole("button", { name: t.aeoCancelSend }));
    await waitFor(() => expect(calls.find((c) => c.key === "POST /office/area-events/EV-2027-1")?.body).toEqual({ status: "cancelled", reason: "মাঠে পানি জমেছে" }));
  });
  it("a cancelled event shows its public reason and offers no change", async () => {
    stub({ "GET /office/area-events": () => json(200, { data: [{ ...published, status: "cancelled", cancel_reason: "মাঠে পানি জমেছে" }] }) });
    render(<ToastProvider><EventsOffice constituency="c" /></ToastProvider>);
    expect(await screen.findByText(`${t.aeoCancelReason}: মাঠে পানি জমেছে`)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: new RegExp(`^${t.aeoChange}`) })).toBeNull();
  });
  it("changing an event fills the form with its Bangladesh time and sends the change to the reference", async () => {
    const calls = stub({ "GET /office/area-events": () => json(200, { data: [published] }), "PATCH /office/area-events/EV-2027-1": () => json(200, { data: { ref: "EV-2027-1", status: "published", approval_required: true } }) });
    const u = userEvent.setup();
    render(<ToastProvider><EventsOffice constituency="c" /></ToastProvider>);
    await u.click(await screen.findByRole("button", { name: new RegExp(`^${t.aeoChange}`) }));
    expect((screen.getByLabelText(t.aeoStarts) as HTMLInputElement).value).toBe("2027-01-15T10:30");
    const venue = screen.getByLabelText(new RegExp(`^${t.aeoVenue}`));
    await u.clear(venue); await u.type(venue, "নতুন মাঠ");
    await u.click(screen.getByRole("button", { name: t.aeoSave }));
    await waitFor(() => expect(calls.find((c) => c.key === "PATCH /office/area-events/EV-2027-1")?.body).toMatchObject({ constituency: "c", publish: false, venue_text: "নতুন মাঠ" }));
    expect(await screen.findByText(t.aeoSentToMp)).toBeInTheDocument();
  });
});

describe("project links form", () => {
  const project = { ref: "PR-2027-1", constituency_key: "c", title: "বাজার সড়ক মেরামত", description: null, status: "in_progress", budget_text: null, start_date: null, expected_end_date: null, source_url: null, source_checked_at: null, updated_at: "2026-11-01T00:00:00Z", work_kind: null, representative_id: null };
  const open = async (u: ReturnType<typeof userEvent.setup>) => { await u.click(await screen.findByRole("button", { name: new RegExp(`^${t.owMilestones}`) })); };
  it("sends only what was changed, and tells the person when the MP has to approve it", async () => {
    const calls = stub({
      "GET /projects": () => json(200, { data: [project] }), "GET /projects/PR-2027-1": () => json(200, { data: { ...project, milestones: [] } }),
      "GET /representatives/lookup": () => json(200, { data: { matches: [{ constituency: { key: "c", name_bn: "ক", name_en: "C", district: null, is_demo: false }, representatives: [{ id: "6f1b1c1e-8a3a-4a43-9d7c-2a4b9f0c1111", full_name: "Test Member", full_name_bn: "পরীক্ষা সদস্য", office_title: null, official_contact: null, source_url: null, verified_at: null, is_sample: true }] }], needs_manual_choice: false } }),
      "POST /office/projects/PR-2027-1/links": () => json(200, { data: { ref: "PR-2027-1", approval_required: true } }),
    });
    const u = userEvent.setup();
    render(<ToastProvider><ProjectsManager constituency="c" /></ToastProvider>);
    await open(u);
    await u.click(await screen.findByRole("button", { name: t.plkSave }));
    expect(await screen.findByText(t.plkNothing)).toBeInTheDocument();
    expect(calls.some((c) => c.key.endsWith("/links"))).toBe(false);
    await u.selectOptions(screen.getByLabelText(new RegExp(`^${t.plkKind}`)), "road");
    await u.click(screen.getByRole("button", { name: t.plkSave }));
    await waitFor(() => expect(calls.find((c) => c.key === "POST /office/projects/PR-2027-1/links")?.body).toEqual({ work_kind: "road" }));
    expect(await screen.findByText(t.plkSentToMp)).toBeInTheDocument();
  });
  it("a latitude without a longitude is stopped in the form", async () => {
    const calls = stub({ "GET /projects": () => json(200, { data: [project] }), "GET /projects/PR-2027-1": () => json(200, { data: { ...project, milestones: [] } }) });
    const u = userEvent.setup();
    render(<ToastProvider><ProjectsManager constituency="c" /></ToastProvider>);
    await open(u);
    await u.type(await screen.findByLabelText(/অক্ষাংশ/), "23.7");
    await u.click(screen.getByRole("button", { name: t.plkSave }));
    expect((await screen.findAllByText(t.plkLatLng)).length).toBeGreaterThan(0);
    expect(calls.some((c) => c.key.endsWith("/links"))).toBe(false);
  });
});
