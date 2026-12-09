import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import GovAdmin from "@/components/gov-admin/GovAdmin";
import { ToastProvider } from "@/components/ui/Toast";
import { dict } from "@/lib/i18n";

const t = dict.bn;
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const body = (slug: string, extra: Record<string, unknown> = {}) => ({ id: slug, slug, country_code: "BD", kind: "ministry", level: "national", parent_id: null, admin_unit_id: null, name_bn: `${slug}-bn`, name_en: `${slug}-en`, short_name: null,
  website_url: null, notice_board_url: null, official_domains: [], source_url: "https://example.test/list", source_checked_at: "2026-12-01", status: "draft", review_note: null, is_demo: false, created_by_me: false, ...extra });
const holder = (id: string, extra: Record<string, unknown> = {}) => ({ id, name_bn: `${id}-bn`, name_en: `${id}-en`, title: "minister", portfolio_note: null, term_start: "2026-01-01", term_end: null, source_url: "https://example.test/p", source_checked_at: "2026-12-01",
  status: "draft", withdraw_reason: null, is_demo: false, created_by_me: false, body: { slug: "m1", name_bn: "ম", name_en: "M1", status: "verified" }, ...extra });
afterEach(() => vi.unstubAllGlobals());

function fakeServer(routes: Record<string, unknown>, writes: { url: string; body: unknown }[] = [], failWith?: { status: number; code: string; field?: string }) {
  return vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === "POST") {
      writes.push({ url: String(url), body: JSON.parse(String(init.body)) });
      return failWith ? json(failWith.status, { code: failWith.code, field_errors: failWith.field ? { _: failWith.field } : {} }) : json(200, { data: { status: "ok" } });
    }
    const key = Object.keys(routes).find((k) => String(url).startsWith(`/api/v1${k}`));
    return json(200, { data: key ? routes[key] : [] });
  });
}

describe("bodies tab (NT-G1)", () => {
  it("shows drafts and verified bodies with their status, and tells the creator they cannot verify their own", async () => {
    vi.stubGlobal("fetch", fakeServer({ "/admin/gov/bodies": [body("mine", { created_by_me: true }), body("theirs"), body("done", { status: "verified" })] }));
    render(<ToastProvider><GovAdmin /></ToastProvider>);
    expect(await screen.findByText("mine-bn")).toBeInTheDocument();
    expect(within(screen.getByText("done-bn").closest("li")!).getByText(t.gvaSt_verified)).toBeInTheDocument();
    const verifyButtons = screen.getAllByRole("button", { name: t.gvaVerify });
    expect(verifyButtons).toHaveLength(2);
    expect(verifyButtons[0]).toBeDisabled();     // created by me
    expect(verifyButtons[1]).toBeEnabled();      // created by someone else
    expect(screen.getAllByText(t.gvaSelfVerify)).toHaveLength(1);
  });
  it("verifying asks first, then sends the decision", async () => {
    const writes: { url: string; body: unknown }[] = [];
    vi.stubGlobal("fetch", fakeServer({ "/admin/gov/bodies": [body("theirs")] }, writes));
    render(<ToastProvider><GovAdmin /></ToastProvider>);
    await screen.findByText("theirs-bn");
    await userEvent.click(screen.getByRole("button", { name: t.gvaVerify }));
    expect(writes).toHaveLength(0);
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: t.gvaVerify }));
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toEqual({ url: "/api/v1/admin/gov/bodies/theirs/verify", body: { decision: "verify" } });
  });
  it("the form marks a local body without a unit and a website off its official domain, and sends nothing", async () => {
    const writes: { url: string; body: unknown }[] = [];
    vi.stubGlobal("fetch", fakeServer({ "/admin/gov/bodies": [] }, writes));
    render(<ToastProvider><GovAdmin /></ToastProvider>);
    await userEvent.click(await screen.findByRole("button", { name: t.gvaBodiesNew }));
    await userEvent.type(screen.getByLabelText(t.gvaFSlug), "union-one");
    await userEvent.selectOptions(screen.getByLabelText(t.gvaFKind), "union_parishad");
    await userEvent.selectOptions(screen.getByLabelText(t.gvaFLevel), "union");
    await userEvent.type(screen.getByLabelText(t.gvaFNameBn), "ইউনিয়ন");
    await userEvent.type(screen.getByLabelText(t.gvaFNameEn), "Union One");
    await userEvent.click(screen.getByRole("button", { name: t.gvaSave }));
    expect(await screen.findAllByText(t.gvaFixFields)).not.toHaveLength(0);
    expect(writes).toHaveLength(0);
  });
  it("a complete national body is sent as a draft with a source", async () => {
    const writes: { url: string; body: unknown }[] = [];
    vi.stubGlobal("fetch", fakeServer({ "/admin/gov/bodies": [] }, writes));
    render(<ToastProvider><GovAdmin /></ToastProvider>);
    await userEvent.click(await screen.findByRole("button", { name: t.gvaBodiesNew }));
    await userEvent.type(screen.getByLabelText(t.gvaFSlug), "ministry-of-testing");
    await userEvent.type(screen.getByLabelText(t.gvaFNameBn), "পরীক্ষা মন্ত্রণালয়");
    await userEvent.type(screen.getByLabelText(t.gvaFNameEn), "Ministry of Testing");
    await userEvent.type(screen.getByLabelText(t.gvaFSource), "https://example.test/list");
    await userEvent.type(screen.getByLabelText(t.gvaFChecked), "2026-12-01");
    await userEvent.click(screen.getByRole("button", { name: t.gvaSave }));
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0].url).toBe("/api/v1/admin/gov/bodies");
    expect(writes[0].body).toMatchObject({ slug: "ministry-of-testing", kind: "ministry", level: "national", source_url: "https://example.test/list", official_domains: [] });
    expect(writes[0].body).not.toHaveProperty("status");
  });
});

