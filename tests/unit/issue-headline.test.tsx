import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import IssueProgress from "@/components/issue/IssueProgress";
import { currentStepDate, issueSteps } from "@/lib/issue-steps";
import { dict } from "@/lib/i18n";
import type { CaseRecord } from "@/lib/types";

const t = dict.en;
const base = { ref: "JK-2026-1", constituencyId: "x", title: "T", description: "D", category: "roads", area: "A", createdAt: "2026-12-01T05:00:00Z", ai: { summary: "", similarRefs: [], agencyId: "", confidence: 0 } } as unknown as CaseRecord;
const make = (status: CaseRecord["status"], events: [CaseRecord["status"], string][]): CaseRecord => ({ ...base, status, timeline: events.map(([s, at]) => ({ status: s, at })) });

describe("issueSteps", () => {
  it("shows done, current and pending", () => {
    expect(issueSteps(make("acknowledged", [["received", "2026-12-01T05:00:00Z"], ["acknowledged", "2026-12-02T05:00:00Z"]]))).toEqual(["done", "current", "pending", "pending"]);
  });
  it("calls a step skipped when the report moved past it without a record", () => {
    expect(issueSteps(make("resolved", [["received", "2026-12-01T05:00:00Z"], ["resolved", "2026-12-05T05:00:00Z"]]))).toEqual(["done", "skipped", "skipped", "done"]);
  });
  it("says the last step is not tracked here after a hand-over, until the agency has registered it", () => {
    const c = make("referred", [["received", "2026-12-01T05:00:00Z"], ["acknowledged", "2026-12-02T05:00:00Z"], ["referred", "2026-12-03T05:00:00Z"]]);
    expect(issueSteps(c)).toEqual(["done", "done", "current", "untracked"]);
    expect(issueSteps(c, { agency_name: "A", office_reference: null, forwarded_at: null, registered: { at: null, proof_url: null } })).toEqual(["done", "done", "current", "pending"]);
  });
  it("dates the headline by the latest entry for the present status", () => {
    const c = make("referred", [["received", "2026-12-01T05:00:00Z"], ["referred", "2026-12-03T05:00:00Z"], ["referred", "2026-12-04T05:00:00Z"]]);
    expect(currentStepDate(c)).toBe("2026-12-04T05:00:00Z");
    expect(currentStepDate({ ...base, status: "received", timeline: [] })).toBe(base.createdAt);
  });
});

describe("IssueProgress", () => {
  it("opens with one dated headline and a privacy line", () => {
    render(<IssueProgress c={make("received", [["received", "2026-12-01T05:00:00Z"]])} t={t} lang="en" />);
    expect(screen.getByText(/Reported on .*2026.*not said it has seen it yet/)).toBeInTheDocument();
    expect(screen.getByText(t.fpIsPrivacy)).toBeInTheDocument();
  });
  it("names the agency only when it is known, and says what cannot be seen yet", () => {
    const c = make("referred", [["received", "2026-12-01T05:00:00Z"], ["referred", "2026-12-03T05:00:00Z"]]);
    const { unmount } = render(<IssueProgress c={c} t={t} lang="en" />);
    expect(screen.getByText(/passed this to the responsible agency\. What the agency does next cannot be seen here yet/)).toBeInTheDocument();
    expect(screen.getAllByText(t.fpIsStepUntracked).length).toBeGreaterThan(0);
    unmount();
    render(<IssueProgress c={c} t={t} lang="en" referral={{ agency_name: "Water Authority", office_reference: null, forwarded_at: null }} />);
    expect(screen.getByText(/passed this to Water Authority/)).toBeInTheDocument();
  });
  it("marks skipped steps in words, not only by colour", () => {
    render(<IssueProgress c={make("resolved", [["received", "2026-12-01T05:00:00Z"], ["resolved", "2026-12-05T05:00:00Z"]])} t={t} lang="en" />);
    const list = screen.getByRole("list", { name: t.ipStepsAria });
    expect(within(list).getAllByText(t.fpIsStepSkipped, { exact: false }).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/marked this as resolved/)).toBeInTheDocument();
  });
  it("never mentions who reported it", () => {
    const { container } = render(<IssueProgress c={make("acknowledged", [["received", "2026-12-01T05:00:00Z"]])} t={dict.bn} lang="bn" />);
    expect(container.textContent).toContain(dict.bn.fpIsPrivacy);
  });
});
