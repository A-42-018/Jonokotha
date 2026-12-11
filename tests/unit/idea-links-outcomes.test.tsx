import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import EventOutcomeOffice from "@/components/office/ws/EventOutcomeOffice";
import IdeaLinksOffice from "@/components/office/ws/IdeaLinksOffice";
import IdeaJourney from "@/components/ideas/IdeaJourney";
import QueryProvider from "@/components/QueryProvider";
import { ToastProvider } from "@/components/ui/Toast";
import { dict } from "@/lib/i18n";
import { linkHref } from "@/lib/idea-journey-api";
import { meetingStarted } from "@/lib/event-outcome-api";
import { json, stub } from "./helpers-r11";

afterEach(() => { vi.unstubAllGlobals(); });
const t = dict.bn;
const wrap = (node: React.ReactNode) => render(<QueryProvider><ToastProvider>{node}</ToastProvider></QueryProvider>);

describe("idea page: linked consultations, polls and budget options", () => {
  const base = { "GET /ideas/ID-1": () => json(200, { data: { constituency_key: "dhaka-1" } }), "GET /commitments": () => json(200, { data: [] }) };
  it("shows only what the office linked, in its own words, with a way to open it", async () => {
    stub({ ...base, "GET /ideas/ID-1/links": () => json(200, { data: { available: true, links: [
      { kind: "poll", target_ref: "PL-1", option_position: null, note: "ভোট চলছে", target_title: "কোন বাতি আগে?", target_status: "open" },
      { kind: "consultation", target_ref: "CN-2", option_position: null, note: null, target_title: "খালপাড়ের রাস্তা", target_status: "closed" },
    ] } }) });
    wrap(<IdeaJourney refId="ID-1" />);
    expect(await screen.findByText("কোন বাতি আগে?")).toBeTruthy();
    expect(screen.getByText("খালপাড়ের রাস্তা")).toBeTruthy();
    expect(screen.getByText("ভোট চলছে")).toBeTruthy();
    expect(screen.queryByText(t.jyNoteOther)).toBeNull();
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).toContain("/consultations/CN-2");
    expect(hrefs).toContain("/polls");
  });
  it("without the table in the database, says linking is not switched on instead of inventing links", async () => {
    stub({ ...base, "GET /ideas/ID-1/links": () => json(200, { data: { available: false, links: [] } }) });
    wrap(<IdeaJourney refId="ID-1" />);
    expect(await screen.findByText(t.jyNoteOther)).toBeTruthy();
  });
  it("sends each kind to its own page", () => {
    expect(linkHref({ kind: "consultation", target_ref: "CN-1" })).toBe("/consultations/CN-1");
    expect(linkHref({ kind: "budget_option", target_ref: "PB-1" })).toBe("/budgeting/PB-1");
    expect(linkHref({ kind: "poll", target_ref: "PL-1" })).toBe("/polls");
  });
});

describe("office: link an idea", () => {
  it("offers only the public choices of the area and sends the chosen link", async () => {
    const user = userEvent.setup();
    const calls = stub({
      "GET /office/ideas/ID-1/links": () => json(200, { data: { available: true, choices: { consultation: [{ ref: "CN-2", title: "খালপাড়ের রাস্তা" }], poll: [], budget_option: [] }, links: [] } }),
      "POST /office/ideas/ID-1/links": () => json(200, { data: { removed: false } }),
    });
    wrap(<IdeaLinksOffice idea="ID-1" />);
    await screen.findByText(t.fpIlTitle);
    expect(screen.getByText(t.fpIlNoneLinked)).toBeTruthy();
    await user.selectOptions(screen.getByLabelText(t.fpIlTarget), "CN-2");
    await user.click(screen.getByRole("button", { name: t.fpIlAdd }));
    await waitFor(() => expect(calls.find((c) => c.key === "POST /office/ideas/ID-1/links")?.body).toEqual({ action: "add", kind: "consultation", target_ref: "CN-2" }));
  });
  it("the add button stays off until something is chosen", async () => {
    stub({ "GET /office/ideas/ID-1/links": () => json(200, { data: { available: true, choices: { consultation: [{ ref: "CN-2", title: "x" }], poll: [], budget_option: [] }, links: [] } }) });
    wrap(<IdeaLinksOffice idea="ID-1" />);
    await screen.findByText(t.fpIlTitle);
    expect(screen.getByRole("button", { name: t.fpIlAdd })).toBeDisabled();
  });
});

describe("office: what was decided at a meeting", () => {
  it("knows whether a meeting has started", () => {
    expect(meetingStarted("2026-12-01T10:00:00Z", Date.parse("2026-12-02T00:00:00Z"))).toBe(true);
    expect(meetingStarted("2026-12-03T10:00:00Z", Date.parse("2026-12-02T00:00:00Z"))).toBe(false);
  });
  it("before the meeting there is no form, only a plain line", () => {
    stub({});
    wrap(<EventOutcomeOffice event="EV-1" startsAt={new Date(Date.now() + 86_400_000).toISOString()} />);
    expect(screen.getByText(t.fpOcNotStarted)).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
  });
  it("after the meeting, sends the text for publishing and says when approval holds it back", async () => {
    const user = userEvent.setup();
    const calls = stub({
      "GET /office/area-events/EV-1/outcome": () => json(200, { data: { available: true, outcome: null } }),
      "POST /office/area-events/EV-1/outcome": () => json(200, { data: { status: "draft", approval_required: true } }),
    });
    wrap(<EventOutcomeOffice event="EV-1" startsAt={new Date(Date.now() - 86_400_000).toISOString()} />);
    await user.type(await screen.findByLabelText(t.fpOcDecided), "রাস্তাটি আগে মেরামত হবে।");
    await user.click(screen.getByRole("button", { name: t.fpOcPublish }));
    await waitFor(() => expect(calls.find((c) => c.key === "POST /office/area-events/EV-1/outcome")?.body).toEqual({ decided: "রাস্তাটি আগে মেরামত হবে।", publish: true }));
    expect(await screen.findByText(t.fpOcWaits)).toBeTruthy();
  });
  it("a text that is too short is not sent", async () => {
    const user = userEvent.setup();
    const calls = stub({ "GET /office/area-events/EV-1/outcome": () => json(200, { data: { available: true, outcome: null } }) });
    wrap(<EventOutcomeOffice event="EV-1" startsAt={new Date(Date.now() - 86_400_000).toISOString()} />);
    await user.type(await screen.findByLabelText(t.fpOcDecided), "ঠিক");
    await user.click(screen.getByRole("button", { name: t.fpOcSaveDraft }));
    expect(calls.some((c) => c.key.startsWith("POST"))).toBe(false);
  });
});