describe("office holders tab (NT-G1)", () => {
  async function open() {
    render(<ToastProvider><GovAdmin /></ToastProvider>);
    await userEvent.click(await screen.findByRole("tab", { name: t.gvaTabHolders }));
  }
  it("a draft created by me cannot be published by me; one created by someone else can", async () => {
    vi.stubGlobal("fetch", fakeServer({ "/admin/gov/bodies": [], "/admin/gov/office-holders": [holder("mine", { created_by_me: true }), holder("other")] }));
    await open();
    await screen.findByText("mine-bn");
    const pubs = screen.getAllByRole("button", { name: t.gvaHPublish });
    expect(pubs[0]).toBeDisabled();
    expect(pubs[1]).toBeEnabled();
    expect(screen.getByText(t.gvaSelfReview)).toBeInTheDocument();
  });
  it("a draft of an unverified body cannot be published yet", async () => {
    vi.stubGlobal("fetch", fakeServer({ "/admin/gov/bodies": [], "/admin/gov/office-holders": [holder("h1", { body: { slug: "m1", name_bn: "ম", name_en: "M1", status: "draft" } })] }));
    await open();
    await screen.findByText("h1-bn");
    expect(screen.getByRole("button", { name: t.gvaHPublish })).toBeDisabled();
    expect(screen.getByText(t.gvaBodyNotVerified)).toBeInTheDocument();
  });
  it("the add form has no photo field and needs one https source link", async () => {
    const writes: { url: string; body: unknown }[] = [];
    vi.stubGlobal("fetch", fakeServer({ "/admin/gov/bodies": [], "/admin/gov/office-holders": [] }, writes));
    await open();
    expect(screen.queryByLabelText(/photo|ছবি/i)).toBeNull();
    await userEvent.type(await screen.findByLabelText(t.gvaHBody), "m1");
    await userEvent.type(screen.getByLabelText(t.gvaHNameBn), "নাম");
    await userEvent.type(screen.getByLabelText(t.gvaHNameEn), "Name");
    await userEvent.type(screen.getByLabelText(t.gvaHStart), "2026-01-01");
    await userEvent.type(screen.getByLabelText(t.gvaHChecked), "2026-12-01");
    await userEvent.type(screen.getByLabelText(t.gvaHSource), "http://not-https.example");
    await userEvent.click(screen.getByRole("button", { name: t.gvaHAdd }));
    expect(await screen.findAllByText(t.gvaFixFields)).not.toHaveLength(0);
    expect(writes).toHaveLength(0);
  });
  it("shows the one-at-a-time message when the server refuses a second minister", async () => {
    vi.stubGlobal("fetch", fakeServer({ "/admin/gov/bodies": [], "/admin/gov/office-holders": [holder("h2")] }, [], { status: 409, code: "rule_not_met", field: "current_holder_exists" }));
    await open();
    await screen.findByText("h2-bn");
    await userEvent.click(screen.getByRole("button", { name: t.gvaHPublish }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: t.gvaHPublish }));
    expect(await screen.findByText(t.gvaOneAtATime)).toBeInTheDocument();
  });
});

describe("category map tab (NT-G1)", () => {
  it("says it is for statistics only and sends a set entry", async () => {
    const writes: { url: string; body: unknown }[] = [];
    vi.stubGlobal("fetch", fakeServer({ "/admin/gov/bodies": [], "/admin/gov/category-map": { categories: [{ slug: "roads", name_bn: "রাস্তা", name_en: "Roads" }], map: [] } }, writes));
    render(<ToastProvider><GovAdmin /></ToastProvider>);
    await userEvent.click(await screen.findByRole("tab", { name: t.gvaTabMap }));
    expect(await screen.findByText(t.gvaMapLead)).toBeInTheDocument();
    await userEvent.selectOptions(await screen.findByLabelText(t.gvaMapCategory), "roads");
    await userEvent.type(screen.getByLabelText(t.gvaMapBody), "ministry-of-roads");
    await userEvent.click(screen.getByRole("button", { name: t.gvaMapSet }));
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toEqual({ url: "/api/v1/admin/gov/category-map", body: { category: "roads", body_slug: "ministry-of-roads", basis: "primary" } });
  });
});
