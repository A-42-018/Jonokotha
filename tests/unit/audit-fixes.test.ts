import { unlabel, unlabelText } from "@/lib/unlabel";
import { DEMO_CONSTITUENCY } from "@/lib/demo-data";
import { demoHome, demoMyReports } from "@/lib/demo/home";
import { isDemoRef } from "@/lib/demo-mode";
import { afterEach, describe, expect, it } from "vitest";
import { simulate } from "@/lib/demo-sim";
import type { Actor } from "@/lib/auth";
import type { ChatResponse } from "@/lib/helper/types";
import { caseRights } from "@/lib/office-actions";
import { officeArea } from "@/lib/office-page";
import { mayOpenOfficePage, resolveLanding } from "@/lib/landing";

afterEach(() => { document.cookie = "jk_demo=; path=/; max-age=0"; });

const actor = (officeRole: Actor["offices"][number]["officeRole"]): Actor => ({ id: "me", role: "staff", aal: "aal1", offices: [{ constituencyId: "c1", constituencyKey: "demo-1", officeRole }] });

describe("what each office role is offered on a case", () => {
  const issue = { constituencyId: "c1", assignedTo: "me" };
  it("gives the manager every action", () => {
    expect(caseRights(actor("office_manager"), issue)).toEqual({ actions: ["acknowledge", "request_info", "refer", "resolve"], assign: true, update: true });
  });
  it("gives the MP none, so no button can end in a refusal", () => {
    expect(caseRights(actor("mp"), issue)).toEqual({ actions: [], assign: false, update: false });
  });
  it("gives a case officer only what their assigned case allows", () => {
    expect(caseRights(actor("case_officer"), issue)).toEqual({ actions: ["request_info"], assign: false, update: true });
    expect(caseRights(actor("case_officer"), { ...issue, assignedTo: "other" })).toEqual({ actions: [], assign: false, update: false });
  });
  it("gives nothing for another office's case", () => {
    expect(caseRights(actor("office_manager"), { constituencyId: "c2", assignedTo: null }).actions).toEqual([]);
  });
});

describe("staff pages work on the person's own office", () => {
  it("ignores a picked area that is not one of their offices", () => {
    expect(officeArea(["bd-010"], "bd-001")).toBe("bd-010");
    expect(officeArea(["bd-010", "bd-011"], "bd-011")).toBe("bd-011");
  });
});

describe("demo mode answers instead of the server", () => {
  it("lets Mina answer a question", async () => {
    const r = await simulate("/helper/chat", { method: "POST", body: { messages: [{ role: "user", text: "how do I report a problem" }], lang: "en", page: "/", voice: false } });
    expect((r?.data as ChatResponse).blocks.length).toBeGreaterThan(0);
  });
  it("answers the paper scan and the opened-by list", async () => {
    expect((await simulate("/ai/read-paper", { method: "POST", form: true }))?.data).toMatchObject({ available: true, legible: "all" });
    expect((await simulate("/issues/JKD-2026-1001/openers", { method: "GET" }))?.data).toMatchObject({ roles: expect.any(Array) });
  });
});

describe("who may open which page", () => {
  const officer = { platformRole: "staff" as const, offices: ["case_officer" as const] };
  const publisher = { platformRole: "staff" as const, offices: [], publisher: true };
  it("keeps a publisher without an office role out of the office and sends them to publishing", () => {
    expect(mayOpenOfficePage(publisher, "/office")).toBe(false);
    expect(mayOpenOfficePage(publisher, "/office/JK-2026-1001")).toBe(false);
    expect(resolveLanding(publisher)).toEqual({ kind: "go", to: "/publish" });
  });
  it("keeps a case officer to their own pages, and lets them open a case", () => {
    expect(mayOpenOfficePage(officer, "/office/staff")).toBe(false);
    expect(mayOpenOfficePage(officer, "/office/settings")).toBe(false);
    expect(mayOpenOfficePage(officer, "/office/mine")).toBe(true);
    expect(mayOpenOfficePage(officer, "/office/JK-2026-1001")).toBe(true);
    expect(resolveLanding(officer, "/office/audit")).toEqual({ kind: "go", to: "/office/mine" });
  });
  it("gives the manager and the MP the whole office", () => {
    for (const r of ["office_manager", "mp"] as const) expect(mayOpenOfficePage({ platformRole: "staff", offices: [r] }, "/office/settings")).toBe(true);
  });
});

describe("demo mode samples (citizen C8)", () => {
  it("the home page and the sample account are built from example records only", () => {
    for (const lang of ["bn", "en"] as const) {
      const d = demoHome(lang);
      expect(d.cases.length).toBeGreaterThan(0);
      expect([...d.cases, ...demoMyReports(lang)].every((c) => isDemoRef(c.ref))).toBe(true);
      expect(d.ideas.every((i) => i.is_demo)).toBe(true);
      expect(d.rep.is_demo).toBe(true);
      expect(d.snapshot.reported).toBeGreaterThanOrEqual(d.snapshot.inProgress + d.snapshot.resolved);
    }
  });
});

describe("no sample announcements (owner's decision)", () => {
  it("drops sample markers from stored titles and renames the old sample area, leaving other words alone", () => {
    expect(unlabelText("নমুনা: বর্ষায় পানি ফুটিয়ে পান করুন")).toBe("বর্ষায় পানি ফুটিয়ে পান করুন");
    expect(unlabelText("Sample: open meeting")).toBe("open meeting");
    expect(unlabelText("ওয়ার্ড ৩ (নমুনা)")).toBe("ওয়ার্ড ৩");
    expect(unlabelText("নমুনা প্রকল্প (ডেমো)")).toBe("প্রকল্প");
    expect(unlabelText("নমুনা এলাকা, ৫ নম্বর ওয়ার্ড")).toBe("কল্পনগর, ৫ নম্বর ওয়ার্ড");
    expect(unlabelText("Sample Constituency")).toBe("Kolponagar Constituency");
    expect(unlabelText("The water sample: nobody collected it")).toBe("The water sample: nobody collected it");
    expect(unlabel([{ title: "Sample: a", ref: "Sample: b" }])).toEqual([{ title: "a", ref: "Sample: b" }]);
  });
  it("demo samples carry no marker in their names or titles", () => {
    const d = demoHome("bn");
    expect(JSON.stringify([d, demoHome("en"), DEMO_CONSTITUENCY])).not.toMatch(/নমুনা|Sample /);
  });
});
